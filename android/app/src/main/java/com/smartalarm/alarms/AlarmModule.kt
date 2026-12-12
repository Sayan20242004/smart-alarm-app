
package com.smartalarm.alarms

import android.app.AlarmManager
import android.content.Intent
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.*

class AlarmModule(
    private val context: ReactApplicationContext
) : ReactContextBaseJavaModule(context) {

    override fun getName(): String = "AlarmModule"

    // Schedule an alarm
    @ReactMethod
    fun scheduleAlarm(
        alarmId: Int,
        time: String,
        repeatDays: ReadableArray,
        promise: Promise
    ) {
        try {
            val days = ArrayList<String>()

            for (i in 0 until repeatDays.size()) {
                repeatDays.getString(i)?.let { days.add(it) }
            }

            AlarmScheduler.schedule(
                context,
                alarmId,
                time,
                days
            )

            promise.resolve(true)

        } catch (error: Exception) {
            promise.reject(
                "SCHEDULE_ERROR",
                error.message,
                error
            )
        }
    }

    @ReactMethod
fun canDrawOverlays(promise: Promise) {
    try {
        val allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
                Settings.canDrawOverlays(context)

        promise.resolve(allowed)
    } catch (error: Exception) {
        promise.reject("OVERLAY_CHECK_ERROR", error.message, error)
    }
}

@ReactMethod
fun openOverlaySettings(promise: Promise) {
    try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
            !Settings.canDrawOverlays(context)
        ) {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            context.startActivity(intent)
        }

        promise.resolve(true)
    } catch (error: Exception) {
        promise.reject("OVERLAY_SETTINGS_ERROR", error.message, error)
    }
}

    // Cancel an existing alarm
    @ReactMethod
    fun cancelAlarm(
        alarmId: Int,
        promise: Promise
    ) {
        try {
            AlarmScheduler.cancel(context, alarmId)
            promise.resolve(true)

        } catch (error: Exception) {
            promise.reject(
                "CANCEL_ERROR",
                error.message,
                error
            )
        }
    }

    // Check exact-alarm permission
    @ReactMethod
    fun canScheduleExactAlarms(promise: Promise) {
        try {
            val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

            val allowed =
                Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
                manager.canScheduleExactAlarms()

            promise.resolve(allowed)

        } catch (error: Exception) {
            promise.reject(
                "PERMISSION_CHECK_ERROR",
                error.message,
                error
            )
        }
    }

    // Open Android exact-alarm permission settings
    @ReactMethod
    fun openExactAlarmSettings(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val intent = Intent(
                    Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:${context.packageName}")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }

                context.startActivity(intent)
            }

            promise.resolve(true)

        } catch (error: Exception) {
            promise.reject(
                "PERMISSION_SETTINGS_ERROR",
                error.message,
                error
            )
        }
    }

    // Get the alarm ID passed when opening the app from the alarm overlay.
@ReactMethod
fun getLaunchAlarmId(promise: Promise) {
    try {
        val activity = context.currentActivity

        val alarmId = activity?.intent?.getIntExtra(
            "alarm_id",
            -1
        ) ?: -1

        promise.resolve(alarmId)
    } catch (error: Exception) {
        promise.reject(
            "GET_ALARM_ID_ERROR",
            error.message,
            error
        )
    }
}
// Stop the currently ringing alarm service.
@ReactMethod
fun stopRingingAlarm(promise: Promise) {
    try {
        val intent = Intent(context, AlarmSoundService::class.java).apply {
            action = AlarmSoundService.ACTION_STOP
        }

        context.startService(intent)
        promise.resolve(true)
    } catch (error: Exception) {
        promise.reject("STOP_ALARM_ERROR", error.message, error)
    }
}
}
