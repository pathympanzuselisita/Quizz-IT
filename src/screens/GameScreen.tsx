import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { drawQuestions, getCategory } from '../data/questions';
import { computePoints, makeBot, QUESTION_TIME_MS, REVEAL_MS, useCountdown } from '../game';
import { colors, scaledStyles, sz } from '../theme';
import { AnswerButton, AnswerState, PopText, TimerBar } from '../components/ui';
import { CountUp, FadeIn } from '../components/anim';

type Props = {
  categoryId: string;
  playerName: string;
  withBot: boolean;
  count?: number;
  botConfig?: { name?: string; accuracy: number; minThinkMs: number; maxThinkMs: number };
  onFinish: (r: { me: number; bot: number; botName: string; correct: number; total: number }) => void;
  onQuit: () => void;
};

export default function GameScreen({ categoryId, playerName, withBot, count, botConfig, onFinish, onQuit }: Props) {
  const total = count ?? (withBot ? 7 : 10);
  const questions = useMemo(() => drawQuestions(categoryId, total), [categoryId, total]);
  const category = getCategory(categoryId);
  // Figé au premier rendu : l'adversaire ne change pas en cours de partie
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bot = useMemo(() => ({ ...makeBot(), ...(botConfig ?? {}) }), []);

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'question' | 'reveal'>('question');
  const [myAnswer, setMyAnswer] = useState<number | null>(null);
  const [myTime, setMyTime] = useState(QUESTION_TIME_MS);
  const [botAnswer, setBotAnswer] = useState<number | null>(null);
  const [botTime, setBotTime] = useState(QUESTION_TIME_MS);
  const [scores, setScores] = useState({ me: 0, bot: 0, correct: 0 });
  const [lastGain, setLastGain] = useState<{ me: number; bot: number } | null>(null);
  const finished = useRef(false);

  const q = questions[index];
  const isLast = index === questions.length - 1;

  const reveal = useCallback(() => setPhase((p) => (p === 'question' ? 'reveal' : p)), []);
  const { progress, elapsed } = useCountdown(phase === 'question', index, reveal);

  // Le bot "réfléchit" puis répond
  useEffect(() => {
    if (!withBot || !q) return;
    setBotAnswer(null);
    const good = Math.random() < bot.accuracy;
    const wrongs = [0, 1, 2, 3].filter((i) => i !== q.correct);
    const choice = good ? q.correct : wrongs[Math.floor(Math.random() * 3)];
    const t = bot.minThinkMs + Math.random() * (bot.maxThinkMs - bot.minThinkMs);
    const id = setTimeout(() => {
      setBotAnswer(choice);
      setBotTime(t);
    }, t);
    return () => clearTimeout(id);
  }, [index, withBot, q, bot]);

  // Révélation dès que tout le monde a répondu
  useEffect(() => {
    if (phase === 'question' && myAnswer !== null && (!withBot || botAnswer !== null)) reveal();
  }, [myAnswer, botAnswer, phase, withBot, reveal]);

  // Calcul des points puis question suivante
  useEffect(() => {
    if (phase !== 'reveal' || !q) return;
    const meOk = myAnswer === q.correct;
    const botOk = botAnswer === q.correct;
    const gMe = computePoints(meOk, myTime, isLast);
    const gBot = withBot ? computePoints(botOk, botTime, isLast) : 0;
    setLastGain({ me: gMe, bot: gBot });
    const next = { me: scores.me + gMe, bot: scores.bot + gBot, correct: scores.correct + (meOk ? 1 : 0) };
    setScores(next);
    Haptics.notificationAsync(meOk ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});

    const id = setTimeout(() => {
      if (isLast) {
        if (!finished.current) {
          finished.current = true;
          onFinish({ me: next.me, bot: next.bot, botName: bot.name, correct: next.correct, total: questions.length });
        }
      } else {
        setIndex((i) => i + 1);
        setMyAnswer(null);
        setMyTime(QUESTION_TIME_MS);
        setBotAnswer(null);
        setBotTime(QUESTION_TIME_MS);
        setLastGain(null);
        setPhase('question');
      }
    }, REVEAL_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (!q) return null;

  const choose = (i: number) => {
    if (phase !== 'question' || myAnswer !== null) return;
    Haptics.selectionAsync().catch(() => {});
    setMyAnswer(i);
    setMyTime(elapsed());
  };

  const stateFor = (i: number): AnswerState => {
    if (phase === 'reveal') {
      if (i === q.correct) return 'correct';
      if (i === myAnswer) return 'wrong';
      return 'dim';
    }
    if (myAnswer === null) return 'idle';
    return i === myAnswer ? 'selected' : 'dim';
  };

  const badgeFor = (i: number) => {
    if (phase !== 'reveal' || !withBot) return undefined;
    const tags = [];
    if (i === myAnswer) tags.push('Toi');
    if (i === botAnswer) tags.push(bot.name);
    return tags.join(' · ') || undefined;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.player}>
          <Text style={styles.name} numberOfLines={1}>{playerName}</Text>
          <CountUp style={styles.score} value={scores.me} duration={500} />
          {lastGain && lastGain.me > 0 ? <PopText text={`+${lastGain.me}`} color={colors.good} /> : null}
        </View>
        <View style={styles.center}>
          <Text style={styles.round}>{index + 1}/{questions.length}</Text>
          <Text style={styles.cat}>{category.emoji} {category.name}</Text>
          {isLast ? <Text style={styles.double}>POINTS x2</Text> : null}
        </View>
        {withBot ? (
          <View style={[styles.player, { alignItems: 'flex-end' }]}>
            <Text style={styles.name} numberOfLines={1}>{bot.name}</Text>
            <CountUp style={styles.score} value={scores.bot} duration={500} />
            {lastGain && lastGain.bot > 0 ? <PopText text={`+${lastGain.bot}`} color={colors.good} /> : null}
            {phase === 'question' && botAnswer !== null ? <Text style={styles.answered}>a répondu ✓</Text> : null}
          </View>
        ) : (
          <View style={[styles.player, { alignItems: 'flex-end' }]}>
            <Text style={styles.name}>Bonnes rép.</Text>
            <CountUp style={styles.score} value={scores.correct} duration={300} />
          </View>
        )}
      </View>

      <TimerBar progress={phase === 'question' ? progress : 0} />

      <FadeIn key={String(index)} from="scale">
        <View style={styles.questionBox}>
          <Text style={styles.question}>{q.q}</Text>
        </View>
      </FadeIn>

      <View>
        {q.answers.map((a, i) => (
          <AnswerButton key={i} appearKey={index} index={i} label={a} state={stateFor(i)} onPress={() => choose(i)} badge={badgeFor(i)} />
        ))}
      </View>

      <Text style={styles.quit} onPress={onQuit}>Abandonner</Text>
    </View>
  );
}

const styles = scaledStyles({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 90 },
  player: { flex: 1 },
  center: { alignItems: 'center', flex: 1 },
  name: { color: colors.textDim, fontSize: 14, fontWeight: '700' },
  score: { color: colors.text, fontSize: 34, fontWeight: '900' },
  answered: { color: colors.good, fontSize: 12, fontWeight: '700' },
  round: { color: colors.text, fontSize: 18, fontWeight: '800' },
  cat: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  double: { color: colors.primary, fontSize: 13, fontWeight: '900', marginTop: 4 },
  questionBox: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 22,
    minHeight: 150,
    justifyContent: 'center',
    marginBottom: 14,
  },
  question: { color: colors.text, fontSize: 21, fontWeight: '800', textAlign: 'center', lineHeight: 28 },
  quit: { color: colors.textDim, textAlign: 'center', marginTop: 'auto', paddingVertical: 12 },
});
