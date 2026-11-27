import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { answerShapes, colors } from '../theme';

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
  const bg =
    state === 'correct' ? colors.good : state === 'wrong' ? colors.bad : colors.answers[index];
  return (
    <Pressable
      onPress={onPress}
      disabled={state !== 'idle'}
      style={({ pressed }) => [
        styles.answer,
        {
          backgroundColor: bg,
          opacity: state === 'dim' ? 0.35 : 1,
          borderWidth: state === 'selected' ? 4 : 0,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      <Text style={styles.shape}>{answerShapes[index]}</Text>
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

const styles = StyleSheet.create({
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
    borderColor: '#fff',
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginVertical: 5,
    minHeight: 64,
  },
  shape: { color: '#fff', fontSize: 22, marginRight: 14, width: 24, textAlign: 'center' },
  answerText: { color: '#fff', fontSize: 17, fontWeight: '700', flex: 1 },
  badge: { color: '#fff', fontSize: 13, fontWeight: '800', marginLeft: 8 },
  timerTrack: { height: 10, backgroundColor: colors.bgSoft, borderRadius: 5, overflow: 'hidden', marginVertical: 12 },
  timerFill: { height: '100%', borderRadius: 5 },
  pop: { fontSize: 20, fontWeight: '900' },
});
