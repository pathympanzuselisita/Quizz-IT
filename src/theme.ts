import { Dimensions, StyleSheet } from 'react-native';

export const colors = {
  bg: '#0D1B34',
  bgSoft: '#15284A',
  card: '#1E3765',
  primary: '#FFC93C',
  text: '#FFFFFF',
  textDim: '#A7B9DC',
  good: '#2ECC71',
  bad: '#E74C3C',
  // Couleurs d'accent propres à Quizz It (joueurs, boutons)
  accents: ['#2EC4B6', '#FF5D8F', '#4CC9F0', '#FF9F1C'],
  // Podium : or, argent, bronze
  medals: ['#FFC93C', '#C0C7D0', '#CD7F32'],
};

export const answerLetters = ['A', 'B', 'C', 'D'];

/* ---------- Taille adaptée à l'écran (jeu en portrait) ---------- */

// Maquette de référence : téléphone de 390 × 844 points (iPhone 13/14).
const BASE_W = 390;
const BASE_H = 844;
const win = Dimensions.get('window');
const shortSide = Math.min(win.width, win.height);
const longSide = Math.max(win.width, win.height);

/**
 * Facteur d'échelle global : on prend le côté le plus contraignant (largeur ou hauteur)
 * pour que tout tienne à l'écran, entre 0,8 (petits téléphones) et 1,3 (grands écrans).
 */
export const SCALE = Math.min(1.3, Math.max(0.8, Math.min(shortSide / BASE_W, longSide / BASE_H)));

/** Convertit une taille de la maquette en taille adaptée à l'écran. */
export const sz = (n: number) => Math.round(n * SCALE);

const SCALED_KEYS = new Set([
  'fontSize', 'lineHeight', 'letterSpacing',
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'padding', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'paddingHorizontal', 'paddingVertical',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius',
  'top', 'bottom', 'left', 'right', 'gap', 'rowGap', 'columnGap',
]);

/** Comme StyleSheet.create, mais toutes les tailles en nombre sont adaptées à l'écran. */
type StylesInput = Parameters<typeof StyleSheet.create>[0];

export function scaledStyles<S extends StylesInput>(styles: S & StylesInput): Readonly<S> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [name, style] of Object.entries(styles as Record<string, Record<string, unknown>>)) {
    const s: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(style)) s[k] = typeof v === 'number' && SCALED_KEYS.has(k) ? sz(v) : v;
    out[name] = s;
  }
  return StyleSheet.create(out as S);
}
