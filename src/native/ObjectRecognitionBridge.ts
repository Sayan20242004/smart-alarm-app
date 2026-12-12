
import { NativeModules } from 'react-native';

export interface RecognitionResult {
  matched: boolean;
  matchCount: number;
  inlierCount: number;
  confidence: number;
   referenceCoverage: number;
  liveCoverage: number;
}

interface ObjectRecognitionNativeModule {
  compareImages(
    referenceImagePath: string,
    liveImagePath: string,
  ): Promise<RecognitionResult>;
}

const ObjectRecognition =
  NativeModules.ObjectRecognition as
    | ObjectRecognitionNativeModule
    | undefined;

export async function compareImages(
  referenceImagePath: string,
  liveImagePath: string,
): Promise<RecognitionResult> {
  if (!ObjectRecognition) {
    throw new Error(
      'ObjectRecognition native module is not available. Rebuild the Android app.',
    );
  }

  return ObjectRecognition.compareImages(
    referenceImagePath,
    liveImagePath,
  );
}
