import { signInAnonymously } from 'firebase/auth';
import {
  get,
  limitToFirst,
  query,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { drawQuestions } from '../data/questions';
import { computePoints } from '../game';
import { Question } from '../types';
import { services, waitForAuth } from './firebase';

export const ONLINE_QUESTIONS = 10;

export type RoomStatus = 'lobby' | 'question' | 'reveal' | 'podium' | 'closed';
export type RoomPlayer = { name: string; score: number; gain: number; joinedAt: number; rp?: number };
export type RoomAnswer = { choice: number; time: number };
export type Room = {
  code: string;
  hostId: string;
  categoryId: string;
  ranked?: boolean;
  status: RoomStatus;
  current: number;
  questions: Question[];
  createdAt: number;
  players?: Record<string, RoomPlayer>;
  answers?: Record<string, Record<string, RoomAnswer>>; // clé "q0", "q1"… → uid → réponse
};

/** Connexion anonyme, renvoie l'identifiant du joueur. */
export async function signIn(): Promise<string> {
  const { auth } = services();
  const restored = await waitForAuth();
  if (restored) return restored.uid;
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

const roomRef = (code: string, path = '') => ref(services().db, `rooms/${code}${path ? '/' + path : ''}`);
export const answersKey = (i: number) => `q${i}`;

function randomCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** L'hôte crée un salon et reçoit un code à 6 chiffres. */
/* ------------ Nettoyage des parties abandonnées ------------ */

// Quand l'hôte se déconnecte sans quitter proprement, Firebase ferme le salon et l'inscrit dans
// "abandoned". Il n'y a pas de serveur : ce sont les joueurs qui suppriment ces salons fermés,
// à l'ouverture de l'app et à chaque création de partie. La liste ne contient jamais de partie en cours.
const abandonedRef = (code = '') => ref(services().db, `abandoned${code ? '/' + code : ''}`);
let lastCleanup = 0;

export async function cleanupAbandonedRooms(max = 25): Promise<number> {
  if (Date.now() - lastCleanup < 60_000) return 0; // au plus une fois par minute
  lastCleanup = Date.now();
  try {
    const snap = await get(query(abandonedRef(), limitToFirst(max)));
    const codes: string[] = [];
    snap.forEach((c) => {
      codes.push(c.key!);
    });
    let removed = 0;
    for (const code of codes) {
      const status = (await get(roomRef(code, 'status'))).val();
      if (status !== null && status !== 'closed') continue; // code réutilisé par une partie en cours
      const updates: Record<string, null> = { [`abandoned/${code}`]: null };
      if (status === 'closed') updates[`rooms/${code}`] = null;
      await update(ref(services().db), updates);
      removed++;
    }
    return removed;
  } catch {
    return 0;
  }
}

export async function createRoom(
  uid: string,
  name: string,
  categoryId: string,
  opts: { count?: number; ranked?: boolean; rp?: number } = {},
): Promise<string> {
  cleanupAbandonedRooms(); // en arrière-plan
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const room: Omit<Room, 'createdAt'> & { createdAt: object } = {
      code,
      hostId: uid,
      categoryId,
      ranked: !!opts.ranked,
      status: 'lobby',
      current: 0,
      questions: drawQuestions(categoryId, opts.count ?? ONLINE_QUESTIONS),
      createdAt: serverTimestamp(),
      players: { [uid]: { name, score: 0, gain: 0, joinedAt: Date.now(), rp: opts.rp ?? 0 } },
    };
    const res = await runTransaction(roomRef(code), (cur) => (cur === null ? room : undefined));
    if (res.committed) {
      // Si l'hôte perd la connexion, le salon est fermé pour tout le monde et marqué à nettoyer.
      onDisconnect(roomRef(code, 'status')).set('closed');
      onDisconnect(abandonedRef(code)).set(serverTimestamp());
      remove(abandonedRef(code)).catch(() => {}); // ancienne entrée d'un salon qui avait ce code
      return code;
    }
  }
  throw new Error('Impossible de créer un salon, réessaie.');
}

/** Un joueur rejoint un salon avec son code. */
export async function joinRoom(code: string, uid: string, name: string, rp = 0): Promise<void> {
  const snap = await get(roomRef(code));
  const room = snap.val() as Room | null;
  if (!room || room.status === 'closed') throw new Error('Aucune partie avec ce code.');
  if (room.status !== 'lobby') throw new Error('La partie a déjà commencé.');
  if (Object.keys(room.players ?? {}).length >= 50) throw new Error('Le salon est plein.');
  const taken = Object.values(room.players ?? {}).some((p) => p.name.toLowerCase() === name.toLowerCase());
  const finalName = taken ? `${name} ${Math.floor(Math.random() * 90 + 10)}` : name;
  await set(roomRef(code, `players/${uid}`), { name: finalName, score: 0, gain: 0, joinedAt: Date.now(), rp });
  onDisconnect(roomRef(code, `players/${uid}`)).remove();
}

export function subscribeRoom(code: string, cb: (room: Room | null) => void) {
  return onValue(roomRef(code), (s) => cb(s.val()));
}

export async function leaveRoom(code: string, uid: string, isHost: boolean) {
  try {
    if (isHost) {
      await onDisconnect(roomRef(code, 'status')).cancel();
      await onDisconnect(abandonedRef(code)).cancel();
      await remove(roomRef(code));
    } else {
      await onDisconnect(roomRef(code, `players/${uid}`)).cancel();
      await remove(roomRef(code, `players/${uid}`));
    }
  } catch {
    // déjà parti / hors ligne
  }
}

export function submitAnswer(code: string, index: number, uid: string, answer: RoomAnswer) {
  return set(roomRef(code, `answers/${answersKey(index)}/${uid}`), answer);
}

/* ------------ Actions réservées à l'hôte ------------ */

export function startGame(code: string) {
  return update(roomRef(code), { status: 'question', current: 0 });
}

/** Calcule les points de la question en cours et affiche la correction. */
export async function revealQuestion(room: Room) {
  const q = room.questions[room.current];
  const isLast = room.current === room.questions.length - 1;
  const answers = room.answers?.[answersKey(room.current)] ?? {};
  const updates: Record<string, unknown> = { status: 'reveal' };
  for (const [uid, p] of Object.entries(room.players ?? {})) {
    const a = answers[uid];
    const gain = a ? computePoints(a.choice === q.correct, a.time, isLast) : 0;
    updates[`players/${uid}/gain`] = gain;
    updates[`players/${uid}/score`] = p.score + gain;
  }
  await update(roomRef(room.code), updates);
}

export function nextQuestion(room: Room) {
  const isLast = room.current === room.questions.length - 1;
  return update(roomRef(room.code), isLast ? { status: 'podium' } : { status: 'question', current: room.current + 1 });
}

export function rankPlayers(room: Room) {
  return Object.entries(room.players ?? {})
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
}

/* ------------ Recherche d'adversaire (mode classé) ------------ */

type Slot = { uid: string; code: string; at: number };
const SLOT_TTL_MS = 30_000;
const slotRef = () => ref(services().db, 'matchmaking/slot');

/** Prend la place d'un joueur qui attend, s'il y en a un. */
async function takeSlot(uid: string): Promise<Slot | null> {
  let taken: Slot | null = null;
  await runTransaction(slotRef(), (cur: Slot | null) => {
    taken = null;
    if (cur && cur.uid !== uid && Date.now() - cur.at < SLOT_TTL_MS) {
      taken = cur;
      return null;
    }
    return cur; // inchangé
  });
  return taken;
}

/**
 * Cherche un adversaire : rejoint quelqu'un qui attend, sinon crée un salon et attend.
 * Renvoie le code du salon et si l'on en est l'hôte.
 */
export async function findMatch(uid: string, name: string, rp: number, count: number, categoryId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const waiting = await takeSlot(uid);
    if (!waiting) break;
    try {
      await joinRoom(waiting.code, uid, name, rp);
      return { code: waiting.code, host: false };
    } catch {
      // salon disparu entre-temps : on réessaie
    }
  }
  const code = await createRoom(uid, name, categoryId, { count, ranked: true, rp });
  let other: Slot | null = null;
  await runTransaction(slotRef(), (cur: Slot | null) => {
    other = null;
    if (cur && cur.uid !== uid && Date.now() - cur.at < SLOT_TTL_MS) {
      other = cur; // quelqu'un s'est inscrit pendant ce temps : on le rejoint
      return null;
    }
    return { uid, code, at: Date.now() };
  });
  if (other) {
    const o = other as Slot;
    await leaveRoom(code, uid, true);
    await joinRoom(o.code, uid, name, rp);
    return { code: o.code, host: false };
  }
  onDisconnect(slotRef()).remove();
  return { code, host: true };
}

/** Arrête d'attendre un adversaire (si personne ne nous a pris entre-temps). */
export async function cancelSearch(uid: string) {
  await runTransaction(slotRef(), (cur: Slot | null) => (cur && cur.uid === uid ? null : cur));
  await onDisconnect(slotRef()).cancel();
}

export async function getRoom(code: string) {
  return (await get(roomRef(code))).val() as Room | null;
}
