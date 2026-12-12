
import React, { useEffect, useState } from 'react';
import {
  StatusBar,
  View,
  ActivityIndicator,
} from 'react-native';

import HomeScreen from './src/screens/HomeScreen';
import MathChallengeScreen from './src/screens/MathChallengeScreen';
import MemoryChallengeScreen from './src/screens/MemoryChallengeScreen';
import TypingChallengeScreen from './src/screens/TypingChallengeScreen';
import ObjectHuntScreen from './src/screens/ObjectHuntScreen';
import ObjectRegistrationScreen from './src/screens/ObjectRegistrationScreen';

import { AlarmBridge } from './src/native/AlarmBridge';
import {
  initializeDatabase,
  getAlarms,
  getRegisteredObjects,
  RegisteredObject,
} from './src/database';

import { Alarm } from './src/types/alarm';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeAlarm, setActiveAlarm] = useState<Alarm | null>(null);
  const [showObjectRegistration, setShowObjectRegistration] = useState(false);

  const [selectedObject, setSelectedObject] =
    useState<RegisteredObject | null>(null);

  useEffect(() => {
    async function loadAlarmTask() {
      try {
        const alarmId = await AlarmBridge.getLaunchAlarmId();

        if (alarmId !== -1) {
          await initializeDatabase();

          const alarms = await getAlarms();
          const alarm = alarms.find(item => item.id === alarmId);

          if (
            alarm &&
            ['math', 'memory', 'typing', 'object-hunt'].includes(alarm.activity)
          ) {
            setActiveAlarm(alarm);

            if (alarm.activity === 'object-hunt') {
              const registeredObjects = await getRegisteredObjects();

              if (registeredObjects.length > 0) {
                const randomIndex = Math.floor(
                  Math.random() * registeredObjects.length
                );

                setSelectedObject(registeredObjects[randomIndex]);
              }
            }
          }
        }
      } catch (error) {
        console.error('Could not load alarm task:', error);
      } finally {
        setLoading(false);
      }
    }

    loadAlarmTask();
  }, []);

  return (
    <>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#111420"
      />

      {loading ? (
        <View
          style={{
            flex: 1,
            backgroundColor: '#111420',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <ActivityIndicator size="large" color="#8979FF" />
        </View>
      ) : activeAlarm?.activity === 'math' ? (
        <MathChallengeScreen
          onCompleted={() => setActiveAlarm(null)}
        />
      ) : activeAlarm?.activity === 'memory' ? (
        <MemoryChallengeScreen
          onCompleted={() => setActiveAlarm(null)}
        />
      ) : activeAlarm?.activity === 'typing' ? (
        <TypingChallengeScreen
          onCompleted={() => setActiveAlarm(null)}
        />
      ) : activeAlarm?.activity === 'object-hunt' ? (
        <ObjectHuntScreen
          targetObject={selectedObject}
          onCompleted={() => setActiveAlarm(null)}
        />
      ) : showObjectRegistration ? (
        <ObjectRegistrationScreen
          onBack={() => setShowObjectRegistration(false)}
        />
      ) : (
        <HomeScreen
          onManageObjects={() => setShowObjectRegistration(true)}
        />
      )}
    </>
  );
}
