
import { NativeModules } from 'react-native';

interface AlarmNativeModule {
  scheduleAlarm(
    alarmId: number,
    time: string,
    repeatDays: string[]
  ): Promise<boolean>;

  cancelAlarm(alarmId: number): Promise<boolean>;

  canScheduleExactAlarms(): Promise<boolean>;

  openExactAlarmSettings(): Promise<boolean>;

  canDrawOverlays(): Promise<boolean>;

  openOverlaySettings(): Promise<boolean>;

  getLaunchAlarmId(): Promise<number>;

stopRingingAlarm(): Promise<boolean>;
}

const { AlarmModule } = NativeModules;

if (!AlarmModule) {
  throw new Error(
    'Native AlarmModule is not registered. Rebuild the Android app.'
  );
}

export const AlarmBridge: AlarmNativeModule = AlarmModule;
