import React, { useEffect, useRef, useState } from 'react';
import { play } from '../audio/sound';
import { ActivityIndicator, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getCategory } from '../data/questions';
import { QUESTION_TIME_MS, useCountdown } from '../game';
import { colors, scaledStyles, sz } from '../theme';
import { AnswerButton, AnswerGrid, AnswerState, BigButton, PopText, TimerBar, QuestionCard } from '../components/ui';
import { Confetti, FadeIn } from '../components/anim';
import { Avatar } from '../components/Avatar';
import { ChatPanel } from '../components/ChatPanel';
import { PlayerSheet } from '../components/PlayerSheet';
import { useSocial } from '../online/SocialContext';
import { inviteFriend } from '../online/social';
import { CategoryScreen } from './MenuScreens';
import { isConfigured } from '../online/firebaseConfig';
import {
  answersKey,
  createRoom,
  joinRoom,
  leaveRoom,
  nextQuestion,
  rankPlayers,
  revealQuestion,
  Room,
  signIn,
  startGame,
  submitAnswer,
  subscribeRoom,
} from '../online/room';

const REVEAL_DISPLAY_MS = 5000;
const GRACE_MS = 1200; // marge pour la latence réseau
const MEDALS = ['🥇', '🥈', '🥉'];

type Props = {
  playerName: string;
  onExit: () => void;
  onGameEnd?: (score: number, rank: number, players: number) => void;
  /** Code reçu par une invitation d'ami : on rejoint directement. */
  joinCode?: string;
  /** Ouvre directement le choix du thème pour créer une partie privée. */
  startCreating?: boolean;
};

export default function OnlineScreen({ playerName, onExit, onGameEnd, joinCode, startCreating }: Props) {
  const [uid, setUid] = useState<string | null>(null);
  const [step, setStep] = useState<'menu' | 'pick' | 'room'>(startCreating ? 'pick' : 'menu');
  const [code, setCode] = useState(joinCode ?? '');
  const [room, setRoom] = useState<Room | null | undefined>(undefined); // undefined = chargement
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured) return;
    signIn().then(setUid).catch((e) => setError(`Connexion impossible : ${e.message}`));
  }, []);

  // Invitation acceptée : on rejoint la partie dès que la connexion est prête
  const autoJoined = useRef(false);
  useEffect(() => {
    if (!uid || !joinCode || autoJoined.current) return;
    autoJoined.current = true;
    run(async () => {
      await joinRoom(joinCode, uid, playerName);
      setStep('room');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, joinCode]);

  // Écoute du salon en temps réel
  useEffect(() => {
    if (step !== 'room' || !code) return;
    return subscribeRoom(code, setRoom);
  }, [step, code]);

  // Quitte proprement le salon quand l'écran se ferme (bouton Quitter ou retour Android)
  const session = useRef({ uid, code, step, isHost: false });
  session.current = { uid, code, step, isHost: !!room && room.hostId === uid };
  useEffect(
    () => () => {
      const s = session.current;
      if (s.uid && s.code && s.step === 'room') leaveRoom(s.code, s.uid, s.isHost);
    },
    [],
  );
  const exit = onExit;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e: any) {
      setError(e?.message ?? 'Erreur réseau');
    } finally {
      setBusy(false);
    }
  };

  if (!isConfigured) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.h1}>En ligne</Text>
        <Text style={styles.dim}>
          Le mode en ligne n'est pas encore configuré : renseigne ton projet Firebase dans src/online/firebaseConfig.ts (voir README).
        </Text>
        <BigButton label="Retour" onPress={onExit} style={{ alignSelf: 'stretch', marginTop: 20 }} />
      </View>
    );
  }

  if (step === 'pick') {
    return (
      <CategoryScreen
        title="Choisis le thème"
        onBack={() => (startCreating ? onExit() : setStep('menu'))}
        onPick={(cat) =>
          run(async () => {
            const c = await createRoom(uid!, playerName, cat);
            setCode(c);
            setStep('room');
          })
        }
      />
    );
  }

  if (step === 'menu') {
    return (
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.back} onPress={onExit}>‹ Retour</Text>
        <Text style={styles.h1}>En ligne</Text>
        <Text style={styles.dim}>Joue avec tes amis, chacun sur son téléphone, où qu'ils soient.</Text>

        <Text style={styles.label}>Rejoindre une partie</Text>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
          placeholder="Code à 6 chiffres"
          placeholderTextColor={colors.textDim}
          keyboardType="number-pad"
          style={styles.codeInput}
          maxLength={6}
        />
        <BigButton
          label="Rejoindre"
          disabled={!uid || busy || code.length !== 6}
          onPress={() =>
            run(async () => {
              await joinRoom(code, uid!, playerName);
              setStep('room');
            })
          }
        />

        <Text style={[styles.label, { marginTop: 28 }]}>Ou</Text>
        <BigButton
          label="Créer une partie"
          color={colors.accents[0]}
          textColor={colors.bg}
          disabled={!uid || busy}
          onPress={() => setStep('pick')}
        />
        {busy || !uid ? <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    );
  }

  // step === 'room'
  if (!room || room.status === 'closed') {
    return (
      <View style={[styles.container, styles.centered]}>
        {room === null ? (
          <>
            <Text style={styles.h1}>Partie terminée</Text>
            <Text style={styles.dim}>L'hôte a quitté la partie.</Text>
            <BigButton label="Retour" onPress={exit} style={{ alignSelf: 'stretch', marginTop: 20 }} />
          </>
        ) : room?.status === 'closed' ? (
          <>
            <Text style={styles.h1}>Partie fermée</Text>
            <Text style={styles.dim}>L'hôte s'est déconnecté.</Text>
            <BigButton label="Retour" onPress={exit} style={{ alignSelf: 'stretch', marginTop: 20 }} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} size="large" />
        )}
      </View>
    );
  }

  const isHost = room.hostId === uid;
  if (room.status === 'lobby') return <Lobby room={room} uid={uid!} isHost={isHost} onExit={exit} />;
  if (room.status === 'podium') {
    return (
      <View style={{ flex: 1 }}>
        <Podium room={room} uid={uid!} onExit={exit} onGameEnd={onGameEnd} />
        <ChatPanel code={room.code} mode="floating" />
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <OnlineQuestion room={room} uid={uid!} isHost={isHost} onExit={exit} />
      <ChatPanel code={room.code} mode="floating" />
    </View>
  );
}

/* ---------------- Salle d'attente ---------------- */

function Lobby({ room, uid, isHost, onExit }: { room: Room; uid: string; isHost: boolean; onExit: () => void }) {
  const players = rankPlayers(room).sort((a, b) => a.joinedAt - b.joinedAt);
  const cat = getCategory(room.categoryId);
  const social = useSocial();
  const [sheet, setSheet] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const inRoom = new Set(players.map((p) => p.uid));
  const invitable = social.friends.filter((f) => !inRoom.has(f.uid));

  return (
    <ScrollView contentContainerStyle={[styles.container, { flexGrow: 1 }]} keyboardShouldPersistTaps="handled">
      <Text style={styles.back} onPress={onExit}>‹ Quitter</Text>
      <Text style={styles.dim}>Code de la partie</Text>
      <Text style={styles.bigCode} onPress={() => Share.share({ message: `Rejoins ma partie Quizz It ! Code : ${room.code}` })}>
        {room.code}
      </Text>
      <Text style={[styles.dim, { textAlign: 'center' }]}>{cat.emoji} {cat.name} · touche le code pour le partager</Text>

      <Text style={styles.label}>{players.length} joueur{players.length > 1 ? 's' : ''}</Text>
      <View style={styles.chips}>
        {players.map((p, i) => (
          <FadeIn key={p.uid} from="scale" delay={i * 40}>
            <Pressable style={[styles.chip, { backgroundColor: colors.accents[i % 4] }]} onPress={() => setSheet(p.uid)}>
              <Avatar uid={p.uid} name={p.name} size={26} />
              <Text style={styles.chipText}>{p.name}{p.uid === room.hostId ? ' 👑' : ''}{p.uid === uid ? ' (toi)' : ''}</Text>
            </Pressable>
          </FadeIn>
        ))}
      </View>

      {social.enabled ? (
        <View style={{ marginTop: 10 }}>
          <Text style={styles.inviteToggle} onPress={() => setInviting((v) => !v)}>
            {inviting ? '▾' : '▸'} 👥 Inviter des amis{invitable.length ? ` (${invitable.filter((f) => f.online).length} en ligne)` : ''}
          </Text>
          {inviting ? (
            invitable.length === 0 ? (
              <Text style={styles.dim}>Ajoute des amis depuis l’écran « Amis » pour les inviter ici.</Text>
            ) : (
              invitable.map((f) => (
                <View key={f.uid} style={styles.inviteRow}>
                  <Avatar uid={f.uid} name={f.name} size={34} online={f.online} />
                  <Text style={styles.inviteName} numberOfLines={1}>{f.name}</Text>
                  {invited.has(f.uid) ? (
                    <Text style={[styles.dim, { color: colors.good }]}>Invité ✓</Text>
                  ) : (
                    <Pressable
                      style={styles.inviteBtn}
                      onPress={() =>
                        inviteFriend(f.uid, social.myName, room.code)
                          .then(() => setInvited((s) => new Set(s).add(f.uid)))
                          .catch(() => {})
                      }
                    >
                      <Text style={styles.inviteBtnText}>Inviter</Text>
                    </Pressable>
                  )}
                </View>
              ))
            )
          ) : null}
        </View>
      ) : null}

      <Text style={styles.label}>💬 Chat</Text>
      <ChatPanel code={room.code} />

      <View style={{ flex: 1, minHeight: 12 }} />
      {isHost ? (
        <BigButton label={players.length < 2 ? 'En attente de joueurs…' : 'Lancer la partie !'} disabled={players.length < 2} onPress={() => startGame(room.code)} />
      ) : (
        <Text style={styles.waiting}>En attente du lancement par l'hôte…</Text>
      )}
      <PlayerSheet
        uid={sheet}
        myUid={uid}
        myName={social.myName}
        isFriend={!!sheet && social.friends.some((f) => f.uid === sheet)}
        blocked={!!sheet && social.blocked.has(sheet)}
        onClose={() => setSheet(null)}
      />
    </ScrollView>
  );
}

/* ---------------- Question + correction ---------------- */

export function OnlineQuestion({ room, uid, isHost, onExit }: { room: Room; uid: string; isHost: boolean; onExit: () => void }) {
  const q = room.questions[room.current];
  const isLast = room.current === room.questions.length - 1;
  const answers = room.answers?.[answersKey(room.current)] ?? {};
  const myAnswer = answers[uid];
  const players = rankPlayers(room);
  const nbAnswered = Object.keys(answers).filter((k) => room.players?.[k]).length;
  const allAnswered = players.length > 0 && nbAnswered >= players.length;
  const [localChoice, setLocalChoice] = useState<number | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const acting = useRef(false);

  useEffect(() => {
    setLocalChoice(null);
    setTimeUp(false);
    acting.current = false;
  }, [room.current]);

  const { progress, elapsed } = useCountdown(room.status === 'question', room.current, () => setTimeUp(true));

  // L'hôte révèle la réponse quand tout le monde a répondu ou après le temps imparti
  useEffect(() => {
    if (!isHost || room.status !== 'question') return;
    if (allAnswered) {
      if (!acting.current) {
        acting.current = true;
        revealQuestion(room).catch(() => (acting.current = false));
      }
      return;
    }
    if (!timeUp) return;
    const id = setTimeout(() => {
      if (!acting.current) {
        acting.current = true;
        revealQuestion(room).catch(() => (acting.current = false));
      }
    }, GRACE_MS);
    return () => clearTimeout(id);
  }, [isHost, room, allAnswered, timeUp]);

  // L'hôte passe à la suite après l'affichage du classement
  useEffect(() => {
    if (!isHost || room.status !== 'reveal') return;
    const id = setTimeout(() => nextQuestion(room), REVEAL_DISPLAY_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, room.status, room.current]);

  // Son de la correction (une fois par question)
  const myChoiceForSound = myAnswer?.choice ?? localChoice;
  useEffect(() => {
    if (room.status === 'reveal') play(myChoiceForSound === q?.correct ? 'correct' : myChoiceForSound == null ? 'timeout' : 'wrong');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.status, room.current]);

  if (!q) return null;
  const chosen = myAnswer?.choice ?? localChoice;
  const reveal = room.status === 'reveal';

  const choose = (i: number) => {
    if (reveal || chosen !== null || timeUp) return;
    Haptics.selectionAsync().catch(() => {});
    setLocalChoice(i);
    submitAnswer(room.code, room.current, uid, { choice: i, time: Math.min(elapsed(), QUESTION_TIME_MS) }).catch(() => {});
  };

  const stateFor = (i: number): AnswerState => {
    if (reveal) return i === q.correct ? 'correct' : i === chosen ? 'wrong' : 'dim';
    if (chosen === null) return timeUp ? 'dim' : 'idle';
    return i === chosen ? 'selected' : 'dim';
  };
  const votes = (i: number) => Object.values(answers).filter((a) => a.choice === i).length;
  const me = room.players?.[uid];
  const myRank = players.findIndex((p) => p.uid === uid) + 1;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.dim}>Question {room.current + 1}/{room.questions.length}</Text>
        {isLast ? <Text style={styles.double}>POINTS x2</Text> : null}
        <Text style={styles.dim}>{nbAnswered}/{players.length} ont répondu</Text>
      </View>
      <TimerBar progress={reveal ? 0 : progress} />
      <FadeIn key={String(room.current)} from="scale">
        <QuestionCard text={q.q} tag={isLast ? 'DERNIÈRE QUESTION · POINTS x2' : getCategory(room.categoryId).name.toUpperCase()} tagIcon={isLast ? 'star' : 'pricetag'} />
      </FadeIn>
      <AnswerGrid>
      {q.answers.map((a, i) => (
        <AnswerButton key={i} appearKey={room.current} index={i} label={a} state={stateFor(i)} onPress={() => choose(i)} badge={reveal ? `${votes(i)} 👤` : undefined} />
      ))}
      </AnswerGrid>

      {reveal ? (
        <View style={styles.board}>
          <View style={styles.row}>
            <Text style={styles.boardTitle}>{chosen === q.correct ? 'Bonne réponse !' : chosen === null ? 'Trop tard…' : 'Raté !'}</Text>
            {me && me.gain > 0 ? <PopText text={`+${me.gain}`} color={colors.good} /> : null}
          </View>
          {players.slice(0, 5).map((p, k) => (
            <View key={p.uid} style={styles.boardLine}>
              <Text style={[styles.boardText, p.uid === uid && { color: colors.primary }]}>{k + 1}. {p.name}</Text>
              <Text style={styles.boardText}>{p.score}</Text>
            </View>
          ))}
          {myRank > 5 && me ? (
            <View style={styles.boardLine}>
              <Text style={[styles.boardText, { color: colors.primary }]}>{myRank}. {me.name}</Text>
              <Text style={styles.boardText}>{me.score}</Text>
            </View>
          ) : null}
        </View>
      ) : chosen !== null ? (
        <Text style={styles.waiting}>Réponse envoyée, en attente des autres…</Text>
      ) : null}

      <Text style={styles.quit} onPress={onExit}>Quitter</Text>
    </View>
  );
}

/* ---------------- Podium ---------------- */

function Podium({ room, uid, onExit, onGameEnd }: { room: Room; uid: string; onExit: () => void; onGameEnd?: Props['onGameEnd'] }) {
  const ranking = rankPlayers(room);
  const myRank = ranking.findIndex((p) => p.uid === uid) + 1;
  const reported = useRef(false);
  useEffect(() => play('victory'), []);
  useEffect(() => {
    if (reported.current || !myRank) return;
    reported.current = true;
    onGameEnd?.(ranking[myRank - 1].score, myRank, ranking.length);
  }, [myRank, ranking, onGameEnd]);

  return (
    <View style={styles.container}>
      <Confetti count={50} />
      <FadeIn from="scale"><Text style={styles.title}>🏆 Podium</Text></FadeIn>
      <View style={styles.podium}>
        {[1, 0, 2].map((pos) =>
          ranking[pos] ? (
            <FadeIn key={pos} from="bottom" distance={60} delay={[700, 350, 0][pos] + 200} style={styles.podiumCol}>
              <Text style={styles.medal}>{MEDALS[pos]}</Text>
              <Text style={styles.podiumName} numberOfLines={1}>{ranking[pos].name}</Text>
              <View style={[styles.podiumBar, { height: sz([150, 110, 80][pos]), backgroundColor: colors.medals[pos] }]}>
                <Text style={styles.podiumScore}>{ranking[pos].score}</Text>
              </View>
            </FadeIn>
          ) : null,
        )}
      </View>
      <Text style={styles.myRank}>Tu termines {myRank === 1 ? '1er' : `${myRank}e`} sur {ranking.length}</Text>
      <ScrollView style={{ flex: 1 }}>
        {ranking.slice(3).map((r, k) => (
          <Text key={r.uid} style={[styles.rankLine, r.uid === uid && { color: colors.primary }]}>{k + 4}. {r.name} — {r.score} pts</Text>
        ))}
      </ScrollView>
      <BigButton label="Retour à l'accueil" onPress={onExit} />
    </View>
  );
}

const styles = scaledStyles({
  container: { flex: 1, padding: 16, paddingBottom: 24 },
  centered: { justifyContent: 'center' },
  back: { color: colors.textDim, fontSize: 16, paddingVertical: 8 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900', marginBottom: 8 },
  title: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center', marginVertical: 16 },
  dim: { color: colors.textDim, fontSize: 14 },
  label: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 20, marginBottom: 8 },
  error: { color: colors.bad, marginTop: 12, textAlign: 'center', fontWeight: '700' },
  codeInput: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 14,
    paddingVertical: 14,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 8,
  },
  bigCode: { color: colors.primary, fontSize: 56, fontWeight: '900', textAlign: 'center', letterSpacing: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { borderRadius: 20, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, margin: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  inviteToggle: { color: colors.primary, fontWeight: '800', fontSize: 15, paddingVertical: 6 },
  inviteRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 12, padding: 8, marginVertical: 3 },
  inviteName: { color: colors.text, fontWeight: '800', fontSize: 15, flex: 1, marginLeft: 10 },
  inviteBtn: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
  inviteBtnText: { color: colors.bg, fontWeight: '900' },
  chipText: { color: colors.bg, fontWeight: '800' },
  waiting: { color: colors.textDim, textAlign: 'center', marginVertical: 16, fontSize: 15 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  double: { color: colors.primary, fontWeight: '900' },
  questionBox: { backgroundColor: colors.card, borderRadius: 18, padding: 20, minHeight: 120, justifyContent: 'center', marginBottom: 12 },
  question: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center', lineHeight: 27 },
  board: { backgroundColor: colors.bgSoft, borderRadius: 16, padding: 12, marginTop: 10 },
  boardTitle: { color: colors.text, fontSize: 18, fontWeight: '900', marginBottom: 4 },
  boardLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  boardText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  quit: { color: colors.textDim, textAlign: 'center', marginTop: 'auto', paddingVertical: 10 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', marginVertical: 20 },
  podiumCol: { alignItems: 'center', width: 100, marginHorizontal: 4 },
  medal: { fontSize: 36 },
  podiumName: { color: colors.text, fontWeight: '800', fontSize: 16, marginVertical: 4 },
  podiumBar: { width: '100%', borderTopLeftRadius: 10, borderTopRightRadius: 10, alignItems: 'center', paddingTop: 8 },
  podiumScore: { color: colors.bg, fontWeight: '900', fontSize: 20 },
  myRank: { color: colors.primary, textAlign: 'center', fontSize: 18, fontWeight: '900', marginBottom: 10 },
  rankLine: { color: colors.text, fontSize: 16, paddingVertical: 4, textAlign: 'center' },
});
