
import React from 'react';
import {
  View,
  Text,
  Switch,
  StyleSheet,
  Pressable,
} from 'react-native';

import type { Alarm } from '../types/alarm';

interface Props {
  alarm: Alarm;
  onPress: () => void;
  onToggle: (enabled: boolean) => void;
}

const dayLabels: Record<string, string> = {
  MON: 'M', TUE: 'T', WED: 'W',
  THU: 'T', FRI: 'F', SAT: 'S', SUN: 'S',
};

export default function AlarmCard({
  alarm,
  onPress,
  onToggle,
}: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Pressable onPress={onPress} style={styles.main}>
          <View style={styles.wallpaper}>
            <Text style={styles.wallpaperIcon}>🌄</Text>
          </View>

          <View style={styles.details}>
            <Text style={styles.time}>{alarm.time}</Text>
            <Text style={styles.sound}>{alarm.soundName}</Text>
            <Text style={styles.activity}>
              Mission: {alarm.activity.replace('-', ' ')}
            </Text>
          </View>
        </Pressable>

        <Switch
          value={alarm.enabled}
          onValueChange={onToggle}
          trackColor={{
            false: '#414454',
            true: '#6655D9',
          }}
          thumbColor="#FFFFFF"
        />
      </View>

      <View style={styles.bottomRow}>
        <Text style={styles.repeatLabel}>REPEAT</Text>

        <View style={styles.days}>
          {Object.entries(dayLabels).map(([day, label]) => {
            const active = alarm.repeatDays.includes(day as any);

            return (
              <View
                key={day}
                style={[
                  styles.day,
                  active && styles.activeDay,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    active && styles.activeDayText,
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1C2030',
    borderRadius: 20,
    padding: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#2C3143',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  wallpaper: {
    width: 83,
    height: 83,
    borderRadius: 15,
    backgroundColor: '#34435C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wallpaperIcon: {
    fontSize: 34,
  },
  details: {
    marginLeft: 15,
    flex: 1,
  },
  time: {
    fontSize: 29,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sound: {
    color: '#B5B9CA',
    marginTop: 4,
    fontSize: 12,
  },
  activity: {
    color: '#8E91A6',
    marginTop: 4,
    fontSize: 11,
    textTransform: 'capitalize',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 17,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: '#303547',
  },
  repeatLabel: {
    color: '#888DA3',
    fontSize: 10,
    fontWeight: '700',
    marginRight: 12,
  },
  days: {
    flexDirection: 'row',
    gap: 8,
  },
  day: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#303547',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDay: {
    backgroundColor: '#6958E5',
  },
  dayText: {
    color: '#8D91A5',
    fontSize: 10,
  },
  activeDayText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
