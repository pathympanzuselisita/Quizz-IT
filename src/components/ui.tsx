import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { play } from '../audio/sound';
import { Animated, Easing, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { NATIVE } from './anim';
import { answerLetters, colors, LANDSCAPE, scaledStyles, sz, Variant, variantFor, variants } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Les anciens libellés commençaient par un emoji (« 🌍  Classement »).
 * On les remplace automatiquement par une vraie icône vectorielle, plus nette et plus « premium ».
 */
const EMOJI_ICONS: Record<string, IconName> = {
  '⚔️': 'flash',
  '🌍': 'trophy',
  '🌐': 'globe-outline',
  '🎯': 'school',
  '🎉': 'people',
  '🎬': 'play-circle',
  '🎁': 'gift',
  '🚫': 'ban',
  '🔒': 'lock-closed',
  '➕': 'person-add',
  '👥': 'people',
};
function splitIcon(label: string): { icon?: IconName; text: string } {
  for (const [emoji, icon] of Object.entries(EMOJI_ICONS)) {
    if (label.startsWith(emoji)) return { icon, text: label.slice(emoji.length).trim() };
  }
  return { text: label };
}

const EDGE = 5; // épaisseur du relief

/** Bouton « 3D » : dégradé, bord épais plus sombre, et il s'enfonce quand on appuie. */
export function BigButton({
  label,
  onPress,
  color,
  textColor,
  variant,
  icon,
  style,
  disabled,
  small,
}: {
  label: string;
  onPress: () => void;
  /** Ancienne API (couleur pleine) : convertie automatiquement en variante. */
  color?: string;
  textColor?: string;
  variant?: Variant;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  small?: boolean;
}) {
  // Désactivé : bleu nuit atténué plutôt qu'une couleur vive délavée
  const v = variants[disabled ? 'navy' : variant ?? variantFor(color)];
  const { icon: autoIcon, text } = splitIcon(label);
  const ic = icon ?? autoIcon;
  const fg = disabled ? colors.textDim : textColor && textColor !== colors.bg && textColor !== '#fff' && textColor !== colors.text ? textColor : v.text;
  const [down, setDown] = useState(false);
  return (
    <Pressable
      onPress={() => {
        play('tap');
        onPress();
      }}
      disabled={disabled}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      style={[styles.bigWrap, { opacity: disabled ? 0.7 : 1 }, style]}
      accessibilityRole="button"
      accessibilityLabel={text}
    >
      <View style={[styles.bigEdge, { backgroundColor: v.edge, borderRadius: sz(small ? 14 : 18) }]}>
        <LinearGradient
          colors={v.grad}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[
            styles.big,
            small && styles.bigSmall,
            { borderRadius: sz(small ? 14 : 18), transform: [{ translateY: down ? 0 : -sz(EDGE) }] },
          ]}
        >
          <View style={styles.shine} pointerEvents="none" />
          {ic ? <Ionicons name={ic} size={sz(small ? 17 : 21)} color={fg} style={{ marginRight: sz(8) }} /> : null}
          <Text style={[styles.bigText, small && styles.bigTextSmall, { color: fg }]} numberOfLines={1} adjustsFontSizeToFit>
            {text}
          </Text>
        </LinearGradient>
      </View>
    </Pressable>
  );
}

/** Carte en dégradé avec un fin liseré lumineux. */
export function Card({
  children,
  style,
  variant,
  glow,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: Variant;
  glow?: string;
}) {
  const grad: [string, string] = variant ? variants[variant].grad : [colors.cardHi, colors.card];
  return (
    <LinearGradient
      colors={grad}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, glow ? { borderColor: glow, shadowColor: glow, shadowOpacity: 0.5, shadowRadius: 18 } : null, style]}
    >
      {children}
    </LinearGradient>
  );
}

/** Icône vectorielle dans une pastille en dégradé. */
export function IconBubble({ name, variant = 'gold', size = 44 }: { name: IconName; variant?: Variant; size?: number }) {
  const v = variants[variant];
  const s = sz(size);
  return (
    <LinearGradient colors={v.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: s, height: s, borderRadius: s / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={s * 0.52} color={v.text} />
    </LinearGradient>
  );
}

/** Petite étiquette arrondie (catégorie, niveau…). */
export function Pill({ icon, label, color = colors.textDim }: { icon?: IconName; label: string; color?: string }) {
  return (
    <View style={styles.pill}>
      {icon ? <Ionicons name={icon} size={sz(13)} color={color} style={{ marginRight: sz(4) }} /> : null}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/** Carte de la question : dégradé, liseré doré lumineux, étiquette (catégorie, x2…) au-dessus. */
export function QuestionCard({ text, tag, tagIcon, highlight }: { text: string; tag?: string; tagIcon?: IconName; highlight?: string }) {
  useEffect(() => play('whoosh'), [text]);
  return (
    <LinearGradient colors={[colors.cardHi, '#0F1730']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.question}>
      <View style={styles.questionShine} pointerEvents="none" />
      {tag ? (
        <View style={styles.qTagRow}>
          <Pill icon={tagIcon} label={tag} color={highlight ?? colors.primary} />
        </View>
      ) : null}
      <Text style={styles.questionText}>{text}</Text>
    </LinearGradient>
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
  const v = variants[state === 'correct' ? 'green' : state === 'wrong' ? 'red' : 'navy'];
  const selected = state === 'selected';
  const [down, setDown] = useState(false);

  // Apparition en cascade
  const appear = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    appear.setValue(0);
    Animated.spring(appear, { toValue: 1, delay: 80 + index * 70, useNativeDriver: NATIVE, damping: 15, stiffness: 160 }).start();
  }, [appearKey, index, appear]);

  // Rebond si juste, tremblement si faux
  const scale = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state === 'correct') {
      Animated.sequence([
        Animated.spring(scale, { toValue: 1.05, useNativeDriver: NATIVE, speed: 40, bounciness: 12 }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: NATIVE, speed: 20, bounciness: 10 }),
      ]).start();
    } else if (state === 'wrong') {
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: NATIVE }).start();
    } else {
      Animated.spring(scale, { toValue: selected ? 1.02 : 1, useNativeDriver: NATIVE, speed: 30 }).start();
    }
  }, [state, selected, scale, shake]);

  const pressedDown = down || selected || state === 'correct' || state === 'wrong';

  return (
    <Animated.View
      style={{
        opacity: Animated.multiply(appear, state === 'dim' ? 0.4 : 1),
        transform: [
          { translateX: appear.interpolate({ inputRange: [0, 1], outputRange: [index % 2 ? 40 : -40, 0] }) },
          { translateX: shake.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], outputRange: [0, -10, 9, -7, 5, -2, 0] }) },
          { scale },
        ],
      }}
    >
      <Pressable
        onPress={() => {
          play('tap');
          onPress();
        }}
        disabled={state !== 'idle'}
        onPressIn={() => setDown(true)}
        onPressOut={() => setDown(false)}
        accessibilityRole="button"
        accessibilityLabel={`Réponse ${answerLetters[index]} : ${label}`}
        style={styles.answerWrap}
      >
        <View style={[styles.answerEdge, { backgroundColor: selected ? '#B98200' : v.edge }]}>
          <LinearGradient
            colors={v.grad}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[
              styles.answer,
              { borderColor: selected ? colors.primary : colors.border, transform: [{ translateY: pressedDown ? -sz(1) : -sz(4) }] },
            ]}
          >
            <View
              style={[
                styles.letter,
                selected && { backgroundColor: colors.primary },
                (state === 'correct' || state === 'wrong') && { backgroundColor: 'rgba(255,255,255,0.25)' },
              ]}
            >
              {state === 'correct' || state === 'wrong' ? (
                <Ionicons name={state === 'correct' ? 'checkmark' : 'close'} size={sz(20)} color="#fff" />
              ) : (
                <Text style={[styles.letterText, selected && { color: colors.bg }]}>{answerLetters[index]}</Text>
              )}
            </View>
            <Text style={styles.answerText}>{label}</Text>
            {badge ? <Text style={styles.badge}>{badge}</Text> : null}
          </LinearGradient>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Barre de temps fluide en dégradé, qui passe du vert au jaune puis au rouge. */
export function TimerBar({ progress }: { progress: number }) {
  const val = useRef(new Animated.Value(progress)).current;
  const last = useRef(progress);
  useEffect(() => {
    // Tic-tac sur les 3 dernières secondes (10 s par question)
    for (const th of [0.3, 0.2, 0.1]) if (last.current > th && progress <= th && progress > 0) play('tick');
    if (progress > last.current) val.setValue(progress); // nouvelle question : on repart plein
    else Animated.timing(val, { toValue: Math.max(0, progress), duration: 110, easing: Easing.linear, useNativeDriver: false }).start();
    last.current = progress;
  }, [progress, val]);
  const width = val.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  const grad: [string, string] = progress > 0.5 ? ['#3FBF74', '#1F8F4E'] : progress > 0.25 ? ['#F7C548', '#D99613'] : ['#E0506B', '#B3233F'];
  return (
    <View style={styles.timerTrack}>
      <Animated.View style={[styles.timerFill, { width }]}>
        <LinearGradient colors={grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: sz(7) }} />
      </Animated.View>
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
  bigWrap: { marginVertical: 7 },
  bigEdge: { paddingTop: 0 },
  big: {
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  bigSmall: { minHeight: 42, paddingVertical: 9, paddingHorizontal: 14 },
  shine: { position: 'absolute', top: 0, left: 0, right: 0, height: '45%', backgroundColor: 'rgba(255,255,255,0.16)', borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  bigText: { fontSize: 18, fontWeight: '900', letterSpacing: 0.3 },
  bigTextSmall: { fontSize: 15 },
  card: { borderRadius: 22, padding: 16, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  answerWrap: { marginVertical: LANDSCAPE ? 8 : 6 },
  answerEdge: { borderRadius: 18 },
  answer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 2,
    paddingVertical: 12,
    paddingHorizontal: 12,
    minHeight: LANDSCAPE ? 84 : 62,
  },
  letter: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  letterText: { color: colors.text, fontSize: 16, fontWeight: '900' },
  answerText: { color: '#fff', fontSize: LANDSCAPE ? 19 : 17, fontWeight: '800', flex: 1 },
  badge: { color: '#fff', fontSize: 13, fontWeight: '800', marginLeft: 8 },
  timerTrack: { height: 14, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 7, overflow: 'hidden', marginVertical: 12, borderWidth: 1, borderColor: colors.border },
  timerFill: { height: '100%', borderRadius: 7, overflow: 'hidden' },
  pop: { fontSize: 20, fontWeight: '900' },
  question: { borderRadius: 24, paddingVertical: 22, paddingHorizontal: 18, minHeight: LANDSCAPE ? 190 : 150, justifyContent: 'center', marginBottom: LANDSCAPE ? 18 : 12, borderWidth: 1.5, borderColor: 'rgba(245,184,46,0.28)', overflow: 'hidden', shadowColor: '#F5B82E', shadowOpacity: 0.15, shadowRadius: 16, elevation: 6 },
  questionShine: { position: 'absolute', top: -60, left: -40, width: 220, height: 160, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.05)' },
  qTagRow: { alignItems: 'center', marginBottom: 10 },
  questionText: { color: colors.text, fontSize: LANDSCAPE ? 27 : 22, fontWeight: '900', textAlign: 'center', lineHeight: LANDSCAPE ? 35 : 29 },
});

/** Réponses : une colonne sur téléphone, grille 2 × 2 en paysage (ordinateur). */
export function AnswerGrid({ children }: { children: ReactNode }) {
  if (!LANDSCAPE) return <View>{children}</View>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
      {React.Children.map(children, (c) => (
        <View style={{ width: '49.2%' }}>{c}</View>
      ))}
    </View>
  );
}
