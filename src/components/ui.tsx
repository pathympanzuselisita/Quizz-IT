import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View, ViewStyle } from 'react-native';
import { NATIVE } from './anim';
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
  appearKey,
}: {
  index: number;
  label: string;
  state: AnswerState;
  onPress: () => void;
  badge?: string;
  /** Change à chaque nouvelle question : les réponses réapparaissent en cascade. */
  appearKey?: string | number;
}) {
  const bg = state === 'correct' ? colors.good : state === 'wrong' ? colors.bad : colors.card;
  const selected = state === 'selected';

  // Apparition en cascade
  const appear = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    appear.setValue(0);
    Animated.spring(appear, { toValue: 1, delay: 80 + index * 70, useNativeDriver: NATIVE, damping: 15, stiffness: 160 }).start();
  }, [appearKey, index, appear]);

  // Réaction à la correction : rebond si juste, tremblement si faux, léger zoom à la sélection
  const scale = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state === 'correct') {
      Animated.sequence([
        Animated.spring(scale, { toValue: 1.06, useNativeDriver: NATIVE, speed: 40, bounciness: 12 }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: NATIVE, speed: 20, bounciness: 10 }),
      ]).start();
    } else if (state === 'wrong') {
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: NATIVE }).start();
    } else {
      Animated.spring(scale, { toValue: selected ? 1.02 : 1, useNativeDriver: NATIVE, speed: 30 }).start();
    }
  }, [state, selected, scale, shake]);

  return (
    <Animated.View
      style={{
        opacity: appear,
        transform: [
          { translateX: appear.interpolate({ inputRange: [0, 1], outputRange: [index % 2 ? 40 : -40, 0] }) },
          { translateX: shake.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], outputRange: [0, -10, 9, -7, 5, -2, 0] }) },
          { scale },
        ],
      }}
    >
      <Pressable
        onPress={onPress}
        disabled={state !== 'idle'}
        style={({ pressed }) => [
          styles.answer,
          {
            backgroundColor: bg,
            opacity: state === 'dim' ? 0.4 : 1,
            borderColor: selected ? colors.primary : pressed ? colors.textDim : 'transparent',
            transform: [{ scale: pressed ? 0.97 : 1 }],
          },
        ]}
      >
        <View style={[styles.letter, selected && { backgroundColor: colors.primary }, (state === 'correct' || state === 'wrong') && { backgroundColor: '#ffffff33' }]}>
          <Text style={[styles.letterText, selected && { color: colors.bg }]}>{state === 'correct' ? '✓' : state === 'wrong' ? '✕' : answerLetters[index]}</Text>
        </View>
        <Text style={styles.answerText}>{label}</Text>
        {badge ? <Text style={styles.badge}>{badge}</Text> : null}
      </Pressable>
    </Animated.View>
  );
}

/** Barre de temps fluide qui passe du vert au jaune puis au rouge. */
export function TimerBar({ progress }: { progress: number }) {
  const v = useRef(new Animated.Value(progress)).current;
  const last = useRef(progress);
  useEffect(() => {
    if (progress > last.current) v.setValue(progress); // nouvelle question : on repart plein
    else Animated.timing(v, { toValue: Math.max(0, progress), duration: 110, easing: Easing.linear, useNativeDriver: false }).start();
    last.current = progress;
  }, [progress, v]);
  const width = v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  const backgroundColor = v.interpolate({ inputRange: [0, 0.25, 0.5, 1], outputRange: [colors.bad, colors.primary, colors.good, colors.good] });
  return (
    <View style={styles.timerTrack}>
      <Animated.View style={[styles.timerFill, { width, backgroundColor }]} />
    </View>
  );
}

/** Petit texte "+18" qui apparaît et monte. */
export function PopText({ text, color }: { text: string; color: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: NATIVE }).start();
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
