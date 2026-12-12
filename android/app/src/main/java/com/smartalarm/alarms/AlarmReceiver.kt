
package com.smartalarm.alarms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import android.os.Build

class AlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val alarmId = intent.getIntExtra("alarm_id", -1)
        val alarmTime = intent.getStringExtra("alarm_time")
        val repeatDays = intent.getStringArrayListExtra("repeat_days")
            ?: arrayListOf()

        if (alarmId == -1 || alarmTime == null) {
            Log.e("SmartAlarm", "Invalid alarm event received")
            return
        }

        Log.d("SmartAlarm", "Alarm triggered: ID=$alarmId, time=$alarmTime")

        val serviceIntent = Intent(context, AlarmSoundService::class.java).apply {
    putExtra("alarm_id", alarmId)
    putExtra("alarm_time", alarmTime)
    putStringArrayListExtra("repeat_days", repeatDays)
}

try {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(serviceIntent)
    } else {
        context.startService(serviceIntent)
    }

    Log.d("SmartAlarm", "Alarm sound service started")

} catch (error: Exception) {
    Log.e("SmartAlarm", "Failed to start alarm service", error)
}

        // Schedule the next occurrence for repeating alarms.
        if (repeatDays.isNotEmpty()) {
            try {
                AlarmScheduler.schedule(
                    context,
                    alarmId,
                    alarmTime,
                    repeatDays
                )
            } catch (error: Exception) {
                Log.e("SmartAlarm", "Could not schedule next occurrence", error)
            }
        }

        // The ringing notification and alarm screen will be added next.
    }
}
