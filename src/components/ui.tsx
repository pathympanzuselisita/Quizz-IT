import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View, ViewStyle } from 'react-native';
import { answerLetters, colors, scaledStyles, sz } from '../theme';

export function BigButton({
  label,
  onPress,
  color = colors.primary,
  textColor = colors.bg,
  style,
  disabled,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  style?: ViewStyle;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.big,
        { backgroundColor: color, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}
    >
      <Text style={[styles.bigText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export type AnswerState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dim';

export function AnswerButton({
  index,
  label,
  state,
  onPress,
  badge,
}: {
  index: number;
  label: string;
  state: AnswerState;
  onPress: () => void;
  badge?: string;
}) {
  const bg = state === 'correct' ? colors.good : state === 'wrong' ? colors.bad : colors.card;
  const selected = state === 'selected';
  return (
    <Pressable
      onPress={onPress}
      disabled={state !== 'idle'}
      style={({ pressed }) => [
        styles.answer,
        {
          backgroundColor: bg,
          opacity: state === 'dim' ? 0.4 : 1,
          borderColor: selected ? colors.primary : pressed ? colors.textDim : 'transparent',
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={[styles.letter, selected && { backgroundColor: colors.primary }, (state === 'correct' || state === 'wrong') && { backgroundColor: '#ffffff33' }]}>
        <Text style={[styles.letterText, selected && { color: colors.bg }]}>{answerLetters[index]}</Text>
      </View>
      <Text style={styles.answerText}>{label}</Text>
      {badge ? <Text style={styles.badge}>{badge}</Text> : null}
    </Pressable>
  );
}

export function TimerBar({ progress }: { progress: number }) {
  const color = progress > 0.5 ? colors.good : progress > 0.25 ? colors.primary : colors.bad;
  return (
    <View style={styles.timerTrack}>
      <View style={[styles.timerFill, { width: `${Math.max(0, progress) * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

/** Petit texte "+18" qui apparaît et monte. */
export function PopText({ text, color }: { text: string; color: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: true }).start();
  }, [text, anim]);
  return (
    <Animated.Text
      style={[
        styles.pop,
        {
          color,
          opacity: anim.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [10, -6] }) }],
        },
      ]}
    >
      {text}
    </Animated.Text>
  );
}

const styles = scaledStyles({
  big: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  bigText: { fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
  answer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 3,
    paddingVertical: 13,
    paddingHorizontal: 13,
    marginVertical: 5,
    minHeight: 64,
  },
  letter: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.bgSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  letterText: { color: colors.text, fontSize: 16, fontWeight: '900' },
  answerText: { color: '#fff', fontSize: 17, fontWeight: '700', flex: 1 },
  badge: { color: '#fff', fontSize: 13, fontWeight: '800', marginLeft: 8 },
  timerTrack: { height: 10, backgroundColor: colors.bgSoft, borderRadius: 5, overflow: 'hidden', marginVertical: 12 },
  timerFill: { height: '100%', borderRadius: 5 },
  pop: { fontSize: 20, fontWeight: '900' },
});
