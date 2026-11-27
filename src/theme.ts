import { Dimensions, StyleSheet } from 'react-native';

export const colors = {
  bg: '#0B1530',
  bgSoft: '#13224A',
  card: '#1A2C5B',
  cardHi: '#24407E',
  border: 'rgba(255,255,255,0.09)',
  primary: '#FFC93C',
  text: '#FFFFFF',
  textDim: '#9FB0D9',
  good: '#22C55E',
  bad: '#F43F5E',
  // Couleurs d'accent propres à Quizz It (joueurs, boutons)
  accents: ['#2EC4B6', '#FF5D8F', '#4CC9F0', '#FF9F1C'],
  // Podium : or, argent, bronze
  medals: ['#FFC93C', '#C0C7D0', '#CD7F32'],
};

/**
 * Variantes de couleur des boutons et cartes « 3D » :
 * un dégradé (haut → bas) et une teinte plus sombre pour le bord épais qui donne le relief.
 */
export type Variant = 'gold' | 'teal' | 'pink' | 'sky' | 'orange' | 'navy' | 'green' | 'red';
export const variants: Record<Variant, { grad: [string, string]; edge: string; text: string }> = {
  gold: { grad: ['#FFDC63', '#FFB21E'], edge: '#C98300', text: '#1B1300' },
  teal: { grad: ['#4BE6D4', '#15A797'], edge: '#0B7468', text: '#04211E' },
  pink: { grad: ['#FF86AE', '#F2417C'], edge: '#B31D53', text: '#2A0414' },
  sky: { grad: ['#7ADDFF', '#2FA6E8'], edge: '#1670A8', text: '#04192A' },
  orange: { grad: ['#FFBA5C', '#FF8A00'], edge: '#BF6100', text: '#2A1500' },
  navy: { grad: ['#2A4687', '#1B2E61'], edge: '#0E1A3D', text: '#FFFFFF' },
  green: { grad: ['#4ADE80', '#16A34A'], edge: '#0E6B31', text: '#FFFFFF' },
  red: { grad: ['#FB7185', '#E11D48'], edge: '#9F1239', text: '#FFFFFF' },
};

/** Retrouve la variante correspondant à une ancienne couleur « pleine ». */
export function variantFor(color?: string): Variant {
  switch (color) {
    case colors.accents[0]: return 'teal';
    case colors.accents[1]: return 'pink';
    case colors.accents[2]: return 'sky';
    case colors.accents[3]: return 'orange';
    case colors.card:
    case colors.bgSoft:
    case colors.cardHi: return 'navy';
    case colors.good: return 'green';
    case colors.bad: return 'red';
    default: return 'gold';
  }
}

/** Éclaircit (amount > 0) ou assombrit (amount < 0) une couleur hexadécimale. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Polices : Fredoka pour les grands titres, Nunito (arrondie, très lisible) pour le reste. */
export const fonts = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  black: 'Nunito_900Black',
  extra: 'Nunito_800ExtraBold',
  bold: 'Nunito_700Bold',
  semi: 'Nunito_600SemiBold',
};

/** Police à utiliser selon la graisse demandée et la taille du texte. */
export function fontFor(weight: unknown, size: number | undefined): string {
  const w = String(weight ?? '600');
  if ((w === '900' || w === 'bold') && (size ?? 0) >= 24) return fonts.display;
  if (w === '900') return fonts.black;
  if (w === '800') return fonts.extra;
  if (w === '700' || w === 'bold') return fonts.bold;
  return fonts.semi;
}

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
    // Cartes pleines : fin liseré lumineux pour un rendu plus soigné
    if ((style.backgroundColor === colors.card || style.backgroundColor === colors.bgSoft) && 'borderRadius' in style && !('borderWidth' in style)) {
      s.borderWidth = 1;
      s.borderColor = colors.border;
    }
    // Texte : police du jeu selon la graisse (évite les graisses « fausses » sur Android)
    if (('fontSize' in style || 'fontWeight' in style) && !('fontFamily' in style)) {
      s.fontFamily = fontFor(style.fontWeight, style.fontSize as number | undefined);
      delete s.fontWeight;
    }
    out[name] = s;
  }
  return StyleSheet.create(out as S);
}
