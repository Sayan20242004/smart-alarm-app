
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  Keyboard,
} from 'react-native';
import { AlarmBridge } from '../native/AlarmBridge';

type Props = {
  onCompleted: () => void;
};

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateQuestion() {
  const type = randomInt(0, 2);

  if (type === 0) {
    const a = randomInt(12, 24);
    const b = randomInt(3, 8);
    const c = randomInt(15, 45);
    const d = randomInt(2, 6);

    return {
      expression: `(${a} × ${b}) + (${c} × ${d})`,
      answer: a * b + c * d,
    };
  }

  if (type === 1) {
    const a = randomInt(14, 25);
    const b = randomInt(3, 9);
    const divisor = randomInt(2, 6);
    const quotient = randomInt(8, 18);
    const c = divisor * quotient;

    return {
      expression: `(${a} × ${b}) - (${c} ÷ ${divisor})`,
      answer: a * b - quotient,
    };
  }

  const a = randomInt(12, 25);
  const b = randomInt(8, 18);
  const c = randomInt(3, 8);
  const d = randomInt(10, 30);

  return {
    expression: `(${a} + ${b}) × ${c} - ${d}`,
    answer: (a + b) * c - d,
  };
}

export default function MathChallengeScreen({ onCompleted }: Props) {
  const question = useMemo(() => generateQuestion(), []);
  const [answer, setAnswer] = useState('');
  const [checking, setChecking] = useState(false);
  const [wrongAnswer, setWrongAnswer] = useState(false);

  async function checkAnswer() {
    if (checking) return;

    const enteredAnswer = answer.trim();

    if (!enteredAnswer) {
      Alert.alert('Enter your answer', 'Solve the calculation first.');
      return;
    }

    if (Number(enteredAnswer) !== question.answer) {
      setWrongAnswer(true);
      setAnswer('');
      return;
    }

    Keyboard.dismiss();
    setChecking(true);

    try {
      await AlarmBridge.stopRingingAlarm();
      onCompleted();
    } catch (error) {
      console.error('Could not stop alarm:', error);
      setChecking(false);
      Alert.alert(
        'Could not stop alarm',
        'Your answer is correct, but SmartAlarm could not stop the ringing. Please try again.',
      );
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>WAKE UP!</Text>

      <Text style={styles.subtitle}>
        Solve this calculation to turn off your alarm.
      </Text>

      <View style={styles.questionCard}>
        <Text style={styles.questionLabel}>YOUR MATH CHALLENGE</Text>
        <Text style={styles.expression}>{question.expression}</Text>
        <Text style={styles.questionHint}>
          Calculate carefully. You can do this!
        </Text>
      </View>

      <TextInput
        style={styles.input}
        value={answer}
        onChangeText={value => {
          setAnswer(value);
          setWrongAnswer(false);
        }}
        placeholder="Enter your answer"
        placeholderTextColor="#85899C"
        keyboardType="number-pad"
        returnKeyType="done"
        onSubmitEditing={checkAnswer}
        editable={!checking}
      />

      {wrongAnswer && (
        <Text style={styles.error}>
          Incorrect answer. Try again!
        </Text>
      )}

      <Pressable
        style={[styles.button, checking && styles.disabledButton]}
        onPress={checkAnswer}
        disabled={checking}
      >
        <Text style={styles.buttonText}>
          {checking ? 'STOPPING ALARM...' : 'SUBMIT ANSWER'}
        </Text>
      </Pressable>

      <Text style={styles.footer}>
        Your alarm will stop only after you solve the challenge.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111420',
    justifyContent: 'center',
    padding: 25,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: '#A5A8B9',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 35,
    fontSize: 14,
  },
  questionCard: {
    backgroundColor: '#242A40',
    borderRadius: 20,
    padding: 25,
    alignItems: 'center',
    marginBottom: 25,
  },
  questionLabel: {
    color: '#A99DFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  expression: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
    textAlign: 'center',
    marginVertical: 25,
  },
  questionHint: {
    color: '#A5A8B9',
    fontSize: 12,
  },
  input: {
    backgroundColor: '#292E40',
    color: '#FFFFFF',
    borderRadius: 14,
    padding: 17,
    fontSize: 22,
    textAlign: 'center',
  },
  error: {
    color: '#FF7777',
    textAlign: 'center',
    marginTop: 12,
  },
  button: {
    backgroundColor: '#6958E5',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  footer: {
    color: '#85899C',
    textAlign: 'center',
    marginTop: 25,
    fontSize: 12,
  },
});
