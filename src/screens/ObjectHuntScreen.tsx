
import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Image,
  ImageBackground,
  ScrollView,
} from 'react-native';

import {
  Camera,
  useCameraPermission,
  useCameraDevice,
  usePhotoOutput,
} from 'react-native-vision-camera';

import type { RegisteredObject } from '../database';

import {
  detectObjects,
  ObjectDetectionResult,
} from '../native/ObjectDetectionBridge';

interface Props {
  targetObject: RegisteredObject | null;
  onCompleted: () => void;
}

export default function ObjectHuntScreen({
  targetObject,
}: Props) {
  const [scanning, setScanning] = useState(false);
  const [checking, setChecking] = useState(false);
  const [scanResult, setScanResult] =
  useState<ObjectDetectionResult | null>(null);
  const [capturedPhotoUri, setCapturedPhotoUri] =
  useState<string | null>(null);

  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput();

  const referenceImageUri = targetObject
    ? targetObject.imagePath.startsWith('file://')
      ? targetObject.imagePath
      : `file://${targetObject.imagePath}`
    : '';

  async function captureAndCompare() {
  if (checking || !targetObject) return;

  try {
    setChecking(true);
    setScanResult(null);
    setCapturedPhotoUri(null);

    const photo = await photoOutput.capturePhotoToFile(
      { flashMode: 'off' },
      {},
    );

    // Use ML Kit instead of the old ORB matcher.
    const photoUri = photo.filePath.startsWith('file://')
  ? photo.filePath
  : `file://${photo.filePath}`;

setCapturedPhotoUri(photoUri);

const result = await detectObjects(photo.filePath);

    console.log(
      'ML Kit detection result:',
      JSON.stringify(result, null, 2),
    );

    setScanResult(result);

  } catch (error) {
    console.error('ML Kit detection failed:', error);
    setScanResult(null);

  } finally {
    setChecking(false);
  }
}

  async function startScanning() {
    if (!hasPermission) {
      const granted = await requestPermission();

      if (!granted) {
        return;
      }
    }

    setScanResult(null);
    setCapturedPhotoUri(null);
    setScanning(true);
  }

  if (!targetObject) {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>No objects registered</Text>

        <Text style={styles.subtitle}>
          Register at least one household object before using Object Hunt.
        </Text>
      </View>
    );
  }

  return (
  <ScrollView
    style={styles.container}
    contentContainerStyle={styles.scrollContent}
    showsVerticalScrollIndicator={true}
  >
      <Text style={styles.eyebrow}>SMARTALARM</Text>

      <Text style={styles.heading}>Object Hunt</Text>

      <Text style={styles.subtitle}>
        Find the real object and scan it to wake up.
      </Text>

      <View style={styles.targetCard}>
        <Text style={styles.targetLabel}>
          YOUR TARGET OBJECT
        </Text>

        <Text style={styles.targetName}>
          {targetObject.name}
        </Text>

        <Image
          source={{ uri: referenceImageUri }}
          style={styles.referenceImage}
          resizeMode="contain"
        />

        <Text style={styles.imageCaption}>
          Saved reference photo
        </Text>
      </View>

      {!scanning ? (
        <Pressable
          style={styles.scanButton}
          onPress={startScanning}
        >
          <Text style={styles.scanButtonText}>
            📷 Start Scanning
          </Text>
        </Pressable>
      ) : (
        <View style={styles.cameraSection}>
          <Text style={styles.cameraTitle}>
            Scan: {targetObject.name}
          </Text>

          {device ? (
            <>
              <View style={styles.cameraContainer}>
                <Camera
                  style={StyleSheet.absoluteFill}
                  device={device}
                  isActive={true}
                  outputs={[photoOutput]}
                />

                <View style={styles.cameraGuide}>
                  <Text style={styles.guideText}>
                    Position the object inside this area
                  </Text>
                </View>
              </View>

              <Pressable
                style={[
                  styles.scanButton,
                  checking && styles.disabledButton,
                ]}
                onPress={captureAndCompare}
                disabled={checking}
              >
                <Text style={styles.scanButtonText}>
                  {checking
                    ? 'Checking object...'
                    : 'Capture & Verify Object'}
                </Text>
              </Pressable>

              {scanResult && (
  <View style={styles.resultCard}>
    <Text style={styles.resultTitle}>
      ML Kit Detection Results
    </Text>

    <Text style={styles.resultText}>
      Objects detected: {scanResult.objects.length}
    </Text>

    {scanResult.objects.length === 0 ? (
      <Text style={styles.resultText}>
        No objects detected in this image.
      </Text>
    ) : (
      scanResult.objects.map((object, index) => (
        <View key={index} style={{ marginTop: 10 }}>
          <Text style={styles.resultText}>
            Object {index + 1}
          </Text>

          <Text style={styles.resultText}>
            Bounding box: {object.left}, {object.top},
            {object.right}, {object.bottom}
          </Text>

          {object.labels.length === 0 ? (
            <Text style={styles.resultText}>
              No category label provided.
            </Text>
          ) : (
            object.labels.map((label, labelIndex) => (
              <Text
                key={labelIndex}
                style={styles.resultText}
              >
                Category: {label.text} (
                {(label.confidence * 100).toFixed(1)}%)
              </Text>
            ))
          )}
        </View>
      ))
    )}
  </View>
)}

{scanResult && capturedPhotoUri && (
  <View style={styles.visualResultCard}>
    <Text style={styles.resultTitle}>
      Detected Objects — Visual View
    </Text>

    <ImageBackground
      source={{ uri: capturedPhotoUri }}
      style={[
        styles.detectedImage,
        {
          aspectRatio:
            scanResult.imageWidth / scanResult.imageHeight,
        },
      ]}
      imageStyle={{ resizeMode: 'stretch' }}
    >
      {scanResult.objects.map((object, index) => {
        const left =
          (object.left / scanResult.imageWidth) * 100;

        const top =
          (object.top / scanResult.imageHeight) * 100;

        const width =
          ((object.right - object.left) /
            scanResult.imageWidth) * 100;

        const height =
          ((object.bottom - object.top) /
            scanResult.imageHeight) * 100;

        return (
          <View
            key={index}
            style={[
              styles.boundingBox,
              {
                left: `${left}%`,
                top: `${top}%`,
                width: `${width}%`,
                height: `${height}%`,
              },
            ]}
          >
            <Text style={styles.boundingLabel}>
              Object {index + 1}
            </Text>
          </View>
        );
      })}
    </ImageBackground>

    <Text style={styles.imageCaption}>
      Green rectangles show the regions detected by ML Kit.
    </Text>
  </View>
)}
            </>
          ) : (
            <Text style={styles.subtitle}>
              No back camera is available.
            </Text>
          )}

          <Text style={styles.scanningNote}>
  ML Kit is detecting objects and displaying their locations.
  Identity verification will be added next.
</Text>

          <Pressable
            style={styles.cancelButton}
            onPress={() => {
              setScanning(false);
              setScanResult(null);
              setCapturedPhotoUri(null);
            }}
          >
            <Text style={styles.cancelText}>
              Cancel Scan
            </Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.footer}>
        Your alarm will remain active until the object is verified.
      </Text>
   </ScrollView>
);
}

const styles = StyleSheet.create({
  container: {
  flex: 1,
  backgroundColor: '#111420',
},

scrollContent: {
  flexGrow: 1,
  padding: 22,
  paddingTop: 55,
  paddingBottom: 40,
  justifyContent: 'center',
},
  eyebrow: {
    color: '#A99DFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 3,
    textAlign: 'center',
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 29,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 10,
  },
  subtitle: {
    color: '#A0A4B6',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 22,
  },
  targetCard: {
    backgroundColor: '#292E43',
    borderWidth: 1,
    borderColor: '#514A82',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
  },
  targetLabel: {
    color: '#A99DFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  targetName: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 14,
  },
  referenceImage: {
    width: 210,
    height: 190,
    borderRadius: 13,
    backgroundColor: '#1B2030',
  },
  imageCaption: {
    color: '#A0A4B6',
    fontSize: 11,
    marginTop: 9,
  },
  scanButton: {
    backgroundColor: '#6958E5',
    padding: 18,
    borderRadius: 15,
    alignItems: 'center',
    marginTop: 22,
  },
  scanButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.6,
  },
  cameraSection: {
    marginTop: 20,
  },
  cameraTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  cameraContainer: {
    height: 330,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: '#252A3C',
    borderWidth: 1,
    borderColor: '#6958E5',
  },
  cameraGuide: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 20,
    bottom: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderRadius: 15,
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  guideText: {
    color: '#FFFFFF',
    backgroundColor: '#88000000',
    padding: 8,
    borderRadius: 8,
    fontSize: 12,
    marginTop: 8,
  },
  resultCard: {
    backgroundColor: '#252A3C',
    borderRadius: 13,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#514A82',
  },
  visualResultCard: {
  backgroundColor: '#252A3C',
  borderRadius: 13,
  padding: 14,
  marginTop: 14,
  borderWidth: 1,
  borderColor: '#514A82',
},

detectedImage: {
  width: '100%',
  marginTop: 12,
  backgroundColor: '#1B2030',
  overflow: 'hidden',
  position: 'relative',
},

boundingBox: {
  position: 'absolute',
  borderWidth: 2,
  borderColor: '#00E676',
  backgroundColor: 'rgba(0,230,118,0.08)',
},

boundingLabel: {
  color: '#FFFFFF',
  backgroundColor: '#008C50',
  fontSize: 10,
  fontWeight: '800',
  paddingHorizontal: 5,
  paddingVertical: 3,
  alignSelf: 'flex-start',
},
  resultTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  resultText: {
    color: '#A0A4B6',
    fontSize: 12,
    marginTop: 4,
  },
  scanningNote: {
    color: '#A0A4B6',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
  },
  cancelButton: {
    backgroundColor: '#30354A',
    padding: 14,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 14,
  },
  cancelText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  footer: {
    color: '#777C91',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 20,
  },
});
