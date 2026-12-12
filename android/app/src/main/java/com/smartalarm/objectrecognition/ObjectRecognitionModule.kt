
package com.smartalarm.objectrecognition

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

import org.opencv.android.OpenCVLoader
import org.opencv.android.Utils
import org.opencv.calib3d.Calib3d
import org.opencv.core.Core
import org.opencv.core.Mat
import org.opencv.core.MatOfDMatch
import org.opencv.core.MatOfKeyPoint
import org.opencv.core.MatOfPoint2f
import org.opencv.core.Point
import org.opencv.features2d.BFMatcher
import org.opencv.features2d.ORB
import org.opencv.imgproc.Imgproc

class ObjectRecognitionModule(
    reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ObjectRecognition"

    companion object {
        private const val MIN_MUTUAL_MATCHES = 10
        private const val MIN_INLIERS = 8
        private const val RATIO_THRESHOLD = 0.75
        private const val RANSAC_THRESHOLD = 5.0

        // Minimum fraction of each image covered by the
        // bounding rectangle of geometrically verified matches.
        private const val MIN_REFERENCE_COVERAGE = 0.025
        private const val MIN_LIVE_COVERAGE = 0.015

        private const val MIN_CONFIDENCE = 0.55
    }

    @ReactMethod
    fun compareImages(
        referenceImagePath: String,
        liveImagePath: String,
        promise: Promise
    ) {
        var referenceMat: Mat? = null
        var liveMat: Mat? = null

        var referenceDescriptors: Mat? = null
        var liveDescriptors: Mat? = null

        var referenceKeypoints: MatOfKeyPoint? = null
        var liveKeypoints: MatOfKeyPoint? = null

        var homographyMask: Mat? = null
        var homography: Mat? = null

        var sourceMat: MatOfPoint2f? = null
        var destinationMat: MatOfPoint2f? = null

        var matcher: BFMatcher? = null
        var orb: ORB? = null

        try {
            if (!OpenCVLoader.initLocal()) {
                throw IllegalStateException("OpenCV initialization failed")
            }

            val referenceBitmap = loadBitmap(referenceImagePath)
            val liveBitmap = loadBitmap(liveImagePath)

            val referenceWidth = referenceBitmap.width
            val referenceHeight = referenceBitmap.height
            val liveWidth = liveBitmap.width
            val liveHeight = liveBitmap.height

            referenceMat = Mat()
            liveMat = Mat()

            Utils.bitmapToMat(referenceBitmap, referenceMat)
            Utils.bitmapToMat(liveBitmap, liveMat)

            referenceBitmap.recycle()
            liveBitmap.recycle()

            Imgproc.cvtColor(
                referenceMat,
                referenceMat,
                Imgproc.COLOR_RGBA2GRAY
            )

            Imgproc.cvtColor(
                liveMat,
                liveMat,
                Imgproc.COLOR_RGBA2GRAY
            )

            referenceDescriptors = Mat()
            liveDescriptors = Mat()

            referenceKeypoints = MatOfKeyPoint()
            liveKeypoints = MatOfKeyPoint()

            orb = ORB.create(2000)

            val emptyMask = Mat()

            orb.detectAndCompute(
                referenceMat,
                emptyMask,
                referenceKeypoints,
                referenceDescriptors
            )

            orb.detectAndCompute(
                liveMat,
                emptyMask,
                liveKeypoints,
                liveDescriptors
            )

            emptyMask.release()

            if (
                referenceDescriptors.empty() ||
                liveDescriptors.empty()
            ) {
                promise.resolve(
                    createResult(false, 0, 0, 0.0, 0.0, 0.0)
                )
                return
            }

            matcher = BFMatcher.create(Core.NORM_HAMMING, false)

            // Match reference -> live and live -> reference.
            // Match reference -> live.
val mutualMatches = ratioMatches(
    matcher,
    referenceDescriptors,
    liveDescriptors
)

val matchCount = mutualMatches.size

            if (matchCount < MIN_MUTUAL_MATCHES) {
                promise.resolve(
                    createResult(false, matchCount, 0, 0.0, 0.0, 0.0)
                )
                return
            }

            val referencePoints = referenceKeypoints.toArray()
            val livePoints = liveKeypoints.toArray()

            val sourcePoints = mutualMatches.map {
                referencePoints[it.queryIdx].pt
            }

            val destinationPoints = mutualMatches.map {
                livePoints[it.trainIdx].pt
            }

            sourceMat = MatOfPoint2f(*sourcePoints.toTypedArray())
            destinationMat = MatOfPoint2f(*destinationPoints.toTypedArray())

            homographyMask = Mat()

            homography = Calib3d.findHomography(
                sourceMat,
                destinationMat,
                Calib3d.RANSAC,
                RANSAC_THRESHOLD,
                homographyMask
            )

            if (
                homography.empty() ||
                homographyMask.empty()
            ) {
                promise.resolve(
                    createResult(false, matchCount, 0, 0.0, 0.0, 0.0)
                )
                return
            }

            val inlierCount = Core.countNonZero(homographyMask)
            val confidence = inlierCount.toDouble() / matchCount

            // Collect only geometrically verified inlier points.
            val maskValues = ByteArray(homographyMask.rows())
            homographyMask.get(0, 0, maskValues)

            val referenceInliers = mutableListOf<Point>()
            val liveInliers = mutableListOf<Point>()

            for (i in mutualMatches.indices) {
                if (maskValues[i].toInt() != 0) {
                    referenceInliers.add(sourcePoints[i])
                    liveInliers.add(destinationPoints[i])
                }
            }

            val referenceCoverage = calculateCoverage(
                referenceInliers,
                referenceWidth,
                referenceHeight
            )

            val liveCoverage = calculateCoverage(
                liveInliers,
                liveWidth,
                liveHeight
            )

            val matched =
                inlierCount >= MIN_INLIERS &&
                confidence >= MIN_CONFIDENCE &&
                referenceCoverage >= MIN_REFERENCE_COVERAGE &&
                liveCoverage >= MIN_LIVE_COVERAGE

            promise.resolve(
                createResult(
                    matched,
                    matchCount,
                    inlierCount,
                    confidence,
                    referenceCoverage,
                    liveCoverage
                )
            )

        } catch (error: Exception) {
            promise.reject(
                "OBJECT_RECOGNITION_ERROR",
                error.message,
                error
            )
        } finally {
            referenceMat?.release()
            liveMat?.release()

            referenceDescriptors?.release()
            liveDescriptors?.release()

            referenceKeypoints?.release()
            liveKeypoints?.release()

            homographyMask?.release()
            homography?.release()

            sourceMat?.release()
            destinationMat?.release()

            matcher?.clear()
            orb?.clear()
        }
    }

    private fun ratioMatches(
        matcher: BFMatcher,
        queryDescriptors: Mat,
        trainDescriptors: Mat
    ): List<org.opencv.core.DMatch> {

        val groups = ArrayList<MatOfDMatch>()
        val accepted = mutableListOf<org.opencv.core.DMatch>()

        try {
            matcher.knnMatch(
                queryDescriptors,
                trainDescriptors,
                groups,
                2
            )

            for (group in groups) {
                val matches = group.toArray()

                if (
                    matches.size >= 2 &&
                    matches[0].distance <
                    RATIO_THRESHOLD * matches[1].distance
                ) {
                    accepted.add(matches[0])
                }
            }
        } finally {
            groups.forEach { it.release() }
        }

        return accepted
    }

    private fun calculateCoverage(
        points: List<Point>,
        imageWidth: Int,
        imageHeight: Int
    ): Double {

        if (points.size < 3) return 0.0

        val minX = points.minOf { it.x }
        val maxX = points.maxOf { it.x }
        val minY = points.minOf { it.y }
        val maxY = points.maxOf { it.y }

        val boundingArea =
            (maxX - minX) * (maxY - minY)

        val imageArea =
            imageWidth.toDouble() * imageHeight.toDouble()

        if (imageArea <= 0.0) return 0.0

        return boundingArea / imageArea
    }

    private fun loadBitmap(path: String): Bitmap {
        val cleanPath = path.removePrefix("file://")

        return BitmapFactory.decodeFile(cleanPath)
            ?: throw IllegalArgumentException(
                "Could not load image: $cleanPath"
            )
    }

    private fun createResult(
        matched: Boolean,
        matchCount: Int,
        inlierCount: Int,
        confidence: Double,
        referenceCoverage: Double,
        liveCoverage: Double
    ) = Arguments.createMap().apply {
        putBoolean("matched", matched)
        putInt("matchCount", matchCount)
        putInt("inlierCount", inlierCount)
        putDouble("confidence", confidence)
        putDouble("referenceCoverage", referenceCoverage)
        putDouble("liveCoverage", liveCoverage)
    }
}
