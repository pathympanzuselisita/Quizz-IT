// Test des règles de sécurité sociales (photo, bio, amis, invitations, chat, blocage, signalement).
// Nécessite l'émulateur Firebase : npx firebase-tools emulators:start --only database,auth --project demo-quizzit
// puis : npm run test:regles
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator, ref, set, update, get, push, serverTimestamp } from 'firebase/database';
import { execSync } from 'child_process';
const admin = (path, body) => execSync(`curl -s --noproxy '*' -X PUT -H "Authorization: Bearer owner" -d '${JSON.stringify(body)}' 'localhost:9000/${path}.json?ns=demo-quizzit'`);
const mk = async (n) => { const app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-quizzit', databaseURL: 'http://localhost:9000?ns=demo-quizzit' }, n);
  const a = getAuth(app); connectAuthEmulator(a, 'http://localhost:9099', { disableWarnings: true }); const db = getDatabase(app); connectDatabaseEmulator(db, 'localhost', 9000);
  const u = (await signInAnonymously(a)).user.uid; admin('usernames/' + n + 'x', u); admin('users/' + u, { name: n + 'x', rp: 0, bestRp: 0, wins: 0, losses: 0, games: 0, lastMatchAt: 0 }); return { db, u }; };
const A = await mk('a'), B = await mk('b'), C = await mk('c');
let ok = 0, ko = 0;
const t = async (label, fn, expectOk) => { let res; try { await fn(); res = true; } catch { res = false; } const good = res === expectOk; good ? ok++ : ko++; console.log(good ? 'OK  ' : 'FAIL', label, '→', res ? 'autorisé' : 'refusé'); };
const jpg = 'data:image/jpeg;base64,' + 'A'.repeat(2000);
await t('A met sa photo', () => set(ref(A.db, 'avatars/' + A.u), jpg), true);
await t('B change la photo de A', () => set(ref(B.db, 'avatars/' + A.u), jpg), false);
await t('A met un fichier qui n’est pas une image JPEG', () => set(ref(A.db, 'avatars/' + A.u), 'data:text/html;base64,AAAA'), false);
await t('A met une photo trop lourde', () => set(ref(A.db, 'avatars/' + A.u), 'data:image/jpeg;base64,' + 'A'.repeat(70000)), false);
await t('A écrit une bio de 80 caractères', () => set(ref(A.db, 'users/' + A.u + '/bio'), 'x'.repeat(80)), true);
await t('A écrit une bio de 81 caractères', () => set(ref(A.db, 'users/' + A.u + '/bio'), 'x'.repeat(81)), false);
await t('B modifie la bio de A', () => set(ref(B.db, 'users/' + A.u + '/bio'), 'hack'), false);
await t('A se met en ligne', () => set(ref(A.db, 'status/' + A.u), { online: true, at: serverTimestamp() }), true);
await t('A change le statut de B', () => set(ref(A.db, 'status/' + B.u), { online: false, at: serverTimestamp() }), false);
await t('A demande B en ami', () => set(ref(A.db, `friendRequests/${B.u}/${A.u}`), { name: 'ax', at: serverTimestamp() }), true);
await t('C envoie une demande en se faisant passer pour A', () => set(ref(C.db, `friendRequests/${B.u}/${A.u}`), { name: 'ax', at: serverTimestamp() }), false);
await t('B lit ses demandes', () => get(ref(B.db, `friendRequests/${B.u}`)), true);
await t('A lit les demandes de B', () => get(ref(A.db, `friendRequests/${B.u}`)), false);
await t('C s’ajoute en ami de A sans demande', () => set(ref(C.db, `friends/${C.u}/${A.u}`), true), false);
await t('C s’ajoute dans la liste d’amis de A', () => set(ref(C.db, `friends/${A.u}/${C.u}`), true), false);
await t('B accepte la demande de A', () => update(ref(B.db), { [`friends/${B.u}/${A.u}`]: true, [`friends/${A.u}/${B.u}`]: true }), true);
await t('A lit la liste d’amis de B', () => get(ref(A.db, `friends/${B.u}`)), false);
await t('A invite son ami B en partie privée', () => set(ref(A.db, `invites/${B.u}/${A.u}`), { name: 'ax', code: '123456', at: serverTimestamp() }), true);
await t('A invite C qui n’est pas son ami', () => set(ref(A.db, `invites/${C.u}/${A.u}`), { name: 'ax', code: '123456', at: serverTimestamp() }), false);
await t('A envoie une invitation avec un faux code', () => set(ref(A.db, `invites/${B.u}/${A.u}`), { name: 'ax', code: 'abc', at: serverTimestamp() }), false);
await t('B refuse l’invitation (supprime)', () => set(ref(B.db, `invites/${B.u}/${A.u}`), null), true);
// Partie avec chat
admin('rooms/654321', { hostId: A.u, status: 'lobby', current: 0, createdAt: Date.now(), players: { [A.u]: { name: 'ax', score: 0, gain: 0, joinedAt: 1 }, [B.u]: { name: 'bx', score: 0, gain: 0, joinedAt: 2 } } });
let msgKey;
await t('B (dans la partie) écrit dans le chat', async () => { msgKey = push(ref(B.db, 'rooms/654321/chat')).key; await set(ref(B.db, 'rooms/654321/chat/' + msgKey), { uid: B.u, name: 'bx', text: 'Salut !', at: serverTimestamp() }); }, true);
await t('C (hors partie) écrit dans le chat', () => push(ref(C.db, 'rooms/654321/chat'), { uid: C.u, name: 'cx', text: 'spam', at: serverTimestamp() }), false);
await t('B écrit en se faisant passer pour A', () => push(ref(B.db, 'rooms/654321/chat'), { uid: A.u, name: 'ax', text: 'faux', at: serverTimestamp() }), false);
await t('L’hôte écrit un message au nom de B', () => push(ref(A.db, 'rooms/654321/chat'), { uid: B.u, name: 'bx', text: 'faux', at: serverTimestamp() }), false);
await t('B modifie son message déjà envoyé', () => set(ref(B.db, 'rooms/654321/chat/' + msgKey + '/text'), 'modifié'), false);
await t('B écrit un message de 121 caractères', () => push(ref(B.db, 'rooms/654321/chat'), { uid: B.u, name: 'bx', text: 'x'.repeat(121), at: serverTimestamp() }), false);
// Blocage et signalement
await t('B bloque A', () => update(ref(B.db), { [`blocks/${B.u}/${A.u}`]: true, [`friends/${B.u}/${A.u}`]: null, [`friends/${A.u}/${B.u}`]: null }), true);
await t('A (bloqué) redemande B en ami', () => set(ref(A.db, `friendRequests/${B.u}/${A.u}`), { name: 'ax', at: serverTimestamp() }), false);
await t('A (bloqué) invite B', () => set(ref(A.db, `invites/${B.u}/${A.u}`), { name: 'ax', code: '123456', at: serverTimestamp() }), false);
await t('A lit la liste de blocage de B', () => get(ref(A.db, `blocks/${B.u}`)), false);
await t('B signale A', () => push(ref(B.db, 'reports'), { from: B.u, target: A.u, reason: 'Insultes ou harcèlement', context: 'msg', at: serverTimestamp() }), true);
await t('B signale au nom de C', () => push(ref(B.db, 'reports'), { from: C.u, target: A.u, reason: 'Spam', at: serverTimestamp() }), false);
await t('A lit les signalements', () => get(ref(A.db, 'reports')), false);
console.log(`\n${ok} OK, ${ko} échec(s)`); process.exit(0);
