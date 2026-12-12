
package com.smartalarm.objectembedding

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import androidx.exifinterface.media.ExifInterface

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

import org.tensorflow.lite.Interpreter

import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel

class ObjectEmbeddingModule(
    reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val MODEL_NAME = "mobilenet_v3_small.tflite"
        private const val INPUT_SIZE = 224
        private const val EMBEDDING_SIZE = 1024
    }

    private var interpreter: Interpreter? = null

    override fun getName(): String = "ObjectEmbedding"

    // Load the TensorFlow Lite model from Android assets
    @Synchronized
private fun getInterpreter(): Interpreter {
    interpreter?.let { return it }

    val modelBytes = reactApplicationContext.assets
        .open(MODEL_NAME)
        .use { it.readBytes() }

    val modelBuffer = ByteBuffer.allocateDirect(modelBytes.size)
        .order(ByteOrder.nativeOrder())

    modelBuffer.put(modelBytes)
    modelBuffer.rewind()

    val options = Interpreter.Options().apply {
        setNumThreads(4)
    }

    val newInterpreter = Interpreter(modelBuffer, options)
    interpreter = newInterpreter

    return newInterpreter
}

    // Correct standard EXIF rotation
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

        val rotated = Bitmap.createBitmap(
            bitmap,
            0,
            0,
            bitmap.width,
            bitmap.height,
            matrix,
            true
        )

        if (rotated !== bitmap) {
            bitmap.recycle()
        }

        return rotated
    }

    // Prepare image as a 224 x 224 RGB float tensor
    private fun preprocessImage(bitmap: Bitmap): ByteBuffer {

        val side = minOf(bitmap.width, bitmap.height)

        val cropLeft = (bitmap.width - side) / 2
        val cropTop = (bitmap.height - side) / 2

        val squareBitmap = Bitmap.createBitmap(
            bitmap,
            cropLeft,
            cropTop,
            side,
            side
        )

        val resizedBitmap = Bitmap.createScaledBitmap(
            squareBitmap,
            INPUT_SIZE,
            INPUT_SIZE,
            true
        )

        val inputBuffer = ByteBuffer.allocateDirect(
            1 * INPUT_SIZE * INPUT_SIZE * 3 * 4
        ).order(ByteOrder.nativeOrder())

        val pixels = IntArray(
            INPUT_SIZE * INPUT_SIZE
        )

        resizedBitmap.getPixels(
            pixels,
            0,
            INPUT_SIZE,
            0,
            0,
            INPUT_SIZE,
            INPUT_SIZE
        )

        for (pixel in pixels) {

            val red = (pixel shr 16) and 0xFF
            val green = (pixel shr 8) and 0xFF
            val blue = pixel and 0xFF

            inputBuffer.putFloat(red / 255.0f)
            inputBuffer.putFloat(green / 255.0f)
            inputBuffer.putFloat(blue / 255.0f)
        }

        if (resizedBitmap !== squareBitmap) {
            resizedBitmap.recycle()
        }

        squareBitmap.recycle()

        inputBuffer.rewind()

        return inputBuffer
    }

    @ReactMethod
    fun generateEmbedding(
        imagePath: String,
        promise: Promise
    ) {

        var bitmap: Bitmap? = null

        try {

            val cleanPath = imagePath.removePrefix("file://")

            val decodedBitmap = BitmapFactory.decodeFile(
                cleanPath
            ) ?: throw IllegalArgumentException(
                "Could not load image: $cleanPath"
            )

           val orientedBitmap = rotateBitmapIfRequired(
    decodedBitmap,
    cleanPath
)

bitmap = orientedBitmap

val inputBuffer = preprocessImage(orientedBitmap)

            val output = Array(1) {
                FloatArray(EMBEDDING_SIZE)
            }

            val model = getInterpreter()

            synchronized(model) {
                model.run(inputBuffer, output)
            }

            val embeddingArray = Arguments.createArray()

            for (value in output[0]) {
                embeddingArray.pushDouble(value.toDouble())
            }

            val response = Arguments.createMap()

            response.putArray(
                "embedding",
                embeddingArray
            )

            response.putInt(
                "dimensions",
                output[0].size
            )

            promise.resolve(response)

        } catch (error: Exception) {

            promise.reject(
                "OBJECT_EMBEDDING_ERROR",
                error.message,
                error
            )

        } finally {

            bitmap?.recycle()
        }
    }
}
