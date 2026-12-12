
export type Day =
  | 'MON'
  | 'TUE'
  | 'WED'
  | 'THU'
  | 'FRI'
  | 'SAT'
  | 'SUN';

export type ActivityType =
  | 'math'
  | 'memory'
  | 'typing'
  | 'object-hunt'
  | 'meditation';

export interface Alarm {
  id: number;
  time: string;
  enabled: boolean;
  repeatDays: Day[];
  wallpaper: string;
  soundName: string;
  soundUri: string | null;
  activity: ActivityType;
}

export const DAYS: Day[] = [
  'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN',
];
