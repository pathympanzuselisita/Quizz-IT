import {
  deleteUser,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  get,
  limitToFirst,
  limitToLast,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  startAfter,
  update,
} from 'firebase/database';
import { rpDelta } from '../ranked';
import { services } from './firebase';
import { containsBanned } from './moderation';

/** Profil public d'un joueur, stocké sur le serveur. */
export type CloudUser = {
  name: string;
  rp: number;
  bestRp: number;
  wins: number;
  losses: number;
  games: number;
  lastMatchAt: number;
  /** Bio courte (80 caractères max), facultative */
  bio?: string;
};

export type LeaderboardRow = CloudUser & { uid: string; position: number };

const userRef = (uid: string) => ref(services().db, `users/${uid}`);
const nameRef = (name: string) => ref(services().db, `usernames/${name.toLowerCase()}`);

export const NAME_RULE = /^[a-zA-Z0-9_\-àâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]{3,16}$/;
export const NAME_HELP = '3 à 16 caractères : lettres, chiffres, - ou _ (sans espace).';

/* ---------------- Session ---------------- */

export function onAccountChange(cb: (user: User | null) => void) {
  return onAuthStateChanged(services().auth, cb);
}

/** Crée un compte invité (anonyme) s'il n'y a pas encore de session. */
export async function ensureSignedIn(): Promise<User> {
  const { auth } = services();
  if (auth.currentUser) return auth.currentUser;
  return (await signInAnonymously(auth)).user;
}

export function subscribeUser(uid: string, cb: (u: CloudUser | null) => void) {
  return onValue(userRef(uid), (s) => cb(s.val()));
}

/* ---------------- Pseudo ---------------- */

async function claimName(uid: string, name: string) {
  if (!NAME_RULE.test(name)) throw new Error(`Pseudo invalide. ${NAME_HELP}`);
  if (containsBanned(name)) throw new Error('Ce pseudo n’est pas autorisé.');
  const res = await runTransaction(nameRef(name), (cur) => (cur === null || cur === uid ? uid : undefined));
  if (!res.committed) throw new Error('Ce pseudo est déjà pris.');
}

/** Premier lancement : choisit le pseudo et crée le profil serveur. */
export async function createProfile(name: string) {
  const user = await ensureSignedIn();
  await claimName(user.uid, name);
  const profile: CloudUser = { name, rp: 0, bestRp: 0, wins: 0, losses: 0, games: 0, lastMatchAt: 0 };
  await set(userRef(user.uid), profile);
}

export async function renameProfile(uid: string, oldName: string, newName: string) {
  if (oldName === newName) return;
  await claimName(uid, newName);
  await update(userRef(uid), { name: newName });
  if (oldName.toLowerCase() !== newName.toLowerCase()) await remove(nameRef(oldName)).catch(() => {});
}

/* ---------------- Email / mot de passe ---------------- */

function authError(e: any): Error {
  const code: string = e?.code ?? '';
  const map: Record<string, string> = {
    'auth/email-already-in-use': 'Cet email est déjà utilisé par un autre compte.',
    'auth/credential-already-in-use': 'Cet email est déjà utilisé par un autre compte.',
    'auth/invalid-email': 'Adresse email invalide.',
    'auth/weak-password': 'Mot de passe trop faible (6 caractères minimum).',
    'auth/invalid-credential': 'Email ou mot de passe incorrect.',
    'auth/wrong-password': 'Email ou mot de passe incorrect.',
    'auth/user-not-found': 'Aucun compte avec cet email.',
    'auth/too-many-requests': 'Trop de tentatives, réessaie plus tard.',
    'auth/network-request-failed': 'Pas de connexion internet.',
    'auth/requires-recent-login': 'Par sécurité, déconnecte-toi puis reconnecte-toi avant de supprimer ton compte.',
  };
  return new Error(map[code] ?? e?.message ?? 'Erreur inconnue');
}

/** Sécurise le compte invité : on garde la progression et on ajoute un email + mot de passe. */
export async function linkEmail(email: string, password: string) {
  const { auth } = services();
  if (!auth.currentUser) throw new Error('Pas de session.');
  try {
    await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email.trim(), password));
  } catch (e) {
    throw authError(e);
  }
}

/** Connexion à un compte existant (ex. sur un nouveau téléphone). */
export async function loginEmail(email: string, password: string) {
  const { auth } = services();
  const previous = auth.currentUser;
  // Compte invité jamais utilisé en classé : on le nettoie pour libérer son pseudo
  if (previous?.isAnonymous) {
    const snap = await get(userRef(previous.uid)).catch(() => null);
    const u = snap?.val() as CloudUser | null;
    if (u && u.games === 0) {
      await remove(nameRef(u.name)).catch(() => {});
      await remove(userRef(previous.uid)).catch(() => {});
    }
  }
  try {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  } catch (e) {
    throw authError(e);
  }
}

export async function resetPassword(email: string) {
  try {
    await sendPasswordResetEmail(services().auth, email.trim());
  } catch (e) {
    throw authError(e);
  }
}

/** Supprime définitivement le compte : profil, pseudo et identifiants. */
export async function deleteAccount(name: string) {
  const { auth } = services();
  const user = auth.currentUser;
  if (!user) throw new Error('Pas de session.');
  // Données sociales : photo, amis, demandes, invitations, blocages, présence
  const db = services().db;
  for (const path of ['avatars', 'friends', 'friendRequests', 'invites', 'blocks', 'status']) {
    await remove(ref(db, `${path}/${user.uid}`)).catch(() => {});
  }
  await remove(userRef(user.uid));
  await remove(nameRef(name)).catch(() => {});
  try {
    await deleteUser(user);
  } catch (e) {
    throw authError(e);
  }
}

export async function logout() {
  await signOut(services().auth);
}

/* ---------------- Classé ---------------- */

/**
 * Enregistre le résultat d'un match classé sur le serveur.
 * Les règles de la base vérifient que la variation de PC est plausible.
 */
export async function recordRankedResult(
  uid: string,
  r: { outcome: 'win' | 'loss' | 'draw'; me: number; opp: number; perfect: boolean },
) {
  const cur = (await get(userRef(uid))).val() as CloudUser | null;
  if (!cur) throw new Error('Profil introuvable.');
  const delta =
    r.outcome === 'draw'
      ? rpDelta(cur.rp, 0, 0, false)
      : r.outcome === 'win'
        ? rpDelta(cur.rp, Math.max(r.me, r.opp + 1), r.opp, r.perfect)
        : rpDelta(cur.rp, 0, 1, false);
  const rp = Math.max(0, cur.rp + delta);
  await update(userRef(uid), {
    rp,
    bestRp: Math.max(cur.bestRp, rp),
    wins: cur.wins + (r.outcome === 'win' ? 1 : 0),
    losses: cur.losses + (r.outcome === 'loss' ? 1 : 0),
    games: cur.games + 1,
    lastMatchAt: serverTimestamp(),
  });
  return { before: cur.rp, after: rp };
}

/* ---------------- Classement mondial ---------------- */

export const LEADERBOARD_SIZE = 100;

export async function fetchLeaderboard(): Promise<LeaderboardRow[]> {
  const snap = await get(query(ref(services().db, 'users'), orderByChild('rp'), limitToLast(LEADERBOARD_SIZE)));
  const rows: (CloudUser & { uid: string })[] = [];
  snap.forEach((c) => {
    const v = c.val() as CloudUser;
    if (v.games > 0) rows.push({ uid: c.key!, ...v });
  });
  rows.sort((a, b) => b.rp - a.rp || b.wins - a.wins);
  // Ex aequo : même position
  return rows.map((r, i) => ({ ...r, position: i > 0 && rows[i - 1].rp === r.rp ? -1 : i + 1 })).map((r, i, all) => {
    if (r.position !== -1) return r;
    let j = i;
    while (all[j].position === -1) j--;
    return { ...r, position: all[j].position };
  });
}

/** Position mondiale d'un joueur (plafonnée à 1000+ pour rester léger). */
export async function fetchMyPosition(rp: number): Promise<{ position: number; capped: boolean }> {
  const LIMIT = 1000;
  const snap = await get(query(ref(services().db, 'users'), orderByChild('rp'), startAfter(rp), limitToFirst(LIMIT)));
  const above = snap.size;
  return { position: above + 1, capped: above >= LIMIT };
}
