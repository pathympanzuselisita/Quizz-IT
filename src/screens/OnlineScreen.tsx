import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getCategory } from '../data/questions';
import { QUESTION_TIME_MS, useCountdown } from '../game';
import { colors, scaledStyles, sz } from '../theme';
import { AnswerButton, AnswerState, BigButton, PopText, TimerBar } from '../components/ui';
import { Confetti, FadeIn } from '../components/anim';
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

type Props = { playerName: string; onExit: () => void; onGameEnd?: (score: number, rank: number, players: number) => void };

export default function OnlineScreen({ playerName, onExit, onGameEnd }: Props) {
  const [uid, setUid] = useState<string | null>(null);
  const [step, setStep] = useState<'menu' | 'pick' | 'room'>('menu');
  const [code, setCode] = useState('');
  const [room, setRoom] = useState<Room | null | undefined>(undefined); // undefined = chargement
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured) return;
    signIn().then(setUid).catch((e) => setError(`Connexion impossible : ${e.message}`));
  }, []);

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
        onBack={() => setStep('menu')}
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
        <Text style={styles.h1}>🌐 En ligne</Text>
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
  if (room.status === 'podium') return <Podium room={room} uid={uid!} onExit={exit} onGameEnd={onGameEnd} />;
  return <OnlineQuestion room={room} uid={uid!} isHost={isHost} onExit={exit} />;
}

/* ---------------- Salle d'attente ---------------- */

function Lobby({ room, uid, isHost, onExit }: { room: Room; uid: string; isHost: boolean; onExit: () => void }) {
  const players = rankPlayers(room).sort((a, b) => a.joinedAt - b.joinedAt);
  const cat = getCategory(room.categoryId);
  return (
    <View style={styles.container}>
      <Text style={styles.back} onPress={onExit}>‹ Quitter</Text>
      <Text style={styles.dim}>Code de la partie</Text>
      <Text style={styles.bigCode} onPress={() => Share.share({ message: `Rejoins ma partie Quizz It ! Code : ${room.code}` })}>
        {room.code}
      </Text>
      <Text style={[styles.dim, { textAlign: 'center' }]}>{cat.emoji} {cat.name} · touche le code pour le partager</Text>

      <Text style={styles.label}>{players.length} joueur{players.length > 1 ? 's' : ''}</Text>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.chips}>
        {players.map((p, i) => (
          <View key={p.uid} style={[styles.chip, { backgroundColor: colors.accents[i % 4] }]}>
            <Text style={styles.chipText}>{p.name}{p.uid === room.hostId ? ' 👑' : ''}{p.uid === uid ? ' (toi)' : ''}</Text>
          </View>
        ))}
      </ScrollView>

      {isHost ? (
        <BigButton label={players.length < 2 ? 'En attente de joueurs…' : 'Lancer la partie !'} disabled={players.length < 2} onPress={() => startGame(room.code)} />
      ) : (
        <Text style={styles.waiting}>En attente du lancement par l'hôte…</Text>
      )}
    </View>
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
        <View style={styles.questionBox}>
          <Text style={styles.question}>{q.q}</Text>
        </View>
      </FadeIn>
      {q.answers.map((a, i) => (
        <AnswerButton key={i} appearKey={room.current} index={i} label={a} state={stateFor(i)} onPress={() => choose(i)} badge={reveal ? `${votes(i)} 👤` : undefined} />
      ))}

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
  chip: { borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14, margin: 4 },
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
