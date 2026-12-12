
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Alert,
} from 'react-native';

import { AlarmBridge } from '../native/AlarmBridge';

type Props = {
  onCompleted: () => void;
};

type Mode = 'simon' | 'grid' | 'cards' | 'pattern';

const COLORS = [
  '#F45B69',
  '#4ECDC4',
  '#FFD166',
  '#8175E5',
];

const SHAPES = [
  { symbol: '●', color: '#F45B69' },
  { symbol: '■', color: '#4ECDC4' },
  { symbol: '▲', color: '#FFD166' },
  { symbol: '◆', color: '#8175E5' },
  { symbol: '★', color: '#F59E5B' },
  { symbol: '⬟', color: '#55A6E8' },
];

function randomInt(max: number) {
  return Math.floor(Math.random() * max);
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function randomSequence(length: number, max: number) {
  return Array.from({ length }, () => randomInt(max));
}

async function completeAlarm(onCompleted: () => void) {
  try {
    await AlarmBridge.stopRingingAlarm();
    onCompleted();
  } catch (error) {
    console.error('Could not stop alarm:', error);
    Alert.alert(
      'Alarm still ringing',
      'The challenge was completed, but SmartAlarm could not stop the alarm. Please try again.',
    );
  }
}

export default function MemoryChallengeScreen({ onCompleted }: Props) {
  const modes: Mode[] = ['simon', 'grid', 'cards', 'pattern'];

  const [mode] = useState<Mode>(() => modes[randomInt(modes.length)]);

  return (
    <View style={styles.container}>
      {mode === 'simon' && (
        <SimonGame onCompleted={onCompleted} />
      )}

      {mode === 'grid' && (
        <GridGame onCompleted={onCompleted} />
      )}

      {mode === 'cards' && (
        <CardGame onCompleted={onCompleted} />
      )}

      {mode === 'pattern' && (
        <PatternGame onCompleted={onCompleted} />
      )}
    </View>
  );
}

// --------------------------------------------------
// 1. SIMON SAYS TILE SEQUENCE
// --------------------------------------------------

function SimonGame({ onCompleted }: Props) {
  const [sequence, setSequence] = useState(() => randomSequence(5, 4));
  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [index, setIndex] = useState(0);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (phase !== 'show') return;

    let step = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const showNext = () => {
      if (step >= sequence.length) {
        setHighlighted(null);
        setPhase('input');
        return;
      }

      const tile = sequence[step];
      setHighlighted(tile);

      timers.push(setTimeout(() => {
        setHighlighted(null);

        timers.push(setTimeout(() => {
          step++;
          showNext();
        }, 250));
      }, 550));
    };

    timers.push(setTimeout(showNext, 500));

    return () => timers.forEach(clearTimeout);
  }, [phase, sequence]);

  async function pressTile(tile: number) {
    if (phase !== 'input' || busy) return;

    if (sequence[index] !== tile) {
      setSequence(randomSequence(5, 4));
      setIndex(0);
      setPhase('show');
      return;
    }

    if (index === sequence.length - 1) {
      setBusy(true);
      await completeAlarm(onCompleted);
      setBusy(false);
      return;
    }

    setIndex(previous => previous + 1);
  }

  return (
    <View style={styles.game}>
      <Text style={styles.heading}>SIMON SAYS</Text>

      <Text style={styles.subtitle}>
        Watch the tiles light up. Repeat the sequence in the same order.
      </Text>

      <Text style={styles.instruction}>
        {phase === 'show'
          ? 'WATCH THE SEQUENCE'
          : `REPEAT THE SEQUENCE · ${index + 1}/${sequence.length}`}
      </Text>

      <View style={styles.tileGrid}>
        {COLORS.map((color, i) => (
          <Pressable
            key={i}
            onPress={() => pressTile(i)}
            disabled={phase !== 'input' || busy}
            style={[
              styles.simonTile,
              {
                backgroundColor:
                  highlighted === i ? color : `${color}45`,
                borderColor: color,
                opacity: phase === 'input' ? 1 : 0.9,
              },
            ]}
          >
            <Text style={styles.tileNumber}>{i + 1}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.footer}>
        A wrong tile restarts the sequence with a new pattern.
      </Text>
    </View>
  );
}

// --------------------------------------------------
// 2. FLASHING GRID
// --------------------------------------------------

function GridGame({ onCompleted }: Props) {
  const [target, setTarget] = useState(() => shuffle(
    Array.from({ length: 9 }, (_, i) => i),
  ).slice(0, 4));

  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (phase !== 'show') return;

    const timer = setTimeout(() => setPhase('input'), 3000);
    return () => clearTimeout(timer);
  }, [phase, target]);

  async function pressCell(cell: number) {
    if (phase !== 'input' || busy) return;

    if (!target.includes(cell) || selected.includes(cell)) {
      setTarget(shuffle(
        Array.from({ length: 9 }, (_, i) => i),
      ).slice(0, 4));

      setSelected([]);
      setPhase('show');
      return;
    }

    const updated = [...selected, cell];
    setSelected(updated);

    if (updated.length === target.length) {
      setBusy(true);
      await completeAlarm(onCompleted);
      setBusy(false);
    }
  }

  return (
    <View style={styles.game}>
      <Text style={styles.heading}>FLASHING GRID</Text>

      <Text style={styles.subtitle}>
        Memorize the highlighted cells and select all their positions.
      </Text>

      <Text style={styles.instruction}>
        {phase === 'show'
          ? 'MEMORIZE THE PATTERN'
          : `FIND THE CELLS · ${selected.length}/4`}
      </Text>

      <View style={styles.grid}>
        {Array.from({ length: 9 }, (_, i) => (
          <Pressable
            key={i}
            onPress={() => pressCell(i)}
            style={[
              styles.gridCell,
              {
                backgroundColor:
                  phase === 'show' && target.includes(i)
                    ? '#A99DFF'
                    : selected.includes(i)
                      ? '#4ECDC4'
                      : '#292E40',
              },
            ]}
          />
        ))}
      </View>

      <Text style={styles.footer}>
        Remember the positions, not just the number of cells.
      </Text>
    </View>
  );
}

// --------------------------------------------------
// 3. CARD FLIP MEMORY
// --------------------------------------------------

type Card = {
  id: number;
  pair: number;
};

function createCards(): Card[] {
  return shuffle([
    { id: 0, pair: 0 },
    { id: 1, pair: 0 },
    { id: 2, pair: 1 },
    { id: 3, pair: 1 },
    { id: 4, pair: 2 },
    { id: 5, pair: 2 },
    { id: 6, pair: 3 },
    { id: 7, pair: 3 },
  ]);
}

const CARD_SYMBOLS = ['●', '▲', '◆', '★'];

function CardGame({ onCompleted }: Props) {
  const [cards] = useState(createCards);
  const [phase, setPhase] = useState<'show' | 'play'>('show');
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPhase('play');
    }, 3500);

    return () => clearTimeout(timer);
  }, []);

  async function pressCard(index: number) {
    if (
      phase !== 'play' ||
      locked ||
      open.includes(index) ||
      matched.includes(index) ||
      busy
    ) return;

    const updatedOpen = [...open, index];
    setOpen(updatedOpen);

    if (updatedOpen.length !== 2) return;

    setLocked(true);

    const first = cards[updatedOpen[0]];
    const second = cards[updatedOpen[1]];

    if (first.pair === second.pair) {
      const updatedMatched = [...matched, ...updatedOpen];
      setMatched(updatedMatched);

      setTimeout(async () => {
        setOpen([]);
        setLocked(false);

        if (updatedMatched.length === cards.length) {
          setBusy(true);
          await completeAlarm(onCompleted);
          setBusy(false);
        }
      }, 500);
    } else {
      setTimeout(() => {
        setOpen([]);
        setLocked(false);
      }, 850);
    }
  }

  return (
    <View style={styles.game}>
      <Text style={styles.heading}>CARD FLIP MEMORY</Text>

      <Text style={styles.subtitle}>
        Memorize the cards, then find all matching pairs.
      </Text>

      <Text style={styles.instruction}>
        {phase === 'show' ? 'MEMORIZE THE CARDS' : 'FIND MATCHING PAIRS'}
      </Text>

      <View style={styles.cardsGrid}>
        {cards.map((card, index) => {
          const visible =
            phase === 'show' ||
            open.includes(index) ||
            matched.includes(index);

          return (
            <Pressable
              key={card.id}
              onPress={() => pressCard(index)}
              style={[
                styles.memoryCard,
                visible && styles.memoryCardVisible,
              ]}
            >
              <Text style={styles.cardSymbol}>
                {visible ? CARD_SYMBOLS[card.pair] : '?'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.footer}>
        Find all four matching pairs to dismiss the alarm.
      </Text>
    </View>
  );
}

// --------------------------------------------------
// 4. COLOUR AND SHAPE PATTERN
// --------------------------------------------------

function PatternGame({ onCompleted }: Props) {
  const [sequence, setSequence] = useState(() => randomSequence(4, 6));
  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (phase !== 'show') return;

    const timer = setTimeout(() => setPhase('input'), 3500);
    return () => clearTimeout(timer);
  }, [phase, sequence]);

  async function pressShape(shape: number) {
    if (phase !== 'input' || busy) return;

    if (sequence[index] !== shape) {
      setSequence(randomSequence(4, 6));
      setIndex(0);
      setPhase('show');
      return;
    }

    if (index === sequence.length - 1) {
      setBusy(true);
      await completeAlarm(onCompleted);
      setBusy(false);
      return;
    }

    setIndex(previous => previous + 1);
  }

  return (
    <View style={styles.game}>
      <Text style={styles.heading}>COLOUR & SHAPE</Text>

      <Text style={styles.subtitle}>
        Memorize the sequence of shapes and colours. Reproduce it in order.
      </Text>

      <Text style={styles.instruction}>
        {phase === 'show'
          ? 'MEMORIZE THE PATTERN'
          : `REPEAT THE PATTERN · ${index + 1}/${sequence.length}`}
      </Text>

      <View style={styles.patternDisplay}>
        {phase === 'show' ? (
          sequence.map((item, i) => (
            <Text
              key={i}
              style={{
                color: SHAPES[item].color,
                fontSize: 35,
                marginHorizontal: 5,
              }}
            >
              {SHAPES[item].symbol}
            </Text>
          ))
        ) : (
          <Text style={styles.hiddenSequence}>?  ?  ?  ?</Text>
        )}
      </View>

      <View style={styles.shapeOptions}>
        {SHAPES.map((shape, i) => (
          <Pressable
            key={i}
            onPress={() => pressShape(i)}
            style={styles.shapeOption}
          >
            <Text style={{ color: shape.color, fontSize: 32 }}>
              {shape.symbol}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.footer}>
        Choose the shapes in exactly the same order.
      </Text>
    </View>
  );
}

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111420',
    justifyContent: 'center',
    padding: 22,
  },
  game: {
    alignItems: 'center',
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: '#A5A8B9',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 28,
    lineHeight: 21,
  },
  instruction: {
    color: '#A99DFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 22,
    textAlign: 'center',
  },
  tileGrid: {
    width: 260,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
  },
  simonTile: {
    width: 115,
    height: 115,
    borderRadius: 20,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileNumber: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
  },
  grid: {
    width: 270,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridCell: {
    width: 84,
    height: 84,
    borderRadius: 13,
  },
  cardsGrid: {
    width: 290,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  memoryCard: {
    width: 65,
    height: 85,
    borderRadius: 12,
    backgroundColor: '#292E40',
    borderWidth: 1,
    borderColor: '#4A5068',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoryCardVisible: {
    backgroundColor: '#454064',
    borderColor: '#A99DFF',
  },
  cardSymbol: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
  },
  patternDisplay: {
    height: 90,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#242A40',
    borderRadius: 16,
    width: '100%',
    marginBottom: 25,
  },
  hiddenSequence: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
  },
  shapeOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  shapeOption: {
    width: 75,
    height: 75,
    backgroundColor: '#292E40',
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footer: {
    color: '#85899C',
    textAlign: 'center',
    marginTop: 28,
    fontSize: 12,
    lineHeight: 19,
  },
});
