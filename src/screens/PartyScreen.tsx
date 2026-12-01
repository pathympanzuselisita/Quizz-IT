import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { play } from '../audio/sound';
import { ScrollView, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { drawQuestions, getCategory } from '../data/questions';
import { computePoints, QUESTION_TIME_MS, useCountdown } from '../game';
import { colors, scaledStyles, sz } from '../theme';
import { AnswerButton, AnswerGrid, AnswerState, BigButton, TimerBar, QuestionCard } from '../components/ui';
import { Confetti, FadeIn } from '../components/anim';

type Props = { players: string[]; categoryId: string; onExit: (finished?: boolean) => void };

const ROUNDS = 5;
const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * Mode soirée "à tour de rôle" : chaque joueur répond à la même question
 * sur le même téléphone, puis on révèle la réponse et le classement.
 */
export default function PartyScreen({ players, categoryId, onExit }: Props) {
  const questions = useMemo(() => drawQuestions(categoryId, ROUNDS), [categoryId]);
  const category = getCategory(categoryId);

  const [round, setRound] = useState(0);
  const [turn, setTurn] = useState(0); // index du joueur qui joue
  const [phase, setPhase] = useState<'handoff' | 'question' | 'reveal' | 'podium'>('handoff');
  const [answers, setAnswers] = useState<{ choice: number | null; time: number }[]>([]);
  const [scores, setScores] = useState<number[]>(() => players.map(() => 0));
  const [gains, setGains] = useState<number[]>([]);

  const q = questions[round];
  const isLast = round === questions.length - 1;

  const submit = useCallback(
    (choice: number | null, time: number) => {
      const next = [...answers, { choice, time }];
      setAnswers(next);
      if (next.length === players.length) {
        const g = next.map((a) => computePoints(a.choice === q.correct, a.time, isLast));
        setGains(g);
        setScores((s) => s.map((v, i) => v + g[i]));
        setPhase('reveal');
        play('correct');
      } else {
        setTurn(next.length);
        setPhase('handoff');
      }
    },
    [answers, players.length, q, isLast],
  );

  const { progress, elapsed } = useCountdown(phase === 'question', `${round}-${turn}-${phase}`, () =>
    submit(null, QUESTION_TIME_MS),
  );

  const nextRound = () => {
    if (isLast) return setPhase('podium');
    setRound((r) => r + 1);
    setTurn(0);
    setAnswers([]);
    setGains([]);
    setPhase('handoff');
  };

  const ranking = players
    .map((name, i) => ({ name, score: scores[i], gain: gains[i] ?? 0, i }))
    .sort((a, b) => b.score - a.score);

  useEffect(() => {
    if (phase === 'podium') play('victory');
  }, [phase]);

  if (phase === 'podium') {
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
        <ScrollView style={{ flex: 1 }}>
          {ranking.slice(3).map((r, k) => (
            <Text key={r.i} style={styles.rankLine}>{k + 4}. {r.name} — {r.score} pts</Text>
          ))}
        </ScrollView>
        <BigButton label="Retour à l'accueil" onPress={() => onExit(true)} />
      </View>
    );
  }

  if (phase === 'handoff') {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.small}>Question {round + 1}/{questions.length} · {category.emoji} {category.name}</Text>
        <Text style={styles.handoff}>📱 Passe le téléphone à</Text>
        <Text style={styles.handoffName}>{players[turn]}</Text>
        <BigButton
          label="Je suis prêt !"
          onPress={() => setPhase('question')}
          style={{ alignSelf: 'stretch', marginTop: 30 }}
        />
        <Text style={styles.quit} onPress={() => onExit(false)}>Quitter la partie</Text>
      </View>
    );
  }

  const stateFor = (i: number): AnswerState => {
    if (phase === 'reveal') return i === q.correct ? 'correct' : 'dim';
    return 'idle';
  };
  const votes = (i: number) => answers.filter((a) => a.choice === i).length;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.small}>Question {round + 1}/{questions.length}</Text>
        {phase === 'question' ? <Text style={styles.turnName}>{players[turn]}</Text> : null}
        {isLast ? <Text style={styles.double}>x2</Text> : null}
      </View>
      {phase === 'question' ? <TimerBar progress={progress} /> : <View style={{ height: sz(34) }} />}

      <FadeIn key={String(`${round}-${turn}`)} from="scale">
        <QuestionCard text={q.q} tag={isLast ? 'DERNIÈRE QUESTION · POINTS x2' : category.name.toUpperCase()} tagIcon={isLast ? 'star' : 'pricetag'} />
      </FadeIn>

      <AnswerGrid>
      {q.answers.map((a, i) => (
        <AnswerButton
          key={i}
          appearKey={`${round}-${turn}`}
          index={i}
          label={a}
          state={stateFor(i)}
          badge={phase === 'reveal' ? `${votes(i)} 👤` : undefined}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            submit(i, elapsed());
          }}
        />
      ))}
      </AnswerGrid>

      {phase === 'reveal' ? (
        <View style={styles.board}>
          {ranking.map((r, k) => (
            <View key={r.i} style={styles.boardLine}>
              <Text style={styles.boardText}>{k + 1}. {r.name}</Text>
              <Text style={styles.boardText}>
                {r.score} {r.gain > 0 ? <Text style={{ color: colors.good }}>(+{r.gain})</Text> : null}
              </Text>
            </View>
          ))}
          <BigButton label={isLast ? 'Voir le podium 🏆' : 'Question suivante'} onPress={nextRound} />
        </View>
      ) : null}
    </View>
  );
}

const styles = scaledStyles({
  container: { flex: 1, padding: 16 },
  centered: { justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center', marginVertical: 16 },
  small: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  turnName: { color: colors.primary, fontSize: 18, fontWeight: '900' },
  double: { color: colors.primary, fontWeight: '900' },
  handoff: { color: colors.textDim, fontSize: 20, marginTop: 40 },
  handoffName: { color: colors.text, fontSize: 40, fontWeight: '900', marginTop: 8, textAlign: 'center' },
  questionBox: { backgroundColor: colors.card, borderRadius: 18, padding: 20, minHeight: 120, justifyContent: 'center', marginBottom: 12 },
  question: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center', lineHeight: 27 },
  board: { backgroundColor: colors.bgSoft, borderRadius: 16, padding: 12, marginTop: 10 },
  boardLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  boardText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', marginVertical: 20 },
  podiumCol: { alignItems: 'center', width: 100, marginHorizontal: 4 },
  medal: { fontSize: 36 },
  podiumName: { color: colors.text, fontWeight: '800', fontSize: 16, marginVertical: 4 },
  podiumBar: { width: '100%', borderTopLeftRadius: 10, borderTopRightRadius: 10, alignItems: 'center', paddingTop: 8 },
  podiumScore: { color: colors.bg, fontWeight: '900', fontSize: 20 },
  rankLine: { color: colors.text, fontSize: 16, paddingVertical: 4, textAlign: 'center' },
  quit: { color: colors.textDim, marginTop: 24, padding: 10 },
});
