
package com.smartalarm.objectdetection

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import androidx.exifinterface.media.ExifInterface

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.objects.ObjectDetection
import com.google.mlkit.vision.objects.defaults.ObjectDetectorOptions
import android.graphics.Rect
import java.io.File
import java.io.FileOutputStream

class ObjectDetectionModule(
    reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ObjectDetection"

    // Correct image orientation using EXIF metadata
    private fun rotateBitmapIfRequired(
        bitmap: Bitmap,
        imagePath: String
    ): Bitmap {

        val exif = ExifInterface(imagePath)

        val orientation = exif.getAttributeInt(
            ExifInterface.TAG_ORIENTATION,
            ExifInterface.ORIENTATION_NORMAL
        )

        val matrix = Matrix()

        when (orientation) {

            ExifInterface.ORIENTATION_ROTATE_90 ->
                matrix.postRotate(90f)

            ExifInterface.ORIENTATION_ROTATE_180 ->
                matrix.postRotate(180f)

            ExifInterface.ORIENTATION_ROTATE_270 ->
                matrix.postRotate(270f)

            else -> return bitmap
        }

        val rotatedBitmap = Bitmap.createBitmap(
            bitmap,
            0,
            0,
            bitmap.width,
            bitmap.height,
            matrix,
            true
        )

        if (rotatedBitmap !== bitmap) {
            bitmap.recycle()
        }

        return rotatedBitmap
    }

    @ReactMethod
    fun detectObjects(imagePath: String, promise: Promise) {

        var bitmap: Bitmap? = null

        try {

            val cleanPath = imagePath.removePrefix("file://")

            // Load captured image
            val decodedBitmap = BitmapFactory.decodeFile(cleanPath)
                ?: throw IllegalArgumentException(
                    "Could not load image: $cleanPath"
                )

            // Apply EXIF orientation correction
            bitmap = rotateBitmapIfRequired(
                decodedBitmap,
                cleanPath
            )

            val capturedBitmap = bitmap
                ?: throw IllegalStateException("Image processing failed")

            // Send correctly oriented image to ML Kit
            val inputImage = InputImage.fromBitmap(
                capturedBitmap,
                0
            )

            // Configure ML Kit object detector
            val options = ObjectDetectorOptions.Builder()
                .setDetectorMode(
                    ObjectDetectorOptions.SINGLE_IMAGE_MODE
                )
                .enableMultipleObjects()
                .enableClassification()
                .build()

            val detector = ObjectDetection.getClient(options)

            detector.process(inputImage)

                .addOnSuccessListener { detectedObjects ->

                    val resultArray = Arguments.createArray()

                    for (detectedObject in detectedObjects) {

                        val bounds = detectedObject.boundingBox

                        val objectMap = Arguments.createMap()

                        objectMap.putInt("left", bounds.left)
                        objectMap.putInt("top", bounds.top)
                        objectMap.putInt("right", bounds.right)
                        objectMap.putInt("bottom", bounds.bottom)

                        objectMap.putInt(
                            "trackingId",
                            detectedObject.trackingId ?: -1
                        )

                        val labelsArray = Arguments.createArray()

                        for (label in detectedObject.labels) {

                            val labelMap = Arguments.createMap()

                            labelMap.putString(
                                "text",
                                label.text
                            )

                            labelMap.putDouble(
                                "confidence",
                                label.confidence.toDouble()
                            )

                            labelMap.putInt(
                                "index",
                                label.index
                            )

                            labelsArray.pushMap(labelMap)
                        }

                        objectMap.putArray(
                            "labels",
                            labelsArray
                        )

                        resultArray.pushMap(objectMap)
                    }

                    // Prepare response for React Native
                    val response = Arguments.createMap()

                    response.putArray(
                        "objects",
                        resultArray
                    )

                    response.putInt(
                        "imageWidth",
                        capturedBitmap.width
                    )

                    response.putInt(
                        "imageHeight",
                        capturedBitmap.height
                    )

                    promise.resolve(response)
                }

                .addOnFailureListener { error ->

                    promise.reject(
                        "OBJECT_DETECTION_ERROR",
                        error.message,
                        error
                    )
                }

                .addOnCompleteListener {

                    detector.close()
                    capturedBitmap.recycle()
                }

        } catch (error: Exception) {

            bitmap?.recycle()

            promise.reject(
                "OBJECT_DETECTION_ERROR",
                error.message,
                error
            )
        }
    }

    @ReactMethod
fun detectAndCropObjects(imagePath: String, promise: Promise) {

    var bitmap: Bitmap? = null

    try {
        val cleanPath = imagePath.removePrefix("file://")

        val decodedBitmap = BitmapFactory.decodeFile(cleanPath)
            ?: throw IllegalArgumentException(
                "Could not load image: $cleanPath"
            )

        bitmap = rotateBitmapIfRequired(decodedBitmap, cleanPath)

        val capturedBitmap = bitmap

        val inputImage = InputImage.fromBitmap(capturedBitmap, 0)

        val options = ObjectDetectorOptions.Builder()
            .setDetectorMode(ObjectDetectorOptions.SINGLE_IMAGE_MODE)
            .enableMultipleObjects()
            .enableClassification()
            .build()

        val detector = ObjectDetection.getClient(options)

        detector.process(inputImage)
            .addOnSuccessListener { detectedObjects ->

                try {
                    val cropsArray = Arguments.createArray()

                    val outputDirectory = File(cleanPath).parentFile
                        ?: throw IllegalStateException(
                            "Could not determine image directory"
                        )

                    for ((index, detectedObject) in detectedObjects.withIndex()) {

                        val bounds = detectedObject.boundingBox

                        // Add a small margin around the detected object.
                        val paddingX = (bounds.width() * 0.08f).toInt()
                        val paddingY = (bounds.height() * 0.08f).toInt()

                        val left = (bounds.left - paddingX)
                            .coerceIn(0, capturedBitmap.width - 1)

                        val top = (bounds.top - paddingY)
                            .coerceIn(0, capturedBitmap.height - 1)

                        val right = (bounds.right + paddingX)
                            .coerceIn(left + 1, capturedBitmap.width)

                        val bottom = (bounds.bottom + paddingY)
                            .coerceIn(top + 1, capturedBitmap.height)

                        val cropBitmap = Bitmap.createBitmap(
                            capturedBitmap,
                            left,
                            top,
                            right - left,
                            bottom - top
                        )

                        val cropFile = File(
                            outputDirectory,
                            "object_crop_${System.currentTimeMillis()}_$index.jpg"
                        )

                        try {
                            FileOutputStream(cropFile).use { output ->
                                cropBitmap.compress(
                                    Bitmap.CompressFormat.JPEG,
                                    95,
                                    output
                                )
                            }
                        } finally {
                            cropBitmap.recycle()
                        }

                        val cropMap = Arguments.createMap()

                        cropMap.putString(
                            "imagePath",
                            cropFile.absolutePath
                        )

                        cropMap.putInt("left", left)
                        cropMap.putInt("top", top)
                        cropMap.putInt("right", right)
                        cropMap.putInt("bottom", bottom)

                        val labelsArray = Arguments.createArray()

                        for (label in detectedObject.labels) {
                            val labelMap = Arguments.createMap()

                            labelMap.putString("text", label.text)
                            labelMap.putDouble(
                                "confidence",
                                label.confidence.toDouble()
                            )
                            labelMap.putInt("index", label.index)

                            labelsArray.pushMap(labelMap)
                        }

                        cropMap.putArray("labels", labelsArray)

                        cropsArray.pushMap(cropMap)
                    }

                    val response = Arguments.createMap()

                    response.putArray("crops", cropsArray)
                    response.putInt(
                        "imageWidth",
                        capturedBitmap.width
                    )
                    response.putInt(
                        "imageHeight",
                        capturedBitmap.height
                    )

                    promise.resolve(response)

                } catch (error: Exception) {
                    promise.reject(
                        "OBJECT_CROPPING_ERROR",
                        error.message,
                        error
                    )
                }
            }
            .addOnFailureListener { error ->
                promise.reject(
                    "OBJECT_DETECTION_ERROR",
                    error.message,
                    error
                )
            }
            .addOnCompleteListener {
                detector.close()
                capturedBitmap.recycle()
            }

    } catch (error: Exception) {
        bitmap?.recycle()

        promise.reject(
            "OBJECT_CROPPING_ERROR",
            error.message,
            error
        )
    }
}
}
