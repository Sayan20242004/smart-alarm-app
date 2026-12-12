
package com.smartalarm

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

import com.smartalarm.alarms.AlarmPackage
import com.smartalarm.objectrecognition.ObjectRecognitionPackage
import com.smartalarm.objectdetection.ObjectDetectionPackage
import com.smartalarm.objectembedding.ObjectEmbeddingPackage

class MainApplication : Application(), ReactApplication {

    override val reactHost: ReactHost by lazy {
        getDefaultReactHost(
            context = applicationContext,
            packageList = PackageList(this).packages.apply {
                add(AlarmPackage())
                add(ObjectRecognitionPackage())
                add(ObjectDetectionPackage())
                add(ObjectEmbeddingPackage())
            }
        )
    }

    override fun onCreate() {
        super.onCreate()
        loadReactNative(this)
    }
}
