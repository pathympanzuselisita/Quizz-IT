/**
 * Fonctions sociales : photo de profil, bio, amis, invitations en partie privée,
 * présence en ligne, chat de partie, blocage et signalement.
 * Toutes les règles de sécurité correspondantes sont dans database.rules.json.
 */
import {
  get,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { services } from './firebase';
import { BIO_MAX, CHAT_MAX, cleanText, containsBanned } from './moderation';

const db = () => services().db;
const r = (path: string) => ref(db(), path);
const me = () => {
  const u = services().auth.currentUser;
  if (!u) throw new Error('Pas de session.');
  return u.uid;
};

/* ---------------- Photo de profil ---------------- */

const avatarCache = new Map<string, string | null>();
const avatarListeners = new Map<string, Set<(v: string | null) => void>>();

/** Photo d'un joueur (data URI JPEG ~10 Ko), mise en cache. null = pas de photo. */
export async function getAvatar(uid: string): Promise<string | null> {
  if (avatarCache.has(uid)) return avatarCache.get(uid)!;
  const v = ((await get(r(`avatars/${uid}`)).catch(() => null))?.val() as string | null) ?? null;
  avatarCache.set(uid, v);
  return v;
}

export function onAvatarChange(uid: string, cb: (v: string | null) => void) {
  if (!avatarListeners.has(uid)) avatarListeners.set(uid, new Set());
  avatarListeners.get(uid)!.add(cb);
  return () => avatarListeners.get(uid)?.delete(cb);
}

export async function setMyAvatar(dataUri: string | null) {
  const uid = me();
  if (dataUri) await set(r(`avatars/${uid}`), dataUri);
  else await remove(r(`avatars/${uid}`));
  avatarCache.set(uid, dataUri);
  avatarListeners.get(uid)?.forEach((cb) => cb(dataUri));
}

/* ---------------- Bio ---------------- */

export async function setMyBio(bio: string) {
  const text = bio.trim().slice(0, BIO_MAX);
  if (containsBanned(text)) throw new Error('Ta bio contient un mot interdit.');
  await set(r(`users/${me()}/bio`), text);
}

/* ---------------- Présence en ligne ---------------- */

let presenceStarted = false;
/** Marque le joueur « en ligne » tant que l'app est connectée. */
export function startPresence() {
  if (presenceStarted) return;
  presenceStarted = true;
  onValue(r('.info/connected'), (snap) => {
    if (snap.val() !== true || !services().auth.currentUser) return;
    const statusRef = r(`status/${me()}`);
    onDisconnect(statusRef)
      .set({ online: false, at: serverTimestamp() })
      .then(() => set(statusRef, { online: true, at: serverTimestamp() }))
      .catch(() => {});
  });
}

/* ---------------- Recherche d'un joueur ---------------- */

export async function findUidByName(name: string): Promise<string | null> {
  return ((await get(r(`usernames/${name.trim().toLowerCase()}`))).val() as string | null) ?? null;
}

export type PublicProfile = { uid: string; name: string; bio?: string; rp: number; wins: number; losses: number; online?: boolean };

export async function getPublicProfile(uid: string): Promise<PublicProfile | null> {
  const [u, st] = await Promise.all([get(r(`users/${uid}`)), get(r(`status/${uid}`)).catch(() => null)]);
  const v = u.val();
  if (!v) return null;
  return { uid, name: v.name, bio: v.bio, rp: v.rp ?? 0, wins: v.wins ?? 0, losses: v.losses ?? 0, online: st?.val()?.online === true };
}

/* ---------------- Amis ---------------- */

export type FriendRequest = { from: string; name: string; at: number };

/** Envoie une demande d'ami (par pseudo). */
export async function sendFriendRequest(myName: string, targetName: string) {
  const uid = me();
  const target = await findUidByName(targetName);
  if (!target) throw new Error('Aucun joueur avec ce pseudo.');
  if (target === uid) throw new Error('Tu ne peux pas t’ajouter toi-même 🙂');
  if ((await get(r(`friends/${uid}/${target}`))).exists()) throw new Error('Vous êtes déjà amis.');
  // Il m'avait déjà envoyé une demande : on accepte directement
  if ((await get(r(`friendRequests/${uid}/${target}`))).exists()) return acceptFriend(target);
  try {
    await set(r(`friendRequests/${target}/${uid}`), { name: myName, at: serverTimestamp() });
  } catch {
    throw new Error('Impossible d’envoyer la demande à ce joueur.');
  }
}

export async function acceptFriend(from: string) {
  const uid = me();
  await update(ref(db()), { [`friends/${uid}/${from}`]: true, [`friends/${from}/${uid}`]: true });
  await remove(r(`friendRequests/${uid}/${from}`));
}

export async function declineFriend(from: string) {
  await remove(r(`friendRequests/${me()}/${from}`));
}

export async function removeFriend(friend: string) {
  const uid = me();
  await update(ref(db()), { [`friends/${uid}/${friend}`]: null, [`friends/${friend}/${uid}`]: null });
}

export function subscribeFriendRequests(cb: (list: FriendRequest[]) => void) {
  return onValue(r(`friendRequests/${me()}`), (s) => {
    const v = (s.val() ?? {}) as Record<string, { name: string; at: number }>;
    cb(Object.entries(v).map(([from, x]) => ({ from, name: x.name, at: x.at })).sort((a, b) => b.at - a.at));
  });
}

export type Friend = { uid: string; name: string; online: boolean; rp: number };

/** Liste d'amis avec leur pseudo, leur rang et s'ils sont en ligne (mise à jour en direct). */
export function subscribeFriends(cb: (list: Friend[]) => void) {
  const statusUnsubs = new Map<string, () => void>();
  const data = new Map<string, Friend>();
  const emit = () => cb([...data.values()].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)));
  const unsub = onValue(r(`friends/${me()}`), async (s) => {
    const ids = Object.keys(s.val() ?? {});
    for (const [id, u] of statusUnsubs) if (!ids.includes(id)) { u(); statusUnsubs.delete(id); data.delete(id); }
    for (const id of ids) {
      if (statusUnsubs.has(id)) continue;
      const u = (await get(r(`users/${id}`)).catch(() => null))?.val();
      if (!u) continue; // compte supprimé
      data.set(id, { uid: id, name: u.name, rp: u.rp ?? 0, online: false });
      statusUnsubs.set(id, onValue(r(`status/${id}`), (st) => {
        const f = data.get(id);
        if (f) { f.online = st.val()?.online === true; emit(); }
      }));
    }
    emit();
  });
  return () => {
    unsub();
    statusUnsubs.forEach((u) => u());
  };
}

/* ---------------- Invitations en partie privée ---------------- */

export type Invite = { from: string; name: string; code: string; at: number };
export const INVITE_TTL_MS = 10 * 60 * 1000;

export async function inviteFriend(friend: string, myName: string, code: string) {
  await set(r(`invites/${friend}/${me()}`), { name: myName, code, at: serverTimestamp() });
}

export function subscribeInvites(cb: (list: Invite[]) => void) {
  return onValue(r(`invites/${me()}`), (s) => {
    const v = (s.val() ?? {}) as Record<string, { name: string; code: string; at: number }>;
    cb(
      Object.entries(v)
        .map(([from, x]) => ({ from, ...x }))
        .filter((i) => Date.now() - i.at < INVITE_TTL_MS)
        .sort((a, b) => b.at - a.at),
    );
  });
}

export async function dismissInvite(from: string) {
  await remove(r(`invites/${me()}/${from}`));
}

/* ---------------- Blocage et signalement ---------------- */

export function subscribeBlocks(cb: (blocked: Set<string>) => void) {
  return onValue(r(`blocks/${me()}`), (s) => cb(new Set(Object.keys(s.val() ?? {}))));
}

/** Bloque un joueur : ses messages sont masqués, il ne peut plus t'inviter ni te demander en ami. */
export async function blockUser(uid: string) {
  const mine = me();
  await update(ref(db()), {
    [`blocks/${mine}/${uid}`]: true,
    [`friends/${mine}/${uid}`]: null,
    [`friends/${uid}/${mine}`]: null,
    [`friendRequests/${mine}/${uid}`]: null,
    [`invites/${mine}/${uid}`]: null,
  });
}

export async function unblockUser(uid: string) {
  await remove(r(`blocks/${me()}/${uid}`));
}

export const REPORT_REASONS = ['Insultes ou harcèlement', 'Contenu choquant', 'Photo inappropriée', 'Triche', 'Spam', 'Autre'];

/** Signalement transmis à l'équipe de modération (lisible seulement depuis la console Firebase). */
export async function reportUser(target: string, reason: string, context?: string) {
  await push(r('reports'), { from: me(), target, reason, context: (context ?? '').slice(0, 300), at: serverTimestamp() });
}

/* ---------------- Chat de partie ---------------- */

export type ChatMessage = { id: string; uid: string; name: string; text: string; at: number };

let lastSent = 0;
export async function sendChat(code: string, name: string, text: string) {
  const clean = cleanText(text.trim()).slice(0, CHAT_MAX);
  if (!clean) return;
  if (Date.now() - lastSent < 1000) throw new Error('Doucement 🙂');
  lastSent = Date.now();
  await push(r(`rooms/${code}/chat`), { uid: me(), name, text: clean, at: serverTimestamp() });
}

export function subscribeChat(code: string, cb: (msgs: ChatMessage[]) => void) {
  return onValue(r(`rooms/${code}/chat`), (s) => {
    const v = (s.val() ?? {}) as Record<string, Omit<ChatMessage, 'id'>>;
    cb(Object.entries(v).map(([id, m]) => ({ id, ...m })).sort((a, b) => a.at - b.at).slice(-60));
  });
}
