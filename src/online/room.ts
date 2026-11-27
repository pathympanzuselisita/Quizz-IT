import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, inMemoryPersistence, initializeAuth, signInAnonymously } from 'firebase/auth';
import {
  connectDatabaseEmulator,
  Database,
  get,
  getDatabase,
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
import { emulatorHost, firebaseConfig } from './firebaseConfig';

export const ONLINE_QUESTIONS = 10;

export type RoomStatus = 'lobby' | 'question' | 'reveal' | 'podium' | 'closed';
export type RoomPlayer = { name: string; score: number; gain: number; joinedAt: number };
export type RoomAnswer = { choice: number; time: number };
export type Room = {
  code: string;
  hostId: string;
  categoryId: string;
  status: RoomStatus;
  current: number;
  questions: Question[];
  createdAt: number;
  players?: Record<string, RoomPlayer>;
  answers?: Record<string, Record<string, RoomAnswer>>; // clé "q0", "q1"… → uid → réponse
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Database | null = null;

function services() {
  if (!app) {
    const cfg = emulatorHost
      ? { ...firebaseConfig, apiKey: 'demo-key', projectId: 'demo-quizzit', databaseURL: `http://${emulatorHost}:9000?ns=demo-quizzit` }
      : firebaseConfig;
    app = getApps()[0] ?? initializeApp(cfg);
    // Session anonyme en mémoire : un nouvel identifiant à chaque lancement, aucune inscription demandée.
    auth = initializeAuth(app, { persistence: inMemoryPersistence });
    db = getDatabase(app);
    if (emulatorHost) {
      connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
      connectDatabaseEmulator(db, emulatorHost, 9000);
    }
  }
  return { auth: auth!, db: db! };
}

/** Connexion anonyme, renvoie l'identifiant du joueur. */
export async function signIn(): Promise<string> {
  const { auth } = services();
  if (auth.currentUser) return auth.currentUser.uid;
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

const roomRef = (code: string, path = '') => ref(services().db, `rooms/${code}${path ? '/' + path : ''}`);
export const answersKey = (i: number) => `q${i}`;

function randomCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** L'hôte crée un salon et reçoit un code à 6 chiffres. */
export async function createRoom(uid: string, name: string, categoryId: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const room: Omit<Room, 'createdAt'> & { createdAt: object } = {
      code,
      hostId: uid,
      categoryId,
      status: 'lobby',
      current: 0,
      questions: drawQuestions(categoryId, ONLINE_QUESTIONS),
      createdAt: serverTimestamp(),
      players: { [uid]: { name, score: 0, gain: 0, joinedAt: Date.now() } },
    };
    const res = await runTransaction(roomRef(code), (cur) => (cur === null ? room : undefined));
    if (res.committed) {
      // Si l'hôte perd la connexion, le salon est fermé pour tout le monde.
      onDisconnect(roomRef(code, 'status')).set('closed');
      return code;
    }
  }
  throw new Error('Impossible de créer un salon, réessaie.');
}

/** Un joueur rejoint un salon avec son code. */
export async function joinRoom(code: string, uid: string, name: string): Promise<void> {
  const snap = await get(roomRef(code));
  const room = snap.val() as Room | null;
  if (!room || room.status === 'closed') throw new Error('Aucune partie avec ce code.');
  if (room.status !== 'lobby') throw new Error('La partie a déjà commencé.');
  if (Object.keys(room.players ?? {}).length >= 50) throw new Error('Le salon est plein.');
  const taken = Object.values(room.players ?? {}).some((p) => p.name.toLowerCase() === name.toLowerCase());
  const finalName = taken ? `${name} ${Math.floor(Math.random() * 90 + 10)}` : name;
  await set(roomRef(code, `players/${uid}`), { name: finalName, score: 0, gain: 0, joinedAt: Date.now() });
  onDisconnect(roomRef(code, `players/${uid}`)).remove();
}

export function subscribeRoom(code: string, cb: (room: Room | null) => void) {
  return onValue(roomRef(code), (s) => cb(s.val()));
}

export async function leaveRoom(code: string, uid: string, isHost: boolean) {
  try {
    if (isHost) {
      await onDisconnect(roomRef(code, 'status')).cancel();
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
