import React, { useEffect, useState } from 'react';
import { play, setAudioSettings, useAudioSettings } from '../audio/sound';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { categories, getCategory, MIX_ID } from '../data/questions';
import { levelFromXp } from '../storage';
import { rankFromRp } from '../ranked';
import { colors, LANDSCAPE, scaledStyles, shade, sz, Variant, variants } from '../theme';
import { Profile } from '../types';
import { BigButton, Card, IconName, Pill } from '../components/ui';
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
  const modes: { title: string; sub: string; icon: IconName; variant: Variant; onPress: () => void }[] = [
    { title: 'En ligne', sub: 'Avec tes amis', icon: 'globe-outline', variant: 'pink', onPress: onOnline },
    { title: 'Duel', sub: '1 contre 1', icon: 'flash', variant: 'gold', onPress: onDuel },
    { title: 'Solo', sub: 'Entraînement', icon: 'school', variant: 'sky', onPress: onSolo },
    { title: 'Soirée', sub: '2 à 8 joueurs', icon: 'people', variant: 'teal', onPress: onParty },
  ];
  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* En-tête : marque + profil */}
      <FadeIn from="top" distance={20}>
        <View style={styles.topBar}>
          <Image source={require('../../assets/icon.png')} style={styles.brandIcon} />
          <Text style={styles.brand}>Quizz <Text style={{ color: colors.primary }}>It</Text></Text>
          <View style={{ flex: 1 }} />
          <SoundToggle />
          <Pressable onPress={onProfile} style={styles.profileChip} accessibilityLabel="Mon profil">
            <Avatar uid={myUid} name={profile.name} size={34} />
            <View style={{ marginLeft: sz(8), maxWidth: sz(110) }}>
              <Text style={styles.chipName} numberOfLines={1}>{profile.name}</Text>
              <Text style={styles.chipLevel}>Niv. {lvl.level}</Text>
            </View>
          </Pressable>
        </View>
        <View style={styles.xpRow}>
          <View style={styles.xpTrack}>
            <LinearGradient colors={['#F7C548', '#D99613']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.xpFill, { width: `${Math.max(4, lvl.progress * 100)}%` }]} />
          </View>
          <Text style={styles.xpText}>{lvl.current}/{lvl.need} XP</Text>
        </View>
      </FadeIn>

      {LANDSCAPE ? (
        // Ordinateur : classé + raccourcis à gauche, modes de jeu à droite
        <View style={styles.landRow}>
          <View style={{ flex: 1 }}>
              {/* Carte principale : mode classé */}
              <FadeIn delay={stagger(1)}>
                <Pressable onPress={onRanked} accessibilityLabel="Mode classé">
                  <LinearGradient colors={[rank.tier.color + '40', '#131D3A', '#0D1430']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { borderColor: rank.tier.color + '66' }]}>
                    <Ionicons name="trophy" size={sz(150)} color={rank.tier.color + '14'} style={styles.heroDeco} />
                    <View style={{ flex: 1 }}>
                      <Pill icon="ribbon" label="MODE CLASSÉ" color={rank.tier.color} />
                      <Text style={styles.heroRank}>{rank.label}</Text>
                      <Text style={styles.heroPc}>{profile.rp} PC{rank.toNext !== null ? ` · encore ${rank.toNext} pour monter` : ''}</Text>
                      <View style={styles.heroTrack}>
                        <View style={[styles.heroFill, { width: `${Math.max(4, rank.progress * 100)}%` }]} />
                      </View>
                    </View>
                    <View style={styles.heroBadge}>
                      <Text style={{ fontSize: sz(46) }}>{rank.tier.emoji}</Text>
                    </View>
                  </LinearGradient>
                </Pressable>
                <Pulse>
                  <BigButton label="Jouer en classé" icon="flash" onPress={onRanked} style={{ marginTop: sz(10) }} />
                </Pulse>
              </FadeIn>

              <FadeIn delay={stagger(7)}>
                <View style={styles.duo}>
                  <BigButton label="Classement" icon="trophy" variant="navy" small onPress={onLeaderboard} style={{ flex: 1 }} />
                  <View style={{ flex: 1 }}>
                    <BigButton label="Amis" icon="people" variant="navy" small onPress={onFriends} />
                    {friendsBadge > 0 ? (
                      <View style={styles.badge}><Text style={styles.badgeText}>{friendsBadge}</Text></View>
                    ) : null}
                  </View>
                </View>
              </FadeIn>
              <FadeIn delay={stagger(8)}><RemoveAdsCard variant="compact" /></FadeIn>
          </View>
          <View style={{ flex: 1.15 }}>
              {/* Grille des modes */}
              <Text style={[styles.section, { marginTop: 0 }]}>Modes de jeu</Text>
              <View style={styles.grid}>
                {modes.map((m, i) => (
                  <FadeIn key={m.title} from="scale" delay={stagger(2 + i, 60)} style={styles.modeCell}>
                    <ModeTile {...m} />
                  </FadeIn>
                ))}
              </View>

          </View>
        </View>
      ) : (
        <>
          {/* Carte principale : mode classé */}
          <FadeIn delay={stagger(1)}>
            <Pressable onPress={onRanked} accessibilityLabel="Mode classé">
              <LinearGradient colors={[rank.tier.color + '40', '#131D3A', '#0D1430']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { borderColor: rank.tier.color + '66' }]}>
                <Ionicons name="trophy" size={sz(150)} color={rank.tier.color + '14'} style={styles.heroDeco} />
                <View style={{ flex: 1 }}>
                  <Pill icon="ribbon" label="MODE CLASSÉ" color={rank.tier.color} />
                  <Text style={styles.heroRank}>{rank.label}</Text>
                  <Text style={styles.heroPc}>{profile.rp} PC{rank.toNext !== null ? ` · encore ${rank.toNext} pour monter` : ''}</Text>
                  <View style={styles.heroTrack}>
                    <View style={[styles.heroFill, { width: `${Math.max(4, rank.progress * 100)}%` }]} />
                  </View>
                </View>
                <View style={styles.heroBadge}>
                  <Text style={{ fontSize: sz(46) }}>{rank.tier.emoji}</Text>
                </View>
              </LinearGradient>
            </Pressable>
            <Pulse>
              <BigButton label="Jouer en classé" icon="flash" onPress={onRanked} style={{ marginTop: sz(10) }} />
            </Pulse>
          </FadeIn>

          {/* Grille des modes */}
          <Text style={styles.section}>Modes de jeu</Text>
          <View style={styles.grid}>
            {modes.map((m, i) => (
              <FadeIn key={m.title} from="scale" delay={stagger(2 + i, 60)} style={styles.modeCell}>
                <ModeTile {...m} />
              </FadeIn>
            ))}
          </View>

          <FadeIn delay={stagger(7)}>
            <View style={styles.duo}>
              <BigButton label="Classement" icon="trophy" variant="navy" small onPress={onLeaderboard} style={{ flex: 1 }} />
              <View style={{ flex: 1 }}>
                <BigButton label="Amis" icon="people" variant="navy" small onPress={onFriends} />
                {friendsBadge > 0 ? (
                  <View style={styles.badge}><Text style={styles.badgeText}>{friendsBadge}</Text></View>
                ) : null}
              </View>
            </View>
          </FadeIn>
          <FadeIn delay={stagger(8)}><RemoveAdsCard variant="compact" /></FadeIn>
        </>
      )}
    </ScrollView>
  );
}

/** Bouton rapide : coupe ou remet les sons et la musique. */
function SoundToggle() {
  const a = useAudioSettings();
  const on = a.sound || a.music;
  return (
    <Pressable
      onPress={() => setAudioSettings({ sound: !on, music: !on })}
      style={styles.soundBtn}
      accessibilityLabel={on ? 'Couper le son' : 'Activer le son'}
    >
      <Ionicons name={on ? 'volume-high' : 'volume-mute'} size={sz(20)} color={on ? colors.text : colors.textDim} />
    </Pressable>
  );
}

function PlayOnMount({ sound }: { sound: 'victory' | 'defeat' | 'correct' }) {
  useEffect(() => play(sound), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Tuile de mode : dégradé, icône dans une pastille, grande icône décorative en fond. */
function ModeTile({ title, sub, icon, variant, onPress }: { title: string; sub: string; icon: IconName; variant: Variant; onPress: () => void }) {
  const v = variants[variant];
  const accent = v.grad[0];
  const [down, setDown] = useState(false);
  return (
    <Pressable onPress={() => { play('tap'); onPress(); }} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} accessibilityLabel={title}>
      <View style={[styles.tileEdge, { backgroundColor: '#060A17' }]}>
        <LinearGradient colors={['#18233F', '#10182F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.tile, LANDSCAPE && { height: sz(168) }, { borderColor: accent + '55', transform: [{ translateY: down ? 0 : -sz(5) }] }]}>
          <Ionicons name={icon} size={sz(88)} color={accent + '1F'} style={styles.tileDeco} />
          <LinearGradient colors={v.grad} style={styles.tileIcon}>
            <Ionicons name={icon} size={sz(22)} color={v.text} />
          </LinearGradient>
          <View>
            <Text style={styles.tileTitle}>{title}</Text>
            <Text style={styles.tileSub}>{sub}</Text>
          </View>
        </LinearGradient>
      </View>
    </Pressable>
  );
}

/* ---------------- Choix de catégorie ---------------- */

const CATEGORY_ICONS: Record<string, IconName> = {
  mix: 'shuffle',
  culture: 'bulb',
  geo: 'earth',
  histoire: 'hourglass',
  sciences: 'flask',
  sport: 'football',
  cinema: 'film',
  musique: 'musical-notes',
  jeux: 'game-controller',
};

/** Tuile de thème : dégradé de sa couleur, relief, icône et grande icône décorative. */
function CategoryTile({ name, icon, color, best, onPress }: { name: string; icon: IconName; color: string; best?: number; onPress: () => void }) {
  const [down, setDown] = useState(false);
  return (
    <Pressable onPress={() => { play('tap'); onPress(); }} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} accessibilityLabel={name}>
      <View style={[styles.tileEdge, { backgroundColor: '#060A17' }]}>
        <LinearGradient
          colors={['#18233F', '#10182F']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.catTile, LANDSCAPE && { aspectRatio: 2.1 }, { borderColor: color + '55', transform: [{ translateY: down ? 0 : -sz(5) }] }]}
        >
          <Ionicons name={icon} size={sz(96)} color={color + '22'} style={styles.tileDeco} />
          <LinearGradient colors={[shade(color, 0.05), shade(color, -0.3)]} style={styles.catIcon}>
            <Ionicons name={icon} size={sz(24)} color="#fff" />
          </LinearGradient>
          <View>
            <Text style={styles.catName}>{name}</Text>
            {best ? <Text style={styles.catBest}>Record : {best} pts</Text> : <Text style={styles.catBest}>50 questions</Text>}
          </View>
        </LinearGradient>
      </View>
    </Pressable>
  );
}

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
          <FadeIn key={c.id} from="scale" delay={stagger(i, 45)} style={[styles.catCell, LANDSCAPE && { width: '32%' }]}>
            <CategoryTile
              name={c.name}
              icon={CATEGORY_ICONS[c.id] ?? 'help-circle'}
              color={c.color}
              best={profile?.bestByCategory[c.id]}
              onPress={() => onPick(c.id)}
            />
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
  sound,
  onBonusXp,
  onReplay,
  onHome,
}: {
  title: string;
  subtitle: string;
  lines: string[];
  xpGained: number;
  celebrate?: boolean;
  /** Son joué à l'arrivée sur l'écran de résultat */
  sound?: 'victory' | 'defeat' | 'correct';
  onBonusXp?: (xp: number) => void;
  onReplay: () => void;
  onHome: () => void;
}) {
  return (
    <View style={[styles.container, { flex: 1, justifyContent: 'center' }]}>
      <PlayOnMount sound={sound ?? (celebrate ? 'victory' : 'correct')} />
      {celebrate ? <Confetti /> : null}
      <FadeIn from="scale">
        <Text style={styles.resultTitle}>{title}</Text>
        <Text style={styles.resultSub}>{subtitle}</Text>
      </FadeIn>
      <FadeIn delay={stagger(2, 80)}>
        <Card style={styles.resultCard} glow="rgba(255,201,60,0.45)">
          {lines.map((l) => <Text key={l} style={styles.resultLine}>{l}</Text>)}
          <View style={styles.xpBadge}>
            <Ionicons name="star" size={sz(18)} color={colors.bg} />
            <CountUp style={styles.xpBadgeText} from={0} value={xpGained} prefix="+" suffix=" XP" duration={900} />
          </View>
        </Card>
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
  topBar: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  soundBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  brandIcon: { width: 36, height: 36, borderRadius: 10, marginRight: 8 },
  brand: { color: colors.text, fontSize: 26, fontWeight: '900' },
  profileChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 24, paddingVertical: 4, paddingLeft: 4, paddingRight: 12, borderWidth: 1, borderColor: colors.border },
  chipName: { color: colors.text, fontSize: 14, fontWeight: '800' },
  chipLevel: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  xpRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, marginBottom: 16 },
  xpTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  xpFill: { height: '100%', borderRadius: 5 },
  xpText: { color: colors.textDim, fontSize: 12, fontWeight: '800', marginLeft: 10 },
  hero: { borderRadius: 24, padding: 18, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', minHeight: 150 },
  heroDeco: { position: 'absolute', right: -20, bottom: -30 },
  heroRank: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 8 },
  heroPc: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '700', marginTop: 2 },
  heroTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.25)', marginTop: 12, overflow: 'hidden', marginRight: 12 },
  heroFill: { height: '100%', borderRadius: 4, backgroundColor: colors.primary },
  heroBadge: { width: 86, height: 86, borderRadius: 43, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.12)' },
  section: { color: colors.textDim, fontSize: 13, fontWeight: '900', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 22, marginBottom: 10 },
  modeCell: { width: '48%', marginBottom: 14 },
  tileEdge: { borderRadius: 22 },
  tile: { borderRadius: 22, padding: 14, height: 132, justifyContent: 'space-between', overflow: 'hidden', borderWidth: 1 },
  tileDeco: { position: 'absolute', right: -14, bottom: -14 },
  tileIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { color: colors.text, fontSize: 22, fontWeight: '900' },
  tileSub: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  container: { padding: 16, paddingBottom: 40 },
  dim: { color: colors.textDim, fontSize: 14 },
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
  landRow: { flexDirection: 'row', gap: 28, alignItems: 'flex-start', marginTop: 8 },
  catCell: { width: '48%', marginBottom: 14 },
  catTile: { width: '100%', aspectRatio: 1.15, borderRadius: 22, padding: 14, justifyContent: 'space-between', overflow: 'hidden', borderWidth: 1 },
  catIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  catName: { color: '#fff', fontSize: 20, fontWeight: '900' },
  catBest: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  resultTitle: { color: colors.text, fontSize: 40, fontWeight: '900', textAlign: 'center' },
  resultSub: { color: colors.textDim, fontSize: 18, textAlign: 'center', marginBottom: 20 },
  resultCard: { marginBottom: 20, alignItems: 'center' },
  xpBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, marginTop: 10, gap: 6 },
  xpBadgeText: { color: colors.bg, fontSize: 18, fontWeight: '900' },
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
