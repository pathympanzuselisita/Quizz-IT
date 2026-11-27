/**
 * Filtre de contenu pour le pseudo, la bio et le chat (exigé par Apple et Google
 * dès que des joueurs peuvent publier du texte). Les mots interdits sont masqués par des ★,
 * les liens sont retirés pour éviter le spam et l'hameçonnage.
 * La liste se complète facilement ; elle ne remplace pas les boutons Signaler et Bloquer.
 */

const BANNED = [
  // français
  'connard', 'connasse', 'conasse', 'salope', 'salaud', 'pute', 'putain', 'encule', 'enculé', 'enculer', 'batard', 'bâtard',
  'nique', 'niquer', 'ntm', 'fdp', 'tg', 'pd', 'pédé', 'pede', 'tapette', 'gouine', 'negro', 'nègre', 'negre', 'bougnoule',
  'youpin', 'bicot', 'chintok', 'trisomique', 'mongol', 'abruti', 'débile', 'merde', 'bite', 'couille', 'chatte',
  'suicide-toi', 'crève', 'creve',
  // anglais
  'fuck', 'fucking', 'shit', 'bitch', 'cunt', 'dick', 'nigger', 'nigga', 'faggot', 'retard', 'whore', 'slut', 'kys',
];

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    // écritures détournées courantes : 3→e, 1→i, 0→o, @→a, $→s
    .replace(/3/g, 'e')
    .replace(/[1!]/g, 'i')
    .replace(/0/g, 'o')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');

const BANNED_NORMALIZED = Array.from(new Set(BANNED.map(strip)));
const URL_RE = /\b(https?:\/\/|www\.)\S+|\b\S+\.(com|fr|net|org|io|gg|be|ly|me|xyz|ru)\b\S*/gi;

/** Vrai si le texte contient un mot interdit. */
export function containsBanned(text: string): boolean {
  const words = strip(text).split(/[^a-z0-9-]+/).filter(Boolean);
  const joined = strip(text).replace(/[^a-z]/g, '');
  return words.some((w) => BANNED_NORMALIZED.includes(w)) || BANNED_NORMALIZED.some((b) => b.length >= 5 && joined.includes(b.replace(/-/g, '')));
}

/** Masque les mots interdits et retire les liens. */
export function cleanText(text: string): string {
  const noLinks = text.replace(URL_RE, '[lien retiré]');
  return noLinks.replace(/[\p{L}\p{N}$@!-]+/gu, (word) => (BANNED_NORMALIZED.includes(strip(word)) ? '★'.repeat(Math.min(word.length, 6)) : word));
}

export const BIO_MAX = 80;
export const CHAT_MAX = 120;
