
package com.smartalarm.alarms

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import com.smartalarm.MainActivity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AlarmSoundService : Service() {

    companion object {
        const val ACTION_SNOOZE = "com.smartalarm.ACTION_SNOOZE"
        const val ACTION_STOP = "com.smartalarm.ACTION_STOP"

        private const val CHANNEL_ID = "smartalarm_ringing"
        private const val NOTIFICATION_ID = 2001
        private const val TAG = "SmartAlarm"

        private const val EXTRA_ALARM_ID = "alarm_id"
        private const val EXTRA_ALARM_TIME = "alarm_time"
        private const val EXTRA_REPEAT_DAYS = "repeat_days"
    }

    private var mediaPlayer: MediaPlayer? = null
    private var currentAlarmId: Int = -1
    private var currentAlarmTime: String = ""

    private var windowManager: WindowManager? = null
    private var overlayView: View? = null

    override fun onStartCommand(
        intent: Intent?,
        flags: Int,
        startId: Int
    ): Int {

        when (intent?.action) {
    ACTION_SNOOZE -> {
        snoozeAlarm()
        return START_NOT_STICKY
    }

    ACTION_STOP -> {
        stopAlarm()
        return START_NOT_STICKY
    }
}

        currentAlarmId = intent?.getIntExtra(EXTRA_ALARM_ID, -1) ?: -1
        currentAlarmTime =
            intent?.getStringExtra(EXTRA_ALARM_TIME) ?: ""

        createNotificationChannel()

        startForeground(NOTIFICATION_ID, createNotification())

        showAlarmOverlay()

        if (mediaPlayer == null) {
            startAlarmSound()
        }

        return START_STICKY
    }

    private fun startAlarmSound() {
        try {
            val alarmUri =
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                    ?: RingtoneManager.getDefaultUri(
                        RingtoneManager.TYPE_NOTIFICATION
                    )

            if (alarmUri == null) {
                Log.e(TAG, "No default alarm ringtone available")
                return
            }

            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )

                setDataSource(this@AlarmSoundService, alarmUri)
                isLooping = true
                prepare()
                start()
            }

            Log.d(TAG, "Alarm sound started")

        } catch (error: Exception) {
            Log.e(TAG, "Could not start alarm sound", error)
            stopAlarm()
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Alarm ringing",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "SmartAlarm ringing controls"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            }

            getSystemService(NotificationManager::class.java)
                .createNotificationChannel(channel)
        }
    }

    private fun createNotification(): Notification {

        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_ALARM_ID, currentAlarmId)
        }

        val openAppPendingIntent = PendingIntent.getActivity(
            this,
            2003,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
        )

        val snoozeIntent = Intent(
            this,
            AlarmSoundService::class.java
        ).apply {
            action = ACTION_SNOOZE
        }

        val snoozePendingIntent = PendingIntent.getService(
            this,
            2004,
            snoozeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
        )

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }

        return builder
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("SmartAlarm")
            .setContentText("Your alarm is ringing. Complete your task!")
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(openAppPendingIntent)
            .setPriority(Notification.PRIORITY_MAX)
            .addAction(
                android.R.drawable.ic_menu_view,
                "Open Task",
                openAppPendingIntent
            )
            .addAction(
                android.R.drawable.ic_lock_idle_alarm,
                "Snooze 5 min",
                snoozePendingIntent
            )
            .build()
    }

    private fun showAlarmOverlay() {

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
            !Settings.canDrawOverlays(this)
        ) {
            Log.e(TAG, "Overlay permission not granted")
            return
        }

        if (overlayView != null) return

        try {
            windowManager =
                getSystemService(Context.WINDOW_SERVICE) as WindowManager

            val root = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(40, 40, 40, 40)
                setBackgroundColor(Color.rgb(17, 20, 33))
            }

            val title = TextView(this).apply {
                text = "SMARTALARM"
                textSize = 16f
                setTextColor(Color.LTGRAY)
                gravity = Gravity.CENTER
            }

            val clock = TextView(this).apply {
                text = SimpleDateFormat(
                    "hh:mm a",
                    Locale.getDefault()
                ).format(Date())

                textSize = 52f
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER
                setPadding(0, 50, 0, 15)
            }

            val subtitle = TextView(this).apply {
                text = "Time to wake up!"
                textSize = 25f
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER
            }

            val description = TextView(this).apply {
                text = "Complete your task to dismiss the alarm"
                textSize = 15f
                setTextColor(Color.LTGRAY)
                gravity = Gravity.CENTER
                setPadding(0, 20, 0, 50)
            }

            val openTaskButton = Button(this).apply {
                text = "OPEN TASK"

                setOnClickListener {
                    val launchIntent =
                        packageManager.getLaunchIntentForPackage(packageName)

                    launchIntent?.apply {
                        addFlags(
                            Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_CLEAR_TASK
                        )
                        putExtra(EXTRA_ALARM_ID, currentAlarmId)
                        startActivity(this)
                    }

                    removeAlarmOverlay()
                }
            }

            val snoozeButton = Button(this).apply {
                text = "SNOOZE - 5 MIN"

                setOnClickListener {
                    snoozeAlarm()
                }
            }

            root.addView(title)
            root.addView(clock)
            root.addView(subtitle)
            root.addView(description)

            root.addView(
                openTaskButton,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            )

            root.addView(
                snoozeButton,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            )

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                        WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.START

                flags = flags or
                        WindowManager.LayoutParams.FLAG_FULLSCREEN
            }

            root.systemUiVisibility =
                View.SYSTEM_UI_FLAG_FULLSCREEN or
                        View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                        View.SYSTEM_UI_FLAG_LAYOUT_STABLE

            windowManager?.addView(root, params)

            overlayView = root

            Log.d(TAG, "Full-screen alarm overlay displayed")

        } catch (error: Exception) {
            Log.e(TAG, "Could not display alarm overlay", error)
        }
    }

    private fun removeAlarmOverlay() {
        try {
            overlayView?.let {
                windowManager?.removeView(it)
            }
        } catch (error: Exception) {
            Log.e(TAG, "Could not remove alarm overlay", error)
        }

        overlayView = null
    }

    private fun snoozeAlarm() {
        try {
            if (currentAlarmId == -1 || currentAlarmTime.isEmpty()) {
                Log.e(TAG, "Cannot snooze: alarm information missing")
                stopAlarm()
                return
            }

            val alarmManager =
                getSystemService(Context.ALARM_SERVICE) as AlarmManager

            val snoozeIntent = Intent(
                this,
                AlarmReceiver::class.java
            ).apply {
                putExtra(EXTRA_ALARM_ID, currentAlarmId)
                putExtra(EXTRA_ALARM_TIME, currentAlarmTime)
                putStringArrayListExtra(
                    EXTRA_REPEAT_DAYS,
                    arrayListOf()
                )
            }

            val snoozePendingIntent = PendingIntent.getBroadcast(
                this,
                100000 + currentAlarmId,
                snoozeIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or
                        PendingIntent.FLAG_IMMUTABLE
            )

            val snoozeTime =
                System.currentTimeMillis() + 5 * 60 * 1000L

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                !alarmManager.canScheduleExactAlarms()
            ) {
                Log.e(TAG, "Exact alarm permission missing for snooze")
                stopAlarm()
                return
            }

            alarmManager.setExactAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                snoozeTime,
                snoozePendingIntent
            )

            Log.d(TAG, "Alarm snoozed for 5 minutes")

            stopAlarm()

        } catch (error: Exception) {
            Log.e(TAG, "Could not snooze alarm", error)
        }
    }

    private fun stopAlarm() {
        removeAlarmOverlay()

        mediaPlayer?.let {
            try {
                if (it.isPlaying) it.stop()
            } catch (_: Exception) {
            }
            it.release()
        }

        mediaPlayer = null

        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()

        Log.d(TAG, "Alarm sound stopped")
    }

    override fun onDestroy() {
        removeAlarmOverlay()

        mediaPlayer?.release()
        mediaPlayer = null

        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
