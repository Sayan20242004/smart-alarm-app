
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  ScrollView,
} from 'react-native';

import RNFS from 'react-native-fs';
import { generateEmbedding } from '../native/ObjectEmbeddingBridge';
import { detectAndCropObjects } from '../native/ObjectDetectionBridge';

import {
  Camera,
  useCameraPermission,
  useCameraDevice,
  usePhotoOutput,
} from 'react-native-vision-camera';

import {
  initializeDatabase,
  addRegisteredObject,
  getRegisteredObjects,
  deleteRegisteredObject,
  updateRegisteredObjectEmbedding,
  RegisteredObject,
} from '../database';

interface Props {
  onBack: () => void;
}

export default function ObjectRegistrationScreen({ onBack }: Props) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput();

  const [cameraVisible, setCameraVisible] = useState(false);
  const [objectName, setObjectName] = useState('');
  const [objects, setObjects] = useState<RegisteredObject[]>([]);
  const [capturing, setCapturing] = useState(false);
  const [loading, setLoading] = useState(true);

  const objectDirectory = `${RNFS.DocumentDirectoryPath}/registered_objects`;

  async function loadObjects() {
    try {
      await initializeDatabase();
      const savedObjects = await getRegisteredObjects();
      setObjects(savedObjects);
    } catch (error) {
      console.error('Could not load registered objects:', error);
      Alert.alert('Error', 'Could not load registered objects.');
    } finally {
      setLoading(false);
    }
  }

 
async function testObjectEmbedding(item: RegisteredObject) {
  try {
    console.log('Detecting and cropping:', item.name);

    // 1. Detect objects and generate cropped images
    const detectionResult = await detectAndCropObjects(item.imagePath);

    if (!detectionResult.crops || detectionResult.crops.length === 0) {
      throw new Error(
        'No objects detected in the reference photo. Please use a clearer photo.',
      );
    }

    console.log('Detected crop candidates:', detectionResult.crops.length);

    // 2. Select the largest detected object for this initial test
    // This assumes the registered object is the main object in the photo.
    const selectedCrop = detectionResult.crops.reduce((largest, current) => {
      const largestArea =
        (largest.right - largest.left) * (largest.bottom - largest.top);

      const currentArea =
        (current.right - current.left) * (current.bottom - current.top);

      return currentArea > largestArea ? current : largest;
    });

    console.log('Selected crop:', selectedCrop.imagePath);

    // 3. Verify that the crop image exists
    const cropExists = await RNFS.exists(selectedCrop.imagePath);

    if (!cropExists) {
      throw new Error('The cropped image file could not be found.');
    }

    // 4. Generate embedding from the cropped image
    const result = await generateEmbedding(selectedCrop.imagePath);

    if (
      result.dimensions !== 1024 ||
      result.embedding.length !== 1024
    ) {
      throw new Error('Invalid embedding dimensions.');
    }

    // 5. Update the existing object's embedding in SQLite
    // The original reference photo and object ID remain unchanged.
    await updateRegisteredObjectEmbedding(
      item.id,
      result.embedding,
    );

    // 6. Retrieve the saved embedding to verify persistence
    const savedObjects = await getRegisteredObjects();

    const savedObject = savedObjects.find(
      object => object.id === item.id,
    );

    if (
      !savedObject?.embedding ||
      savedObject.embedding.length !== 1024
    ) {
      throw new Error('Cropped embedding was not saved correctly.');
    }

    console.log('Cropped embedding saved successfully!');
    console.log('Object:', savedObject.name);
    console.log('Dimensions:', savedObject.embedding.length);
    console.log('First 10 values:', savedObject.embedding.slice(0, 10));

    Alert.alert(
      'Cropped Embedding Saved',
      `${savedObject.name}\n` +
        `Detected candidates: ${detectionResult.crops.length}\n` +
        `Embedding dimensions: ${savedObject.embedding.length}\n\n` +
        'The existing SQLite embedding has been updated using the cropped reference image.',
    );

    await loadObjects();
  } catch (error) {
    console.error('Cropped embedding migration failed:', error);

    Alert.alert(
      'Embedding Migration Failed',
      error instanceof Error ? error.message : String(error),
    );
  }
}


  useEffect(() => {
    loadObjects();
  }, []);

  async function openCamera() {
    if (!objectName.trim()) {
      Alert.alert('Object name required', 'Enter a name before opening the camera.');
      return;
    }

    try {
      if (!hasPermission) {
        const granted = await requestPermission();

        if (!granted) {
          Alert.alert(
            'Camera permission required',
            'Allow camera access in Android settings to register objects.',
          );
          return;
        }
      }

      setCameraVisible(true);
    } catch (error) {
      console.error('Camera permission error:', error);
      Alert.alert('Camera error', 'Could not request camera permission.');
    }
  }

  
async function captureAndSave() {
  if (capturing) return;

  let permanentPath = '';
  let cropPath = '';

  try {
    setCapturing(true);

    // 1. Capture the reference photo
    const photo = await photoOutput.capturePhotoToFile(
      { flashMode: 'off' },
      {},
    );

    // 2. Save the original photo permanently
    await RNFS.mkdir(objectDirectory);

    const fileName = `object_${Date.now()}.jpg`;
    permanentPath = `${objectDirectory}/${fileName}`;

    await RNFS.copyFile(photo.filePath, permanentPath);

    console.log('Original reference photo saved:', permanentPath);

    // 3. Detect objects and generate cropped images using ML Kit
    const detectionResult = await detectAndCropObjects(permanentPath);

    if (!detectionResult.crops || detectionResult.crops.length === 0) {
      throw new Error(
        'No object detected. Please position the object clearly and try again.',
      );
    }

    console.log(
      'Detected crop candidates:',
      detectionResult.crops.length,
    );

    // 4. Select the largest detected object
    // Assumption: the main registered object is the largest object.
    const selectedCrop = detectionResult.crops.reduce((largest, current) => {
      const largestArea =
        (largest.right - largest.left) *
        (largest.bottom - largest.top);

      const currentArea =
        (current.right - current.left) *
        (current.bottom - current.top);

      return currentArea > largestArea ? current : largest;
    });

    cropPath = selectedCrop.imagePath;

    // 5. Verify that the cropped image exists
    if (!(await RNFS.exists(cropPath))) {
      throw new Error('Could not find the cropped object image.');
    }

    // 6. Generate embedding from the cropped object
    const embeddingResult = await generateEmbedding(cropPath);

    if (
      embeddingResult.dimensions !== 1024 ||
      embeddingResult.embedding.length !== 1024
    ) {
      throw new Error('Embedding generation returned invalid dimensions.');
    }

    console.log(
      'Cropped embedding generated:',
      embeddingResult.dimensions,
    );

    // 7. Save the original reference photo and cropped embedding in SQLite
    await addRegisteredObject(
      objectName.trim(),
      permanentPath,
      embeddingResult.embedding,
    );

    console.log('Object registered successfully:', objectName.trim());

    // 8. Clean up temporary cropped image
    if (cropPath && (await RNFS.exists(cropPath))) {
      await RNFS.unlink(cropPath);
    }

    cropPath = '';

    setCameraVisible(false);
    setObjectName('');

    await loadObjects();

    Alert.alert(
      'Object Registered',
      `${objectName.trim()} has been registered successfully.\n\n` +
        `Detected candidates: ${detectionResult.crops.length}\n` +
        `Embedding dimensions: ${embeddingResult.dimensions}`,
    );
  } catch (error) {
    console.error('Object registration failed:', error);

    // Remove temporary crop if registration failed
    try {
      if (cropPath && (await RNFS.exists(cropPath))) {
        await RNFS.unlink(cropPath);
      }
    } catch (cleanupError) {
      console.warn('Crop cleanup failed:', cleanupError);
    }

    // Remove copied original photo if it was not registered
    try {
      if (permanentPath && (await RNFS.exists(permanentPath))) {
        await RNFS.unlink(permanentPath);
      }
    } catch (cleanupError) {
      console.warn('Reference photo cleanup failed:', cleanupError);
    }

    Alert.alert(
      'Registration Failed',
      error instanceof Error ? error.message : String(error),
    );
  } finally {
    setCapturing(false);
  }
}


  async function removeObject(item: RegisteredObject) {
    Alert.alert(
      'Delete registered object?',
      `Remove ${item.name} and its reference photo?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRegisteredObject(item.id);

              if (await RNFS.exists(item.imagePath)) {
                await RNFS.unlink(item.imagePath);
              }

              await loadObjects();
            } catch (error) {
              console.error('Object deletion failed:', error);
              Alert.alert('Error', 'Could not delete this object.');
            }
          },
        },
      ],
    );
  }

  if (cameraVisible) {
    if (!hasPermission) {
      return (
        <View style={styles.center}>
          <Text style={styles.message}>Camera permission is required.</Text>
          <Pressable style={styles.button} onPress={openCamera}>
            <Text style={styles.buttonText}>Grant Permission</Text>
          </Pressable>
        </View>
      );
    }

    if (device == null) {
      return (
        <View style={styles.center}>
          <Text style={styles.message}>No back camera is available.</Text>
          <Pressable style={styles.button} onPress={() => setCameraVisible(false)}>
            <Text style={styles.buttonText}>Go Back</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={cameraVisible}
          outputs={[photoOutput]}
        />

        <View style={styles.cameraHeader}>
          <Text style={styles.cameraTitle}>
            Register: {objectName}
          </Text>
          <Text style={styles.cameraHint}>
            Position the object clearly inside the camera view.
          </Text>
        </View>

        <View style={styles.cameraControls}>
          <Pressable
            style={styles.cancelButton}
            onPress={() => setCameraVisible(false)}
            disabled={capturing}
          >
            <Text style={styles.buttonText}>Cancel</Text>
          </Pressable>

          <Pressable
            style={[styles.captureButton, capturing && { opacity: 0.5 }]}
            onPress={captureAndSave}
            disabled={capturing}
          >
            {capturing ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <View style={styles.captureInner} />
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={onBack}>
          <Text style={styles.backText}>← Back to Alarms</Text>
        </Pressable>

        <Text style={styles.heading}>Object Hunt</Text>
        <Text style={styles.subtitle}>
          Register household objects using your camera.
          Your reference photos stay on this device.
        </Text>

        <Text style={styles.label}>OBJECT / LOCATION NAME</Text>

        <TextInput
          style={styles.input}
          value={objectName}
          onChangeText={setObjectName}
          placeholder="e.g. Bathroom Sink"
          placeholderTextColor="#85899B"
          maxLength={50}
        />

        <Pressable style={styles.button} onPress={openCamera}>
          <Text style={styles.buttonText}>📷  Capture Reference Photo</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>
          Registered Objects ({objects.length})
        </Text>

        {loading ? (
          <ActivityIndicator color="#8979FF" size="large" />
        ) : objects.length === 0 ? (
          <Text style={styles.emptyText}>
            No objects registered yet. Add your first household object above.
          </Text>
        ) : (
          objects.map(item => (
            <View key={item.id} style={styles.objectCard}>
              <Image
                source={{ uri: `file://${item.imagePath}` }}
                style={styles.thumbnail}
              />

              <View style={styles.objectInfo}>
  <Text style={styles.objectName}>{item.name}</Text>
  <Text style={styles.objectDate}>
    Registered: {item.createdAt}
  </Text>
</View>

<Pressable onPress={() => testObjectEmbedding(item)}>
  <Text style={styles.testText}>Test</Text>
</Pressable>

<Pressable onPress={() => removeObject(item)}>
  <Text style={styles.deleteText}>Delete</Text>
</Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111420',
  },
  content: {
    padding: 22,
    paddingTop: 55,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    backgroundColor: '#111420',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },
  message: {
    color: '#FFFFFF',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  backText: {
    color: '#A99DFF',
    fontSize: 15,
    marginBottom: 28,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
  },
  subtitle: {
    color: '#A0A4B6',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 9,
    marginBottom: 28,
  },
  label: {
    color: '#999DB2',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#292E40',
    borderRadius: 13,
    padding: 16,
    color: '#FFFFFF',
    fontSize: 16,
    marginBottom: 15,
  },
  button: {
    backgroundColor: '#6958E5',
    padding: 17,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 30,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 16,
  },
  emptyText: {
    color: '#999DB1',
    lineHeight: 22,
  },
  objectCard: {
    backgroundColor: '#242A3B',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  thumbnail: {
    width: 65,
    height: 65,
    borderRadius: 10,
    backgroundColor: '#303547',
  },
  objectInfo: {
    flex: 1,
    marginLeft: 12,
  },
  objectName: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  objectDate: {
    color: '#999DB1',
    fontSize: 10,
    marginTop: 5,
  },
  deleteText: {
    color: '#FF7777',
    fontWeight: '700',
    padding: 8,
  },
  testText: {
  color: '#A99DFF',
  fontWeight: '700',
  padding: 8,
},
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  cameraHeader: {
    position: 'absolute',
    top: 55,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 15,
    borderRadius: 12,
  },
  cameraTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  cameraHint: {
    color: '#DDDDDD',
    fontSize: 12,
    marginTop: 6,
  },
  cameraControls: {
    position: 'absolute',
    bottom: 45,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#34394B',
    padding: 15,
    borderRadius: 12,
  },
  captureButton: {
    width: 76,
    height: 76,
    borderRadius: 40,
    borderWidth: 5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureInner: {
    width: 55,
    height: 55,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
  },
});
