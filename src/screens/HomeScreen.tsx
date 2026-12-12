
import React, { useEffect, useState } from 'react';
import { AlarmBridge } from '../native/AlarmBridge';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
   PermissionsAndroid,
  Platform,
} from 'react-native';

import AlarmCard from '../components/AlarmCard';

import {
  initializeDatabase,
  getAlarms,
  addAlarm,
  updateAlarm,
  deleteAlarm,
} from '../database';

import {
  Alarm,
  Day,
  DAYS,
  ActivityType,
} from '../types/alarm';

const activities: ActivityType[] = [
  'math',
  'memory',
  'typing',
  'object-hunt',
];

const activityDetails: Record<
  Exclude<ActivityType, 'meditation'>,
  { title: string; description: string }
> = {
  math: {
    title: 'Math Challenge',
    description: 'Solve a calculation to turn off the alarm.',
  },
  memory: {
    title: 'Memory Challenge',
    description: 'Remember and repeat the displayed sequence.',
  },
  typing: {
    title: 'Typing Challenge',
    description: 'Type the displayed sentence correctly.',
  },
  'object-hunt': {
    title: 'Object Hunt',
    description: 'Find and tap the requested object.',
  },
};

const emptyAlarm = {
  time: '06:30',
  enabled: true,
  repeatDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'] as Day[],
  wallpaper: 'wallpaper_01',
  soundName: 'Morning Sunrise',
  soundUri: null,
  activity: 'math' as ActivityType,
};

async function requestNotificationPermission() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      {
        title: 'Allow SmartAlarm Notifications',
        message:
          'SmartAlarm needs notification permission to show alarm controls.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      }
    );

    return result === PermissionsAndroid.RESULTS.GRANTED;
  }

  return true;
}

export default function HomeScreen({
  onManageObjects,
}: {
  onManageObjects: () => void;
}) {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyAlarm);

  async function refreshAlarms() {
    const data = await getAlarms();
    setAlarms(data);
  }

  useEffect(() => {
  async function requestPermission() {
    try {
      await requestNotificationPermission();
    } catch (error) {
      console.error('Notification permission error:', error);
    }
  }

  requestPermission();
}, []);

  useEffect(() => {
  async function initialize() {
    try {
      await initializeDatabase();
      await refreshAlarms();
    } catch (error) {
      console.error('Database initialization failed', error);
      Alert.alert('Error', 'Could not load local alarms.');
    } finally {
      setLoading(false);
    }
  }

  initialize();
}, []);

async function ensureAlarmPermission(): Promise<boolean> {
  const allowed = await AlarmBridge.canScheduleExactAlarms();

  if (!allowed) {
    await AlarmBridge.openExactAlarmSettings();

    Alert.alert(
      'Permission required',
      'Allow SmartAlarm to schedule exact alarms in Android settings. Then return to the app and save your alarm again.'
    );

    return false;
  }

  return true;
}

  function openNewAlarm() {
    setEditingId(null);
    setForm({ ...emptyAlarm });
    setModalVisible(true);
  }

  function openEditAlarm(alarm: Alarm) {
    setEditingId(alarm.id);
    setForm({
      time: alarm.time,
      enabled: alarm.enabled,
      repeatDays: alarm.repeatDays,
      wallpaper: alarm.wallpaper,
      soundName: alarm.soundName,
      soundUri: alarm.soundUri,
      activity: alarm.activity,
    });
    setModalVisible(true);
  }

  function toggleDay(day: Day) {
    setForm(previous => ({
      ...previous,
      repeatDays: previous.repeatDays.includes(day)
        ? previous.repeatDays.filter(item => item !== day)
        : [...previous.repeatDays, day],
    }));
  }

  
async function saveAlarm() {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time)) {
    Alert.alert('Invalid time', 'Enter time in HH:MM format.');
    return;
  }

  if (form.repeatDays.length === 0) {
    Alert.alert('Select days', 'Choose at least one active day.');
    return;
  }

  // Check whether this is the first alarm being created.
  const isFirstAlarm = alarms.length === 0 && editingId === null;

  try {
    if (form.enabled) {
      const permissionGranted = await ensureAlarmPermission();

      if (!permissionGranted) return;
    }

    let alarmId: number;

    if (editingId !== null) {
      alarmId = editingId;

      // Cancel the previous schedule.
      await AlarmBridge.cancelAlarm(alarmId);

      await updateAlarm({
        ...form,
        id: alarmId,
      });
    } else {
      // Save and retrieve the newly generated database ID.
      alarmId = await addAlarm(form);
    }

    // Schedule only if the alarm is enabled.
    if (form.enabled) {
      await AlarmBridge.scheduleAlarm(
        alarmId,
        form.time,
        form.repeatDays
      );
    }

    await refreshAlarms();
    setModalVisible(false);

    // Request overlay permission after saving the first alarm.
    if (isFirstAlarm) {
      const overlayAllowed = await AlarmBridge.canDrawOverlays();

      if (!overlayAllowed) {
        Alert.alert(
          'Enable Full-Screen Alarms',
          'Allow SmartAlarm to display over other apps so your alarm can appear above your current screen when it rings.',
          [
            {
              text: 'Not now',
              style: 'cancel',
              onPress: () => {
                Alert.alert(
                  'Alarm saved',
                  'Your alarm is saved. You can enable full-screen alarm access later.'
                );
              },
            },
            {
              text: 'Enable',
              onPress: async () => {
                try {
                  await AlarmBridge.openOverlaySettings();
                } catch (error) {
                  console.error(
                    'Could not open overlay settings:',
                    error
                  );
                }
              },
            },
          ]
        );

        return;
      }
    }

    Alert.alert('Success', 'Alarm saved successfully.');

  } catch (error) {
    console.error('Alarm scheduling failed:', error);

    Alert.alert(
      'Alarm error',
      'Could not save or schedule the alarm. Please check the required permissions.'
    );
  }
}


  async function toggleAlarm(alarm: Alarm, enabled: boolean) {
  try {
    if (enabled) {
      const permissionGranted = await ensureAlarmPermission();

      if (!permissionGranted) return;

      await AlarmBridge.scheduleAlarm(
        alarm.id,
        alarm.time,
        alarm.repeatDays
      );
    } else {
      await AlarmBridge.cancelAlarm(alarm.id);
    }

    await updateAlarm({
      ...alarm,
      enabled,
    });

    await refreshAlarms();
  } catch (error) {
    console.error('Alarm toggle failed:', error);

    Alert.alert(
      'Error',
      'Could not update the alarm.'
    );
  }
}

function confirmDelete() {
  if (editingId === null) return;

  Alert.alert(
    'Delete alarm?',
    'This alarm will be permanently removed.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await AlarmBridge.cancelAlarm(editingId);
            await deleteAlarm(editingId);
            await refreshAlarms();
            setModalVisible(false);
          } catch (error) {
            console.error('Alarm deletion failed:', error);
            Alert.alert('Error', 'Could not delete alarm.');
          }
        },
      },
    ]
  );
}

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#8979FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>GOOD MORNING</Text>
            <Text style={styles.heading}>My Alarms</Text>
          </View>

          <View style={styles.clockIcon}>
            <Text style={{ fontSize: 25 }}>⏰</Text>
          </View>
        </View>

        <View style={styles.summary}>
          <Text style={styles.summaryNumber}>
            {alarms.filter(a => a.enabled).length}
          </Text>
          <Text style={styles.summaryText}>
            ACTIVE ALARMS
          </Text>
        </View>

        {alarms.length === 0 ? (
          <View style={styles.empty}>
            <Text style={{ fontSize: 45 }}>🌙</Text>
            <Text style={styles.emptyTitle}>No alarms yet</Text>
            <Text style={styles.emptyText}>
              Create your first alarm and build a better morning routine.
            </Text>
          </View>
        ) : (
          alarms.map(alarm => (
            <AlarmCard
              key={alarm.id}
              alarm={alarm}
              onPress={() => openEditAlarm(alarm)}
              onToggle={enabled => toggleAlarm(alarm, enabled)}
            />
          ))
        )}

        <Pressable
  style={styles.manageObjectsButton}
  onPress={onManageObjects}
>
  <Text style={styles.manageObjectsText}>
    📷  Manage Registered Objects
  </Text>
</Pressable>

<Pressable
  style={styles.addButton}
  onPress={openNewAlarm}
>
  <Text style={styles.addButtonText}>＋  Add New Alarm</Text>
</Pressable>
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackground}>
          <ScrollView
            style={styles.modal}
            contentContainerStyle={{ paddingBottom: 35 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingId ? 'Edit Alarm' : 'New Alarm'}
              </Text>

              <Pressable onPress={() => setModalVisible(false)}>
                <Text style={styles.close}>✕</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>ALARM TIME</Text>

            <TextInput
              style={styles.timeInput}
              value={form.time}
              onChangeText={time =>
                setForm(previous => ({ ...previous, time }))
              }
              placeholder="06:30"
              placeholderTextColor="#777"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
            />

            <Text style={styles.label}>REPEAT DAYS</Text>

            <View style={styles.daySelector}>
              {DAYS.map(day => {
                const selected = form.repeatDays.includes(day);

                return (
                  <Pressable
                    key={day}
                    onPress={() => toggleDay(day)}
                    style={[
                      styles.dayOption,
                      selected && styles.selectedDay,
                    ]}
                  >
                    <Text style={[
                      styles.dayOptionText,
                      selected && styles.selectedDayText,
                    ]}>
                      {day[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>WAKE-UP ACTIVITY</Text>

            {activities.map(activity => (
  <Pressable
    key={activity}
    onPress={() =>
      setForm(previous => ({ ...previous, activity }))
    }
    style={[
      styles.activityOption,
      form.activity === activity && styles.selectedActivity,
    ]}
  >
    <View style={{ flex: 1 }}>
      <Text style={styles.activityText}>
        {activityDetails[activity].title}
      </Text>
      <Text style={styles.activityDescription}>
        {activityDetails[activity].description}
      </Text>
    </View>

    <Text style={styles.check}>
      {form.activity === activity ? '✓' : ''}
    </Text>
  </Pressable>
))}

            <Text style={styles.label}>ALARM STATUS</Text>

            <View style={styles.statusRow}>
              <Text style={styles.statusText}>
                Enable this alarm
              </Text>
              <Switch
                value={form.enabled}
                onValueChange={enabled =>
                  setForm(previous => ({ ...previous, enabled }))
                }
              />
            </View>

            <Pressable
              style={styles.saveButton}
              onPress={saveAlarm}
            >
              <Text style={styles.saveText}>Save Alarm</Text>
            </Pressable>

            {editingId !== null && (
              <Pressable onPress={confirmDelete}>
                <Text style={styles.deleteText}>Delete Alarm</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111420',
  },
  content: {
    padding: 22,
    paddingTop: 55,
    paddingBottom: 40,
  },
  loader: {
    flex: 1,
    backgroundColor: '#111420',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 27,
  },
  greeting: {
    color: '#8E91A7',
    fontSize: 10,
    letterSpacing: 2,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 31,
    fontWeight: '800',
    marginTop: 5,
  },
  clockIcon: {
    backgroundColor: '#252A3C',
    padding: 12,
    borderRadius: 16,
  },
  summary: {
    backgroundColor: '#24253B',
    borderRadius: 18,
    padding: 18,
    marginBottom: 24,
  },
  summaryNumber: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
  },
  summaryText: {
    color: '#A5A4C4',
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 4,
  },
  empty: {
    alignItems: 'center',
    padding: 35,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    marginTop: 15,
  },
  emptyText: {
    color: '#999DB1',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  addButton: {
    backgroundColor: '#6958E5',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginTop: 10,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalBackground: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  modal: {
    backgroundColor: '#191D2C',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 23,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
  },
  close: {
    color: '#FFFFFF',
    fontSize: 23,
  },
  label: {
    color: '#999DB2',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 20,
    marginBottom: 12,
  },
  timeInput: {
    color: '#FFFFFF',
    backgroundColor: '#292E40',
    borderRadius: 13,
    padding: 15,
    fontSize: 25,
    fontWeight: '700',
  },
  daySelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayOption: {
    width: 37,
    height: 37,
    borderRadius: 20,
    backgroundColor: '#303547',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedDay: {
    backgroundColor: '#6958E5',
  },
  dayOptionText: {
    color: '#A0A4B6',
  },
  selectedDayText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  activityOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 15,
    borderRadius: 12,
    backgroundColor: '#262B3C',
    marginBottom: 8,
  },
  selectedActivity: {
    borderWidth: 1,
    borderColor: '#8274FF',
    backgroundColor: '#33304F',
  },
  activityText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  activityDescription: {
  color: '#999DB1',
  fontSize: 11,
  marginTop: 5,
  },
  check: {
    color: '#A99DFF',
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#262B3C',
    borderRadius: 12,
    padding: 14,
  },
  statusText: {
    color: '#FFFFFF',
  },
  saveButton: {
    backgroundColor: '#6958E5',
    padding: 17,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 27,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  deleteText: {
    color: '#FF7777',
    textAlign: 'center',
    padding: 17,
    fontWeight: '600',
  },
  manageObjectsButton: {
  backgroundColor: '#252A3C',
  borderWidth: 1,
  borderColor: '#6958E5',
  borderRadius: 16,
  padding: 17,
  alignItems: 'center',
  marginTop: 12,
},

manageObjectsText: {
  color: '#FFFFFF',
  fontSize: 15,
  fontWeight: '700',
},
});
