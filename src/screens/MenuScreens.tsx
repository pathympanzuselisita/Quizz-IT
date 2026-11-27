import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { categories, getCategory, MIX_ID } from '../data/questions';
import { levelFromXp } from '../storage';
import { rankFromRp } from '../ranked';
import { colors } from '../theme';
import { Profile } from '../types';
import { BigButton } from '../components/ui';

/* ---------------- Accueil ---------------- */

export function HomeScreen({
  profile,
  onDuel,
  onSolo,
  onParty,
  onOnline,
  onRanked,
  onProfile,
}: {
  profile: Profile;
  onDuel: () => void;
  onSolo: () => void;
  onParty: () => void;
  onOnline: () => void;
  onRanked: () => void;
  onProfile: () => void;
}) {
  const lvl = levelFromXp(profile.xp);
  const rank = rankFromRp(profile.rp);
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.logo}>Quizz <Text style={{ color: colors.primary }}>It</Text></Text>
      <Text style={styles.tagline}>Défie tes amis, prouve que tu sais tout !</Text>

      <Pressable style={styles.profileCard} onPress={onProfile}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{profile.name.charAt(0).toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName}>{profile.name}</Text>
          <Text style={styles.dim}>Niveau {lvl.level} · {profile.wins} victoires</Text>
          <View style={styles.xpTrack}><View style={[styles.xpFill, { width: `${lvl.progress * 100}%` }]} /></View>
        </View>
        <Text style={styles.dim}>›</Text>
      </Pressable>

      <Pressable style={[styles.rankedCard, { borderColor: rank.tier.color }]} onPress={onRanked}>
        <Text style={styles.rankedEmoji}>{rank.tier.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.rankedTitle}>Mode classé</Text>
          <Text style={[styles.dim, { color: rank.tier.color, fontWeight: '800' }]}>{rank.label} · {profile.rp} PC</Text>
        </View>
        <Text style={styles.rankedGo}>JOUER ›</Text>
      </Pressable>
      <BigButton label="🌐  Jouer en ligne" onPress={onOnline} color={colors.answers[0]} textColor="#fff" />
      <BigButton label="⚔️  Duel 1 contre 1" onPress={onDuel} />
      <BigButton label="🎯  Entraînement solo" onPress={onSolo} color={colors.answers[1]} textColor="#fff" />
      <BigButton label="🎉  Mode soirée (2-8 joueurs)" onPress={onParty} color={colors.answers[3]} textColor="#fff" />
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
        {all.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => onPick(c.id)}
            style={({ pressed }) => [styles.catTile, { backgroundColor: c.color, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
          >
            <Text style={styles.catEmoji}>{c.emoji}</Text>
            <Text style={styles.catName}>{c.name}</Text>
            {profile?.bestByCategory[c.id] ? <Text style={styles.catBest}>Record : {profile.bestByCategory[c.id]}</Text> : null}
          </Pressable>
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
  onReplay,
  onHome,
}: {
  title: string;
  subtitle: string;
  lines: string[];
  xpGained: number;
  onReplay: () => void;
  onHome: () => void;
}) {
  return (
    <View style={[styles.container, { flex: 1, justifyContent: 'center' }]}>
      <Text style={styles.resultTitle}>{title}</Text>
      <Text style={styles.resultSub}>{subtitle}</Text>
      <View style={styles.resultCard}>
        {lines.map((l) => <Text key={l} style={styles.resultLine}>{l}</Text>)}
        <Text style={[styles.resultLine, { color: colors.primary }]}>+{xpGained} XP</Text>
      </View>
      <BigButton label="Rejouer" onPress={onReplay} />
      <BigButton label="Accueil" onPress={onHome} color={colors.card} textColor="#fff" />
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
          <View style={[styles.dot, { backgroundColor: colors.answers[i % 4] }]} />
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

/* ---------------- Profil ---------------- */

export function ProfileScreen({ profile, onSave, onBack }: { profile: Profile; onSave: (p: Profile) => void; onBack: () => void }) {
  const [name, setName] = useState(profile.name);
  const lvl = levelFromXp(profile.xp);
  const ratio = profile.wins + profile.losses > 0 ? Math.round((profile.wins / (profile.wins + profile.losses)) * 100) : 0;
  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.back} onPress={onBack}>‹ Retour</Text>
      <Text style={styles.h1}>Mon profil</Text>
      <Text style={styles.label}>Pseudo</Text>
      <TextInput value={name} onChangeText={setName} style={styles.input} maxLength={16} placeholderTextColor={colors.textDim} />
      <View style={styles.statsGrid}>
        <Stat label="Niveau" value={lvl.level} />
        <Stat label="XP" value={profile.xp} />
        <Stat label="Parties" value={profile.played} />
        <Stat label="Victoires" value={profile.wins} />
        <Stat label="Défaites" value={profile.losses} />
        <Stat label="% victoires" value={`${ratio}%`} />
      </View>
      <BigButton label="Enregistrer" onPress={() => onSave({ ...profile, name: name.trim() || 'Joueur' })} />
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.dim}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
  rankedCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgSoft, borderWidth: 2, borderRadius: 18, padding: 14, marginBottom: 8 },
  rankedEmoji: { fontSize: 36, marginRight: 12 },
  rankedTitle: { color: colors.text, fontSize: 19, fontWeight: '900' },
  rankedGo: { color: colors.primary, fontWeight: '900', fontSize: 15 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  catTile: { width: '48%', aspectRatio: 1.15, borderRadius: 18, padding: 14, marginBottom: 12, justifyContent: 'flex-end' },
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
