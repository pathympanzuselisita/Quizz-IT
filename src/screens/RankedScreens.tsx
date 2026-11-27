import React, { useEffect, useRef, useState } from 'react';
import { play } from '../audio/sound';
import { ActivityIndicator, Animated, ScrollView, Text, View } from 'react-native';
import { colors, scaledStyles, sz } from '../theme';
import { Profile } from '../types';
import { BigButton } from '../components/ui';
import { Confetti, CountUp, FadeIn, NATIVE, Pulse } from '../components/anim';
import { RewardButton } from '../ads/RewardButton';
import { makeBot } from '../game';
import { botForTier, RANKED_CATEGORY, RANKED_QUESTIONS, rankFromRp, TIERS } from '../ranked';
import { isConfigured } from '../online/firebaseConfig';
import { cancelSearch, findMatch, getRoom, leaveRoom, rankPlayers, Room, signIn, startGame, subscribeRoom } from '../online/room';
import GameScreen from './GameScreen';
import { OnlineQuestion } from './OnlineScreen';

const SEARCH_TIMEOUT_MS = 12_000;
const VERSUS_MS = 2500;

/* ---------------- Badge de rang ---------------- */

export function RankBadge({ rp, size = 'big' }: { rp: number; size?: 'big' | 'small' }) {
  const r = rankFromRp(rp);
  const big = size === 'big';
  return (
    <View style={{ alignItems: 'center' }}>
      <View
        style={[
          styles.badge,
          big ? styles.badgeBig : styles.badgeSmall,
          { borderColor: r.tier.color, shadowColor: r.tier.color },
        ]}
      >
        <Text style={{ fontSize: sz(big ? 56 : 26) }}>{r.tier.emoji}</Text>
      </View>
      <Text style={[big ? styles.badgeLabelBig : styles.badgeLabelSmall, { color: r.tier.color }]}>{r.label}</Text>
    </View>
  );
}

/* ---------------- Accueil du mode classé ---------------- */

export function RankedHubScreen({
  profile,
  onPlay,
  onBack,
  onLeaderboard,
  blockedReason,
}: {
  profile: Profile;
  onPlay: () => void;
  onBack: () => void;
  onLeaderboard: () => void;
  blockedReason?: string;
}) {
  const r = rankFromRp(profile.rp);
  const total = profile.rankedWins + profile.rankedLosses;
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.back} onPress={onBack}>‹ Retour</Text>
      <Text style={styles.h1}>Classé</Text>
      <View style={styles.card}>
        <RankBadge rp={profile.rp} />
        <Text style={styles.rp}>{profile.rp} PC</Text>
        {r.toNext !== null ? (
          <>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${r.progress * 100}%`, backgroundColor: r.tier.color }]} />
            </View>
            <Text style={styles.dim}>Encore {r.toNext} PC pour monter</Text>
          </>
        ) : (
          <Text style={styles.dim}>Tu es au sommet. Défends ta place !</Text>
        )}
        <View style={styles.statsRow}>
          <Stat label="Victoires" value={profile.rankedWins} />
          <Stat label="Défaites" value={profile.rankedLosses} />
          <Stat label="% victoires" value={total ? `${Math.round((profile.rankedWins / total) * 100)}%` : '-'} />
          <Stat label="Record" value={rankFromRp(profile.bestRp).label} />
        </View>
      </View>

      <BigButton label="⚔️  Trouver un adversaire" onPress={onPlay} disabled={!!blockedReason} />
      {blockedReason ? <Text style={[styles.dim, { textAlign: 'center', color: colors.bad }]}>{blockedReason}</Text> : null}
      <BigButton label="🌍  Classement mondial" onPress={onLeaderboard} color={colors.card} textColor="#fff" />
      <Text style={styles.rules}>
        Duel de {RANKED_QUESTIONS} questions, thèmes mélangés. Victoire : tu gagnes des PC (bonus si tu écrases ton
        adversaire ou fais un sans-faute). Défaite ou abandon : tu en perds. Plus ton rang est élevé, plus les adversaires
        sont forts.
      </Text>

      <Text style={styles.h2}>Les rangs</Text>
      {[...TIERS].reverse().map((t) => {
        const current = t.id === r.tier.id;
        return (
          <View key={t.id} style={[styles.tierRow, current && { borderColor: t.color, borderWidth: 2 }]}>
            <Text style={styles.tierEmoji}>{t.emoji}</Text>
            <Text style={[styles.tierName, { color: t.color }]}>{t.name}</Text>
            <Text style={styles.dim}>{t.min} PC{current ? '  ← toi' : ''}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/* ---------------- Match classé ---------------- */

export type RankedOutcome = {
  me: number;
  opp: number;
  oppName: string;
  outcome: 'win' | 'loss' | 'draw';
  perfect: boolean;
  correct?: number;
  total?: number;
  note?: string;
};

type Phase =
  | { k: 'searching' }
  | { k: 'versus'; oppName: string; oppRp: number; then: 'online' | 'bot' }
  | { k: 'online' }
  | { k: 'bot' };

export function RankedMatchScreen({
  profile,
  onFinish,
  onCancel,
}: {
  profile: Profile;
  onFinish: (r: RankedOutcome) => void;
  onCancel: () => void;
}) {
  const myTier = rankFromRp(profile.rp).tierIndex;
  const [phase, setPhase] = useState<Phase>({ k: 'searching' });
  const [seconds, setSeconds] = useState(0);
  const [uid, setUid] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [room, setRoom] = useState<Room | null | undefined>(undefined);
  const done = useRef(false);
  const alive = useRef(true);
  const sessionRef = useRef({ uid, code, isHost });
  sessionRef.current = { uid, code, isHost };

  // Adversaire simulé (si personne n'est trouvé en ligne), calibré sur ton rang
  const [bot] = useState(() => {
    const oppTier = Math.max(0, Math.min(TIERS.length - 1, myTier + (Math.random() < 0.3 ? (Math.random() < 0.5 ? -1 : 1) : 0)));
    const span = (TIERS[oppTier + 1]?.min ?? TIERS[oppTier].min + 600) - TIERS[oppTier].min;
    return { ...makeBot(), ...botForTier(oppTier), rp: TIERS[oppTier].min + Math.floor(Math.random() * span) };
  });

  const finish = (r: RankedOutcome) => {
    if (done.current) return;
    done.current = true;
    onFinish(r);
  };

  // Nettoyage : on quitte la file d'attente / le salon en partant
  useEffect(
    () => () => {
      alive.current = false;
      const s = sessionRef.current;
      if (s.uid) cancelSearch(s.uid).catch(() => {});
      if (s.uid && s.code) leaveRoom(s.code, s.uid, s.isHost);
    },
    [],
  );

  // Chronomètre de recherche
  useEffect(() => {
    if (phase.k !== 'searching') return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase.k]);

  const goBot = () => {
    if (alive.current) setPhase({ k: 'versus', oppName: bot.name, oppRp: bot.rp, then: 'bot' });
  };

  // Lancement de la recherche
  useEffect(() => {
    if (!isConfigured) {
      const id = setTimeout(goBot, 2500);
      return () => clearTimeout(id);
    }
    (async () => {
      try {
        const id = await signIn();
        if (!alive.current) return;
        setUid(id);
        const m = await findMatch(id, profile.name, profile.rp, RANKED_QUESTIONS, RANKED_CATEGORY);
        if (!alive.current) return;
        setCode(m.code);
        setIsHost(m.host);
      } catch {
        goBot(); // hors ligne : on joue contre un adversaire simulé
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Écoute du salon
  useEffect(() => {
    if (!code) return;
    return subscribeRoom(code, setRoom);
  }, [code]);

  // Personne trouvé à temps → adversaire simulé
  useEffect(() => {
    if (!isHost || !code || !uid || phase.k !== 'searching') return;
    const id = setTimeout(async () => {
      await cancelSearch(uid).catch(() => {});
      const r = await getRoom(code).catch(() => null);
      if (r && Object.keys(r.players ?? {}).length >= 2) return; // quelqu'un est arrivé au dernier moment
      await leaveRoom(code, uid, true);
      setCode(null);
      setRoom(undefined);
      goBot();
    }, SEARCH_TIMEOUT_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, code, uid, phase.k]);

  // Déroulement de la partie en ligne
  const players = room ? rankPlayers(room) : [];
  const opp = players.find((p) => p.uid !== uid);
  const me = players.find((p) => p.uid === uid);

  useEffect(() => {
    if (!room || !uid) return;
    if (phase.k === 'searching' && room.status === 'lobby' && players.length >= 2 && opp) {
      cancelSearch(uid).catch(() => {});
      setPhase({ k: 'versus', oppName: opp.name, oppRp: opp.rp ?? 0, then: 'online' });
    }
  }, [room, uid, phase.k, players.length, opp]);

  useEffect(() => {
    if (phase.k !== 'online') return;
    const myScore = me?.score ?? 0;
    if (room === null || room?.status === 'closed') {
      return finish({ me: myScore, opp: 0, oppName: opp?.name ?? 'Adversaire', outcome: 'win', perfect: false, note: 'Ton adversaire a quitté la partie.' });
    }
    if (!room) return;
    if ((room.status === 'question' || room.status === 'reveal') && players.length < 2) {
      return finish({ me: myScore, opp: 0, oppName: 'Adversaire', outcome: 'win', perfect: false, note: 'Ton adversaire a quitté la partie.' });
    }
    if (room.status === 'podium' && opp) {
      const correct = room.questions.filter((q, i) => room.answers?.[`q${i}`]?.[uid!]?.choice === q.correct).length;
      finish({
        me: myScore,
        opp: opp.score,
        oppName: opp.name,
        outcome: myScore > opp.score ? 'win' : myScore < opp.score ? 'loss' : 'draw',
        perfect: correct === room.questions.length,
        correct,
        total: room.questions.length,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, phase.k]);

  // Écran "VS" puis départ
  useEffect(() => {
    if (phase.k !== 'versus') return;
    const id = setTimeout(() => {
      if (phase.then === 'online' && isHost && code) startGame(code).catch(() => {});
      setPhase({ k: phase.then });
    }, VERSUS_MS);
    return () => clearTimeout(id);
  }, [phase, isHost, code]);

  const forfeit = () =>
    finish({ me: me?.score ?? 0, opp: opp?.score ?? 0, oppName: opp?.name ?? bot.name, outcome: 'loss', perfect: false, note: 'Abandon' });

  if (phase.k === 'searching') {
    return (
      <View style={[styles.container, styles.centered]}>
        <RankBadge rp={profile.rp} />
        <Text style={styles.searching}>Recherche d'un adversaire…</Text>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.dim}>{seconds} s</Text>
        <BigButton label="Annuler" onPress={onCancel} color={colors.card} textColor="#fff" style={{ alignSelf: 'stretch', marginTop: 30 }} />
      </View>
    );
  }

  if (phase.k === 'versus') return <Versus me={profile.name} meRp={profile.rp} opp={phase.oppName} oppRp={phase.oppRp} />;

  if (phase.k === 'bot') {
    return (
      <GameScreen
        categoryId={RANKED_CATEGORY}
        playerName={profile.name}
        withBot
        count={RANKED_QUESTIONS}
        botConfig={bot}
        onQuit={forfeit}
        onFinish={(r) =>
          finish({
            me: r.me,
            opp: r.bot,
            oppName: bot.name,
            outcome: r.me > r.bot ? 'win' : r.me < r.bot ? 'loss' : 'draw',
            perfect: r.correct === r.total,
            correct: r.correct,
            total: r.total,
          })
        }
      />
    );
  }

  // en ligne
  if (!room || !uid || room.status === 'lobby') {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.duelHeader}>
        <Text style={styles.duelName} numberOfLines={1}>{me?.name} · {me?.score ?? 0}</Text>
        <Text style={styles.dim}>VS</Text>
        <Text style={[styles.duelName, { textAlign: 'right' }]} numberOfLines={1}>{opp?.score ?? 0} · {opp?.name}</Text>
      </View>
      <OnlineQuestion room={room} uid={uid} isHost={isHost} onExit={forfeit} />
    </View>
  );
}

function Versus({ me, meRp, opp, oppRp }: { me: string; meRp: number; opp: string; oppRp: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    play('versus');
    Animated.spring(anim, { toValue: 1, useNativeDriver: NATIVE, friction: 6 }).start();
  }, [anim]);
  const slide = (from: number) => ({ transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  return (
    <View style={[styles.container, styles.centered]}>
      <Animated.View style={[styles.vsSide, slide(-300)]}>
        <RankBadge rp={meRp} size="small" />
        <Text style={styles.vsName}>{me}</Text>
      </Animated.View>
      <Text style={styles.vs}>VS</Text>
      <Animated.View style={[styles.vsSide, slide(300)]}>
        <RankBadge rp={oppRp} size="small" />
        <Text style={styles.vsName}>{opp}</Text>
      </Animated.View>
    </View>
  );
}

/* ---------------- Résultat ---------------- */

export function RankedResultScreen({
  outcome,
  me,
  opp,
  oppName,
  before,
  after,
  correct,
  total,
  note,
  xpGained,
  onBonusXp,
  onReplay,
  onHome,
}: {
  outcome: 'win' | 'loss' | 'draw';
  me: number;
  opp: number;
  oppName: string;
  before: number;
  after: number;
  correct?: number;
  total?: number;
  note?: string;
  xpGained?: number;
  onBonusXp?: (xp: number) => void;
  onReplay: () => void;
  onHome: () => void;
}) {
  const delta = after - before;
  const rb = rankFromRp(before);
  const ra = rankFromRp(after);
  const promoted = ra.tierIndex > rb.tierIndex;
  const demoted = ra.tierIndex < rb.tierIndex;
  const divChange = !promoted && !demoted && ra.label !== rb.label;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => play(promoted ? 'promotion' : outcome === 'win' ? 'victory' : outcome === 'loss' ? 'defeat' : 'correct'), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, delay: 250, useNativeDriver: NATIVE, friction: 4 }).start();
  }, [pop]);

  return (
    <View style={{ flex: 1 }}>
    {outcome === 'win' || promoted ? <Confetti count={promoted ? 60 : 36} /> : null}
    <ScrollView contentContainerStyle={[styles.container, { flexGrow: 1, justifyContent: 'center' }]}>
      <FadeIn from="scale">
      <Text style={styles.resultTitle}>{outcome === 'win' ? 'Victoire ! 🎉' : outcome === 'draw' ? 'Égalité' : 'Défaite 😢'}</Text>
      {note ? <Text style={[styles.dim, { textAlign: 'center' }]}>{note}</Text> : null}
      <Text style={styles.score}>{me} — {opp}</Text>
      <Text style={[styles.dim, { textAlign: 'center' }]}>contre {oppName}{correct !== undefined ? ` · ${correct}/${total} bonnes réponses` : ''}</Text>
      </FadeIn>

      <Animated.View style={[styles.card, { marginTop: 20, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
        {promoted ? <Pulse><Text style={[styles.promo, { color: ra.tier.color }]}>⬆️ Promu en {ra.tier.name} !</Text></Pulse> : null}
        {demoted ? <Text style={[styles.promo, { color: colors.bad }]}>⬇️ Rétrogradé en {ra.tier.name}</Text> : null}
        {divChange ? <Text style={[styles.promo, { color: ra.tier.color }]}>{delta > 0 ? '⬆️' : '⬇️'} {ra.label}</Text> : null}
        <RankBadge rp={after} />
        <CountUp
          style={[styles.delta, { color: delta > 0 ? colors.good : delta < 0 ? colors.bad : colors.textDim }]}
          from={0}
          value={delta}
          prefix={delta > 0 ? '+' : ''}
          suffix=" PC"
          duration={1000}
        />
        <CountUp style={styles.dim} from={before} value={after} suffix=" PC" duration={1000} />
      </Animated.View>

      <FadeIn delay={500}>
        {onBonusXp && xpGained ? <RewardButton xp={xpGained} onReward={onBonusXp} /> : null}
        <BigButton label="Rejouer en classé" onPress={onReplay} />
        <BigButton label="Accueil" onPress={onHome} color={colors.card} textColor="#fff" />
      </FadeIn>
    </ScrollView>
    </View>
  );
}

const styles = scaledStyles({
  container: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  back: { color: colors.textDim, fontSize: 16, paddingVertical: 8 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900', marginBottom: 12 },
  h2: { color: colors.text, fontSize: 20, fontWeight: '900', marginTop: 24, marginBottom: 8 },
  dim: { color: colors.textDim, fontSize: 14 },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 16 , shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, elevation: 6 },
  badge: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, borderWidth: 4, shadowOpacity: 0.8, shadowRadius: 14, elevation: 8 },
  badgeBig: { width: 110, height: 110, borderRadius: 55 },
  badgeSmall: { width: 60, height: 60, borderRadius: 30, borderWidth: 3 },
  badgeLabelBig: { fontSize: 24, fontWeight: '900', marginTop: 10 },
  badgeLabelSmall: { fontSize: 14, fontWeight: '900', marginTop: 4 },
  rp: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 4 },
  track: { height: 10, alignSelf: 'stretch', backgroundColor: colors.bgSoft, borderRadius: 5, overflow: 'hidden', marginTop: 12, marginBottom: 6 },
  fill: { height: '100%', borderRadius: 5 },
  statsRow: { flexDirection: 'row', marginTop: 16, alignSelf: 'stretch', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { color: colors.text, fontSize: 16, fontWeight: '900' },
  statLabel: { color: colors.textDim, fontSize: 11 },
  rules: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 8 },
  tierRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgSoft, borderRadius: 14, padding: 12, marginVertical: 4, borderColor: 'transparent' },
  tierEmoji: { fontSize: 24, width: 40 },
  tierName: { fontSize: 17, fontWeight: '900', flex: 1 },
  searching: { color: colors.text, fontSize: 20, fontWeight: '800', marginVertical: 20 },
  vsSide: { alignItems: 'center', marginVertical: 10 },
  vsName: { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 6 },
  vs: { color: colors.primary, fontSize: 44, fontWeight: '900', marginVertical: 10 },
  duelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8 },
  duelName: { color: colors.text, fontWeight: '900', fontSize: 16, flex: 1 },
  resultTitle: { color: colors.text, fontSize: 38, fontWeight: '900', textAlign: 'center' },
  score: { color: colors.primary, fontSize: 34, fontWeight: '900', textAlign: 'center', marginTop: 8 },
  promo: { fontSize: 20, fontWeight: '900', marginBottom: 12 },
  delta: { fontSize: 30, fontWeight: '900', marginTop: 10 },
});
