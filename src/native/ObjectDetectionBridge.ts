
import { NativeModules } from 'react-native';

export interface DetectedLabel {
  text: string;
  confidence: number;
  index: number;
}

export interface DetectedObject {
  left: number;
  top: number;
  right: number;
  bottom: number;
  trackingId: number;
  labels: DetectedLabel[];
}

export interface ObjectDetectionResult {
  objects: DetectedObject[];
  imageWidth: number;
  imageHeight: number;
}

export interface CroppedObject {
  imagePath: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  labels: DetectedLabel[];
}

export interface ObjectCroppingResult {
  crops: CroppedObject[];
  imageWidth: number;
  imageHeight: number;
}

interface ObjectDetectionNativeModule {
  detectObjects(
    imagePath: string,
  ): Promise<ObjectDetectionResult>;

  detectAndCropObjects(
  imagePath: string,
): Promise<ObjectCroppingResult>;
}

const ObjectDetection =
  NativeModules.ObjectDetection as
    | ObjectDetectionNativeModule
    | undefined;

export async function detectObjects(
  imagePath: string,
): Promise<ObjectDetectionResult> {
  if (!ObjectDetection) {
    throw new Error(
      'ObjectDetection native module is unavailable. Rebuild the Android app.',
    );
  }

  return ObjectDetection.detectObjects(imagePath);
}

export async function detectAndCropObjects(
  imagePath: string,
): Promise<ObjectCroppingResult> {
  if (!ObjectDetection) {
    throw new Error(
      'ObjectDetection native module is unavailable. Rebuild the Android app.',
    );
  }

  return ObjectDetection.detectAndCropObjects(imagePath);
}
