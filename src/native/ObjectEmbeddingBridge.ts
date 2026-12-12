import { NativeModules } from 'react-native';

export interface ObjectEmbeddingResult {
  embedding: number[];
  dimensions: number;
}

interface ObjectEmbeddingNativeModule {
  generateEmbedding(
    imagePath: string,
  ): Promise<ObjectEmbeddingResult>;
}

const ObjectEmbedding =
  NativeModules.ObjectEmbedding as
    | ObjectEmbeddingNativeModule
    | undefined;

export async function generateEmbedding(
  imagePath: string,
): Promise<ObjectEmbeddingResult> {
  if (!ObjectEmbedding) {
    throw new Error(
      'ObjectEmbedding native module is unavailable. Rebuild the Android app.',
    );
  }

  return ObjectEmbedding.generateEmbedding(imagePath);
}