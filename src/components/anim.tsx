import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { colors } from '../theme';

/** Le pilote natif n'existe pas sur le web : on l'active seulement sur téléphone. */
export const NATIVE = typeof document === 'undefined';

/* ---------- Apparition (fondu + glissement ou zoom), avec délai pour les effets en cascade ---------- */

export function FadeIn({
  children,
  delay = 0,
  from = 'bottom',
  distance = 18,
  style,
}: {
  children: ReactNode;
  delay?: number;
  from?: 'bottom' | 'top' | 'left' | 'right' | 'scale' | 'none';
  distance?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, delay, useNativeDriver: NATIVE, damping: 14, stiffness: 140, mass: 0.8 }).start();
  }, [v, delay]);
  const move = v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  const transform =
    from === 'bottom' ? [{ translateY: move }]
    : from === 'top' ? [{ translateY: Animated.multiply(move, -1) }]
    : from === 'left' ? [{ translateX: Animated.multiply(move, -1) }]
    : from === 'right' ? [{ translateX: move }]
    : from === 'scale' ? [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }]
    : [];
  const opacity = v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });
  return <Animated.View style={[style, { opacity, transform }]}>{children}</Animated.View>;
}

/** Délai standard entre deux éléments d'une cascade. */
export const stagger = (i: number, step = 55) => i * step;

/* ---------- Transition entre deux écrans ---------- */

export function ScreenTransition({ screenKey, children }: { screenKey: string; children: ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [screenKey, v]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/* ---------- Pulsation (attire l'œil sur un bouton important) ---------- */

export function Pulse({ children, active = true, style }: { children: ReactNode; active?: boolean; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
        Animated.timing(v, { toValue: 0, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, v]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

/* ---------- Nombre qui défile jusqu'à sa valeur ---------- */

export function CountUp({
  value,
  duration = 700,
  style,
  prefix = '',
  suffix = '',
  from,
}: {
  value: number;
  duration?: number;
  style?: StyleProp<TextStyle>;
  prefix?: string;
  suffix?: string;
  from?: number;
}) {
  const [shown, setShown] = useState(from ?? value);
  const current = useRef(from ?? value);
  useEffect(() => {
    const start = current.current;
    const delta = value - start;
    if (delta === 0) return;
    const t0 = Date.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const n = Math.round(start + delta * eased);
      current.current = n;
      setShown(n);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return (
    <Text style={style}>
      {prefix}
      {shown}
      {suffix}
    </Text>
  );
}

/* ---------- Confettis (victoire, promotion, podium) ---------- */

const CONFETTI_COLORS = [colors.primary, ...colors.accents, '#FFFFFF'];

export function Confetti({ count = 36, duration = 2600 }: { count?: number; duration?: number }) {
  const { width, height } = Dimensions.get('window');
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 120,
        delay: Math.random() * 500,
        size: 6 + Math.random() * 7,
        spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: Math.random() < 0.3,
        v: new Animated.Value(0),
      })),
    [count, width],
  );
  useEffect(() => {
    Animated.parallel(
      pieces.map((p) =>
        Animated.timing(p.v, { toValue: 1, duration, delay: p.delay, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }),
      ),
    ).start();
  }, [pieces, duration]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.x,
            top: -20,
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            borderRadius: p.round ? p.size / 2 : 2,
            backgroundColor: p.color,
            opacity: p.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
              { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
