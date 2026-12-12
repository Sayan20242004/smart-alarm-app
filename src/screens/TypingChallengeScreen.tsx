
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Keyboard,
  ScrollView,
} from 'react-native';

import { AlarmBridge } from '../native/AlarmBridge';

const sentences = [
  'Every morning is a new opportunity to achieve something great.',
  'Consistency is more important than occasional perfection.',
  'Small steps every day lead to remarkable results.',
  'Discipline is choosing what you want most over what you want now.',
  'A focused mind can accomplish more than a busy schedule.',
  'Success begins with the decision to try one more time.',
  'Wake up with determination and go to bed with satisfaction.',
  'Great things are achieved through patience and persistence.',
];

interface Props {
  onCompleted: () => void;
}

export default function TypingChallengeScreen({ onCompleted }: Props) {
  const [sentence] = useState(
    () => sentences[Math.floor(Math.random() * sentences.length)],
  );

  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  async function checkAnswer() {
    Keyboard.dismiss();

    const normalize = (value: string) =>
      value.trim().replace(/\s+/g, ' ').toLowerCase();

    if (!answer.trim()) {
      setError('Type the sentence before submitting.');
      return;
    }

    if (normalize(answer) !== normalize(sentence)) {
      setError('Not quite right. Check the sentence and try again.');
      return;
    }

    try {
      setChecking(true);
      await AlarmBridge.stopRingingAlarm();
      onCompleted();
    } catch (err) {
      console.error('Could not stop alarm:', err);
      setError('Could not stop the alarm. Please try again.');
      setChecking(false);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>SMARTALARM</Text>

      <Text style={styles.heading}>Wake Up & Type</Text>

      <Text style={styles.subtitle}>
        Type the sentence below correctly to turn off your alarm.
      </Text>

      <View style={styles.progressCard}>
        <Text style={styles.progressLabel}>YOUR WAKE-UP TASK</Text>
        <Text style={styles.progressTitle}>Typing Challenge</Text>
        <Text style={styles.progressDescription}>
          Focus carefully. Every word matters!
        </Text>
      </View>

      <View style={styles.sentenceCard}>
        <Text style={styles.sentenceLabel}>TYPE THIS SENTENCE</Text>
        <Text style={styles.sentence}>{sentence}</Text>
      </View>

      <Text style={styles.inputLabel}>YOUR ANSWER</Text>

      <TextInput
        style={styles.input}
        value={answer}
        onChangeText={value => {
          setAnswer(value);
          setError('');
        }}
        placeholder="Start typing here..."
        placeholderTextColor="#777C91"
        multiline
        textAlignVertical="top"
        autoCapitalize="sentences"
        autoCorrect={false}
        editable={!checking}
      />

      {error !== '' && (
        <Text style={styles.error}>{error}</Text>
      )}

      <Pressable
        style={[
          styles.submitButton,
          checking && styles.disabledButton,
        ]}
        onPress={checkAnswer}
        disabled={checking}
      >
        <Text style={styles.submitText}>
          {checking ? 'Checking...' : 'Submit Answer'}
        </Text>
      </Pressable>

      <Text style={styles.footer}>
        Keep trying. Your alarm stops only when you get it right.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#111420',
    padding: 24,
    paddingTop: 65,
    justifyContent: 'center',
  },
  eyebrow: {
    color: '#A99DFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    textAlign: 'center',
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 15,
  },
  subtitle: {
    color: '#A0A4B6',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10,
    marginBottom: 30,
  },
  progressCard: {
    backgroundColor: '#24253B',
    padding: 19,
    borderRadius: 17,
    marginBottom: 22,
  },
  progressLabel: {
    color: '#A99DFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  progressTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    marginTop: 9,
  },
  progressDescription: {
    color: '#A0A4B6',
    fontSize: 12,
    marginTop: 6,
  },
  sentenceCard: {
    backgroundColor: '#292E43',
    borderWidth: 1,
    borderColor: '#514A82',
    borderRadius: 17,
    padding: 20,
    marginBottom: 25,
  },
  sentenceLabel: {
    color: '#A99DFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 14,
  },
  sentence: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '600',
    lineHeight: 30,
  },
  inputLabel: {
    color: '#A0A4B6',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  input: {
    minHeight: 125,
    backgroundColor: '#252A3C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#41465B',
    padding: 16,
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 25,
  },
  error: {
    color: '#FF8585',
    fontSize: 13,
    marginTop: 12,
  },
  submitButton: {
    backgroundColor: '#6958E5',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  footer: {
    color: '#777C91',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 20,
    marginBottom: 20,
  },
});
