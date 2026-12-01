import { Dimensions, Platform, StyleSheet } from 'react-native';

export const colors = {
  bg: '#070C1A',
  bgSoft: '#0F1730',
  card: '#131D3A',
  cardHi: '#1A2749',
  border: 'rgba(255,255,255,0.07)',
  primary: '#F5B82E',
  text: '#FFFFFF',
  textDim: '#8A97BD',
  good: '#22A355',
  bad: '#D0314F',
  // Couleurs d'accent (désaturées pour une ambiance sombre et sobre)
  accents: ['#2BA89C', '#D9507F', '#3F9FD1', '#E08A2E'],
  // Podium : or, argent, bronze
  medals: ['#F5B82E', '#B8C0CC', '#C27A3A'],
};

/**
 * Variantes de couleur des boutons et cartes « 3D » :
 * un dégradé (haut → bas) et une teinte plus sombre pour le bord épais qui donne le relief.
 * Ambiance sombre : seul l'or (action principale) reste vif.
 */
export type Variant = 'gold' | 'teal' | 'pink' | 'sky' | 'orange' | 'navy' | 'green' | 'red';
export const variants: Record<Variant, { grad: [string, string]; edge: string; text: string }> = {
  gold: { grad: ['#F7C548', '#D99613'], edge: '#8F6100', text: '#1B1300' },
  teal: { grad: ['#1F8C82', '#156B63'], edge: '#0A403B', text: '#FFFFFF' },
  pink: { grad: ['#B23A63', '#8A284B'], edge: '#52132C', text: '#FFFFFF' },
  sky: { grad: ['#2A73A3', '#1D567D'], edge: '#0E314B', text: '#FFFFFF' },
  orange: { grad: ['#B8621A', '#8F4A10'], edge: '#522905', text: '#FFFFFF' },
  navy: { grad: ['#1D2A4D', '#141D38'], edge: '#080D1F', text: '#FFFFFF' },
  green: { grad: ['#22A355', '#167A3E'], edge: '#0A4522', text: '#FFFFFF' },
  red: { grad: ['#C42A48', '#951C35'], edge: '#580D1D', text: '#FFFFFF' },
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

/**
 * Ordinateur (navigateur en paysage) : le jeu utilise toute la largeur avec une mise en page
 * paysage (colonnes, grilles) ; les tailles suivent la hauteur de la fenêtre.
 */
export const IS_DESKTOP_WEB = Platform.OS === 'web' && win.width > win.height * 0.8;
export const LANDSCAPE = IS_DESKTOP_WEB;
export const APP_SIZE = { width: win.width, height: win.height };
/** Largeur maximale du contenu en paysage : large (accueil, thèmes, parties) ou étroite (listes, formulaires). */
export const WIDE_MAX = 1180;
export const NARROW_MAX = 760;

const shortSide = Math.min(APP_SIZE.width, APP_SIZE.height);
const longSide = Math.max(APP_SIZE.width, APP_SIZE.height);

/**
 * Facteur d'échelle global : on prend le côté le plus contraignant (largeur ou hauteur)
 * pour que tout tienne à l'écran, entre 0,8 (petits téléphones) et 1,3 (grands écrans).
 */
export const SCALE = LANDSCAPE
  ? Math.min(1.5, Math.max(0.9, win.height / 720)) // ordinateur : tout suit la hauteur de la fenêtre
  : Math.min(1.3, Math.max(0.8, Math.min(shortSide / BASE_W, longSide / BASE_H)));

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
