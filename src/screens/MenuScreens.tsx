import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { categories, getCategory, MIX_ID } from '../data/questions';
import { levelFromXp } from '../storage';
import { rankFromRp } from '../ranked';
import { colors, scaledStyles, sz } from '../theme';
import { Profile } from '../types';
import { BigButton } from '../components/ui';
import { Confetti, CountUp, FadeIn, Pulse, stagger } from '../components/anim';
import { RewardButton } from '../ads/RewardButton';
import { RemoveAdsCard } from '../purchases/RemoveAdsCard';
import { Avatar } from '../components/Avatar';

/* ---------------- Accueil ---------------- */

export function HomeScreen({
  profile,
  onDuel,
  onSolo,
  onParty,
  onOnline,
  onRanked,
  onLeaderboard,
  onFriends,
  friendsBadge = 0,
  myUid,
  onProfile,
}: {
  profile: Profile;
  onDuel: () => void;
  onSolo: () => void;
  onParty: () => void;
  onOnline: () => void;
  onRanked: () => void;
  onLeaderboard: () => void;
  onFriends: () => void;
  friendsBadge?: number;
  myUid?: string;
  onProfile: () => void;
}) {
  const lvl = levelFromXp(profile.xp);
  const rank = rankFromRp(profile.rp);
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <FadeIn from="top" distance={24}>
        <Text style={styles.logo}>Quizz <Text style={{ color: colors.primary }}>It</Text></Text>
        <Text style={styles.tagline}>Défie tes amis, prouve que tu sais tout !</Text>
      </FadeIn>

      <FadeIn delay={stagger(1)}>
      <Pressable style={styles.profileCard} onPress={onProfile}>
        <View style={{ marginRight: 14 }}><Avatar uid={myUid} name={profile.name} size={54} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName}>{profile.name}</Text>
          <Text style={styles.dim}>Niveau {lvl.level} · {profile.wins} victoires</Text>
          <View style={styles.xpTrack}><View style={[styles.xpFill, { width: `${lvl.progress * 100}%` }]} /></View>
        </View>
        <Text style={styles.dim}>›</Text>
      </Pressable>
      </FadeIn>

      <FadeIn delay={stagger(2)}>
      <Pressable style={[styles.rankedCard, { borderColor: rank.tier.color }]} onPress={onRanked}>
        <Text style={styles.rankedEmoji}>{rank.tier.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.rankedTitle}>Mode classé</Text>
          <Text style={[styles.dim, { color: rank.tier.color, fontWeight: '800' }]}>{rank.label} · {profile.rp} PC</Text>
        </View>
        <Pulse><Text style={styles.rankedGo}>JOUER ›</Text></Pulse>
      </Pressable>
      </FadeIn>
      <FadeIn delay={stagger(3)}>
        <View style={styles.duo}>
          <BigButton label="🌍  Classement" onPress={onLeaderboard} color={colors.card} textColor="#fff" style={{ flex: 1 }} />
          <View style={{ flex: 1 }}>
            <BigButton label="👥  Amis" onPress={onFriends} color={colors.card} textColor="#fff" />
            {friendsBadge > 0 ? (
              <View style={styles.badge}><Text style={styles.badgeText}>{friendsBadge}</Text></View>
            ) : null}
          </View>
        </View>
      </FadeIn>
      <FadeIn delay={stagger(4)}><BigButton label="🌐  Jouer en ligne" onPress={onOnline} color={colors.accents[1]} textColor={colors.bg} /></FadeIn>
      <FadeIn delay={stagger(5)}><BigButton label="⚔️  Duel 1 contre 1" onPress={onDuel} /></FadeIn>
      <FadeIn delay={stagger(6)}><BigButton label="🎯  Entraînement solo" onPress={onSolo} color={colors.accents[2]} textColor={colors.bg} /></FadeIn>
      <FadeIn delay={stagger(7)}><BigButton label="🎉  Mode soirée (2-8 joueurs)" onPress={onParty} color={colors.accents[0]} textColor={colors.bg} /></FadeIn>
      <FadeIn delay={stagger(8)}><RemoveAdsCard variant="compact" /></FadeIn>
    </ScrollView>
  );
}

/* ---------------- Choix de catégorie ---------------- */

export function CategoryScreen({
  title,
  profile,
  onPick,
  onBack,
}: {
  title: string;
  profile?: Profile;
  onPick: (id: string) => void;
  onBack: () => void;
}) {
  const all = [getCategory(MIX_ID), ...categories];
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.back} onPress={onBack}>‹ Retour</Text>
      <Text style={styles.h1}>{title}</Text>
      <View style={styles.grid}>
        {all.map((c, i) => (
          <FadeIn key={c.id} from="scale" delay={stagger(i, 45)} style={styles.catCell}>
          <Pressable
            onPress={() => onPick(c.id)}
            style={({ pressed }) => [styles.catTile, { backgroundColor: c.color, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
          >
            <Text style={styles.catEmoji}>{c.emoji}</Text>
            <Text style={styles.catName}>{c.name}</Text>
            {profile?.bestByCategory[c.id] ? <Text style={styles.catBest}>Record : {profile.bestByCategory[c.id]}</Text> : null}
          </Pressable>
          </FadeIn>
        ))}
      </View>
    </ScrollView>
  );
}

/* ---------------- Résultats ---------------- */

export function ResultScreen({
  title,
  subtitle,
  lines,
  xpGained,
  celebrate,
  onBonusXp,
  onReplay,
  onHome,
}: {
  title: string;
  subtitle: string;
  lines: string[];
  xpGained: number;
  celebrate?: boolean;
  onBonusXp?: (xp: number) => void;
  onReplay: () => void;
  onHome: () => void;
}) {
  return (
    <View style={[styles.container, { flex: 1, justifyContent: 'center' }]}>
      {celebrate ? <Confetti /> : null}
      <FadeIn from="scale">
        <Text style={styles.resultTitle}>{title}</Text>
        <Text style={styles.resultSub}>{subtitle}</Text>
      </FadeIn>
      <FadeIn delay={stagger(2, 80)}>
        <View style={styles.resultCard}>
          {lines.map((l) => <Text key={l} style={styles.resultLine}>{l}</Text>)}
          <CountUp style={[styles.resultLine, { color: colors.primary }]} from={0} value={xpGained} prefix="+" suffix=" XP" duration={900} />
        </View>
      </FadeIn>
      <FadeIn delay={stagger(4, 80)}>
        {onBonusXp ? <RewardButton xp={xpGained} onReward={onBonusXp} /> : null}
        <BigButton label="Rejouer" onPress={onReplay} />
        <BigButton label="Accueil" onPress={onHome} color={colors.card} textColor="#fff" />
      </FadeIn>
    </View>
  );
}

/* ---------------- Mode soirée : joueurs ---------------- */

export function PartySetupScreen({ onStart, onBack }: { onStart: (players: string[], categoryId: string) => void; onBack: () => void }) {
  const [players, setPlayers] = useState<string[]>(['', '']);
  const [step, setStep] = useState<'players' | 'category'>('players');
  const names = players.map((p, i) => p.trim() || `Joueur ${i + 1}`);

  if (step === 'category') {
    return <CategoryScreen title="Choisis un thème" onPick={(id) => onStart(names, id)} onBack={() => setStep('players')} />;
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.back} onPress={onBack}>‹ Retour</Text>
      <Text style={styles.h1}>Mode soirée</Text>
      <Text style={styles.dim}>Chacun répond à son tour sur ce téléphone. Le plus rapide marque le plus de points !</Text>
      {players.map((p, i) => (
        <View key={i} style={styles.playerRow}>
          <View style={[styles.dot, { backgroundColor: colors.accents[i % 4] }]} />
          <TextInput
            value={p}
            onChangeText={(t) => setPlayers((prev) => prev.map((v, k) => (k === i ? t : v)))}
            placeholder={`Joueur ${i + 1}`}
            placeholderTextColor={colors.textDim}
            style={styles.input}
            maxLength={16}
          />
          {players.length > 2 ? (
            <Text style={styles.remove} onPress={() => setPlayers((prev) => prev.filter((_, k) => k !== i))}>✕</Text>
          ) : null}
        </View>
      ))}
      {players.length < 8 ? (
        <BigButton label="+ Ajouter un joueur" onPress={() => setPlayers((p) => [...p, ''])} color={colors.card} textColor="#fff" />
      ) : null}
      <BigButton label="Continuer" onPress={() => setStep('category')} />
    </ScrollView>
  );
}

const styles = scaledStyles({
  container: { padding: 16, paddingBottom: 40 },
  logo: { color: colors.text, fontSize: 52, fontWeight: '900', textAlign: 'center', marginTop: 30 },
  tagline: { color: colors.textDim, textAlign: 'center', marginBottom: 28, fontSize: 15 },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 18, padding: 14, marginBottom: 20 },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  avatarText: { fontSize: 26, fontWeight: '900', color: colors.bg },
  profileName: { color: colors.text, fontSize: 19, fontWeight: '800' },
  dim: { color: colors.textDim, fontSize: 14 },
  xpTrack: { height: 8, backgroundColor: colors.bgSoft, borderRadius: 4, marginTop: 8, overflow: 'hidden' },
  xpFill: { height: '100%', backgroundColor: colors.primary },
  back: { color: colors.textDim, fontSize: 16, paddingVertical: 8 },
  duo: { flexDirection: 'row', gap: 10 },
  badge: { position: 'absolute', top: 0, right: 2, backgroundColor: colors.accents[1], borderRadius: 11, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: colors.bg, fontWeight: '900', fontSize: 12 },
  rankedCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgSoft, borderWidth: 2, borderRadius: 18, padding: 14, marginBottom: 8 },
  rankedEmoji: { fontSize: 36, marginRight: 12 },
  rankedTitle: { color: colors.text, fontSize: 19, fontWeight: '900' },
  rankedGo: { color: colors.primary, fontWeight: '900', fontSize: 15 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  catCell: { width: '48%', marginBottom: 12 },
  catTile: { width: '100%', aspectRatio: 1.15, borderRadius: 18, padding: 14, justifyContent: 'flex-end' },
  catEmoji: { fontSize: 38, position: 'absolute', top: 12, left: 14 },
  catName: { color: '#fff', fontSize: 18, fontWeight: '900' },
  catBest: { color: '#ffffffcc', fontSize: 12, fontWeight: '700' },
  resultTitle: { color: colors.text, fontSize: 40, fontWeight: '900', textAlign: 'center' },
  resultSub: { color: colors.textDim, fontSize: 18, textAlign: 'center', marginBottom: 20 },
  resultCard: { backgroundColor: colors.card, borderRadius: 18, padding: 20, marginBottom: 20 },
  resultLine: { color: colors.text, fontSize: 18, fontWeight: '700', textAlign: 'center', marginVertical: 4 },
  playerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  dot: { width: 14, height: 14, borderRadius: 7, marginRight: 10 },
  input: { flex: 1, backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  remove: { color: colors.textDim, fontSize: 18, padding: 10 },
  label: { color: colors.textDim, marginBottom: 6 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginVertical: 20 },
  stat: { width: '31%', backgroundColor: colors.card, borderRadius: 14, padding: 12, alignItems: 'center', marginBottom: 10 },
  statValue: { color: colors.text, fontSize: 22, fontWeight: '900' },
});
