import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { colors, scaledStyles, sz } from '../theme';
import { Profile } from '../types';
import { BigButton } from '../components/ui';
import { levelFromXp } from '../storage';
import { rankFromRp } from '../ranked';
import {
  createProfile,
  deleteAccount,
  fetchLeaderboard,
  fetchMyPosition,
  getPguError,
  LeaderboardRow,
  LEADERBOARD_SIZE,
  linkEmail,
  loginEmail,
  logout,
  NAME_HELP,
  NAME_RULE,
  openPguLogin,
  pguAvailable,
  renameProfile,
  resetPassword,
} from '../online/account';
import { AccountState } from '../online/useAccount';
import { openPrivacyOptions, useAdsState } from '../ads/ads';
import { RemoveAdsCard } from '../purchases/RemoveAdsCard';
import { AvatarEditor, BioEditor } from '../components/ProfileEditors';
import { Avatar } from '../components/Avatar';
import { PlayerSheet } from '../components/PlayerSheet';
import { useSocial } from '../online/SocialContext';
import { setAudioSettings, useAudioSettings } from '../audio/sound';
import { getPublicProfile, unblockUser } from '../online/social';

/* ---------------- Bienvenue : choix du pseudo ---------------- */

export function WelcomeScreen({ suggested }: { suggested: string }) {
  const [name, setName] = useState(suggested === 'Joueur' ? '' : suggested.replace(/\s/g, ''));
  const [mode, setMode] = useState<'new' | 'login'>('new');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(getPguError());

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await createProfile(name.trim());
      // l'app passe automatiquement à l'accueil quand le profil apparaît
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };

  if (mode === 'login') {
    return (
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.back} onPress={() => setMode('new')}>‹ Retour</Text>
        <Text style={styles.h1}>Se connecter</Text>
        <Text style={styles.dim}>Retrouve ton pseudo, ton rang et tes points sur ce téléphone.</Text>
        <EmailForm action="login" />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.container, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
      <Text style={styles.logo}>Quizz <Text style={{ color: colors.primary }}>It</Text></Text>
      <Text style={[styles.dim, { textAlign: 'center', marginBottom: 30 }]}>Bienvenue ! Choisis ton pseudo pour le classement mondial.</Text>
      {pguAvailable ? (
        <>
          <Image source={require('../../assets/pgu-logo.png')} accessibilityLabel="PGU — Play Games Universe"
            style={{ width: sz(120), height: sz(100), alignSelf: 'center', marginBottom: sz(10) }} resizeMode="contain" />
          <BigButton label="Se connecter avec PGU" onPress={openPguLogin} variant="teal" />
          <Text style={[styles.help, { textAlign: 'center', marginBottom: 22 }]}>Un seul profil pour tous les jeux de Play Games Universe.</Text>
        </>
      ) : null}
      <TextInput
        value={name}
        onChangeText={(t) => setName(t.replace(/\s/g, ''))}
        placeholder="Ton pseudo"
        placeholderTextColor={colors.textDim}
        style={styles.input}
        maxLength={16}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Text style={styles.help}>{NAME_HELP}</Text>
      <BigButton label={busy ? 'Création…' : "C'est parti !"} onPress={submit} disabled={busy || !NAME_RULE.test(name)} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.link} onPress={() => setMode('login')}>J'ai déjà un compte</Text>
    </ScrollView>
  );
}

/* ---------------- Formulaire email ---------------- */

function EmailForm({ action, onDone }: { action: 'login' | 'link'; onDone?: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const run = async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      if (okText) setMsg({ text: okText, ok: true });
      onDone?.();
    } catch (e: any) {
      setMsg({ text: e.message, ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ marginTop: 16 }}>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={colors.textDim}
        style={styles.input}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder={action === 'link' ? 'Choisis un mot de passe (6+ caractères)' : 'Mot de passe'}
        placeholderTextColor={colors.textDim}
        style={[styles.input, { marginTop: 10 }]}
        secureTextEntry
        autoComplete={action === 'link' ? 'new-password' : 'password'}
      />
      <BigButton
        label={busy ? '…' : action === 'link' ? 'Sécuriser mon compte' : 'Se connecter'}
        disabled={busy || !email.includes('@') || password.length < 6}
        onPress={() =>
          run(
            () => (action === 'link' ? linkEmail(email, password) : loginEmail(email, password)),
            action === 'link' ? 'Compte sécurisé ✓' : undefined,
          )
        }
        style={{ marginTop: 12 }}
      />
      {action === 'login' ? (
        <Text
          style={styles.link}
          onPress={() =>
            email.includes('@')
              ? run(() => resetPassword(email), 'Email de réinitialisation envoyé.')
              : setMsg({ text: "Saisis d'abord ton email.", ok: false })
          }
        >
          Mot de passe oublié ?
        </Text>
      ) : null}
      {msg ? <Text style={[styles.error, msg.ok && { color: colors.good }]}>{msg.text}</Text> : null}
    </View>
  );
}

/* ---------------- Profil & compte ---------------- */

export function ProfileScreen({
  profile,
  account,
  onSaveLocalName,
  onBack,
}: {
  profile: Profile;
  account: AccountState;
  onSaveLocalName: (name: string) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ads = useAdsState();
  const lvl = levelFromXp(profile.xp);
  const ready = account.status === 'ready' ? account : null;
  const rank = rankFromRp(profile.rp);

  const save = async () => {
    setMsg(null);
    if (!ready) {
      onSaveLocalName(name.trim() || 'Joueur');
      return setMsg({ text: 'Enregistré ✓', ok: true });
    }
    setBusy(true);
    try {
      await renameProfile(ready.user.uid, ready.cloud.name, name.trim());
      setMsg({ text: 'Pseudo modifié ✓', ok: true });
    } catch (e: any) {
      setMsg({ text: e.message, ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.back} onPress={onBack}>‹ Retour</Text>
      <Text style={styles.h1}>Mon profil</Text>
      {ready ? <AvatarEditor uid={ready.user.uid} name={ready.cloud.name} /> : null}

      <Text style={styles.label}>Pseudo</Text>
      <TextInput
        value={name}
        onChangeText={(t) => setName(ready ? t.replace(/\s/g, '') : t)}
        style={styles.input}
        maxLength={16}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {ready ? <Text style={styles.help}>{NAME_HELP}</Text> : null}
      <BigButton
        label="Enregistrer le pseudo"
        onPress={save}
        disabled={busy || name.trim() === profile.name || (!!ready && !NAME_RULE.test(name))}
        style={{ marginTop: 8 }}
      />
      {msg ? <Text style={[styles.error, msg.ok && { color: colors.good }]}>{msg.text}</Text> : null}

      {ready ? <BioEditor initial={ready.cloud.bio ?? ''} /> : null}

      <View style={styles.statsGrid}>
        <Stat label="Niveau" value={lvl.level} />
        <Stat label="XP" value={profile.xp} />
        <Stat label="Parties" value={profile.played} />
        <Stat label="Rang" value={rank.label} color={rank.tier.color} />
        <Stat label="PC" value={profile.rp} />
        <Stat label="Classé V/D" value={`${profile.rankedWins}/${profile.rankedLosses}`} />
      </View>

      <AudioSettingsCard />

      <RemoveAdsCard />

      {ready ? <BlockedList /> : null}

      {ready ? (
        <View style={styles.card}>
          <Text style={styles.h2}>Compte</Text>
          {ready.user.isAnonymous ? (
            <>
              <Text style={styles.dim}>
                ⚠️ Compte invité : si tu changes de téléphone ou supprimes l'app, ta progression sera perdue. Ajoute un email
                pour la garder.
              </Text>
              <EmailForm action="link" onDone={() => setMsg({ text: 'Compte sécurisé ✓', ok: true })} />
              <Text style={styles.link} onPress={() => setShowLogin((v) => !v)}>
                {showLogin ? 'Masquer' : "J'ai déjà un compte avec un email"}
              </Text>
              {showLogin ? <EmailForm action="login" /> : null}
            </>
          ) : (
            <>
              <Text style={styles.dim}>Connecté avec {ready.user.email} ✓</Text>
              <BigButton label="Se déconnecter" onPress={() => logout()} color={colors.bgSoft} textColor="#fff" style={{ marginTop: 12 }} />
            </>
          )}
        </View>
      ) : null}

      {ads.privacyRequired ? (
        <Text style={styles.link} onPress={() => openPrivacyOptions().catch(() => {})}>
          Gérer mes choix publicitaires
        </Text>
      ) : null}

      {ready ? (
        <View style={{ marginTop: 24 }}>
          {confirmDelete ? (
            <>
              <Text style={[styles.dim, { textAlign: 'center' }]}>
                Supprimer définitivement ton compte, ton pseudo et ton classement ? Cette action est irréversible.
              </Text>
              <BigButton
                label="Oui, supprimer mon compte"
                color={colors.bad}
                textColor="#fff"
                onPress={async () => {
                  try {
                    await deleteAccount(ready.cloud.name);
                  } catch (e: any) {
                    setMsg({ text: e.message, ok: false });
                    setConfirmDelete(false);
                  }
                }}
              />
              <Text style={styles.link} onPress={() => setConfirmDelete(false)}>Annuler</Text>
            </>
          ) : (
            <Text style={[styles.link, { color: colors.bad }]} onPress={() => setConfirmDelete(true)}>Supprimer mon compte</Text>
          )}
        </View>
      ) : account.status === 'offline' ? (
        <Text style={styles.dim}>Hors ligne : le compte et le classement mondial seront disponibles une fois connecté.</Text>
      ) : null}
    </ScrollView>
  );
}

/** Réglages audio : sons et musique. */
function AudioSettingsCard() {
  const a = useAudioSettings();
  return (
    <View style={styles.card}>
      <Text style={styles.h2}>Son</Text>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Effets sonores</Text>
        <Switch value={a.sound} onValueChange={(v) => setAudioSettings({ sound: v })} trackColor={{ true: colors.primary, false: colors.bgSoft }} thumbColor="#fff" accessibilityLabel="Effets sonores" />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Musique</Text>
        <Switch value={a.music} onValueChange={(v) => setAudioSettings({ music: v })} trackColor={{ true: colors.primary, false: colors.bgSoft }} thumbColor="#fff" accessibilityLabel="Musique" />
      </View>
    </View>
  );
}

/** Joueurs bloqués, avec « Débloquer ». */
function BlockedList() {
  const { blocked } = useSocial();
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    blocked.forEach((uid) => {
      if (!names[uid]) getPublicProfile(uid).then((p) => setNames((n) => ({ ...n, [uid]: p?.name ?? 'Joueur supprimé' })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocked]);
  if (blocked.size === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.h2}>Joueurs bloqués</Text>
      {[...blocked].map((uid) => (
        <View key={uid} style={styles.blockedRow}>
          <Avatar uid={uid} name={names[uid] ?? '?'} size={32} />
          <Text style={styles.blockedName}>{names[uid] ?? '…'}</Text>
          <Text style={styles.link} onPress={() => unblockUser(uid)}>Débloquer</Text>
        </View>
      ))}
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.dim}>{label}</Text>
    </View>
  );
}

/* ---------------- Classement mondial ---------------- */

export function LeaderboardScreen({ account, onBack }: { account: AccountState; onBack: () => void }) {
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [me, setMe] = useState<{ position: number; capped: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const social = useSocial();
  const ready = account.status === 'ready' ? account : null;
  const myUid = ready?.user.uid;
  const myRp = ready?.cloud.rp;

  const load = useCallback(async () => {
    setError(null);
    try {
      const [list, pos] = await Promise.all([fetchLeaderboard(), myRp !== undefined ? fetchMyPosition(myRp) : Promise.resolve(null)]);
      setRows(list);
      setMe(pos);
    } catch (e: any) {
      setError('Impossible de charger le classement. Vérifie ta connexion.');
    }
  }, [myRp]);

  useEffect(() => {
    if (ready) load();
  }, [ready ? 1 : 0, load]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) {
    return (
      <View style={[styles.container, { flex: 1, justifyContent: 'center' }]}>
        <Text style={styles.h1}>🌍 Classement</Text>
        <Text style={styles.dim}>
          {account.status === 'off'
            ? "Le classement mondial nécessite Firebase (voir README)."
            : account.status === 'loading'
              ? 'Connexion…'
              : 'Connexion internet requise pour voir le classement mondial.'}
        </Text>
        <BigButton label="Retour" onPress={onBack} style={{ marginTop: 20 }} />
      </View>
    );
  }

  const inTop = rows?.some((r) => r.uid === myUid);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.lbHeader}>
        <Text style={styles.back} onPress={onBack}>‹ Retour</Text>
        <Text style={styles.h1}>Classement mondial</Text>
        <Text style={styles.dim}>Top {LEADERBOARD_SIZE} des joueurs classés · tire pour actualiser</Text>
      </View>
      {rows === null && !error ? <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} /> : null}
      {error ? <Text style={[styles.error, { marginHorizontal: 16 }]}>{error}</Text> : null}
      {rows ? (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.uid}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
          ListEmptyComponent={<Text style={[styles.dim, { textAlign: 'center', marginTop: 30 }]}>Personne n'a encore joué en classé. Sois le premier !</Text>}
          renderItem={({ item }) => <Row row={item} mine={item.uid === myUid} onPress={() => setSheet(item.uid)} />}
        />
      ) : null}
      {rows && !inTop ? (
        <View style={styles.meBar}>
          <Row
            row={{ ...ready.cloud, uid: ready.user.uid, position: me?.position ?? 0 }}
            mine
            positionLabel={ready.cloud.games === 0 ? '—' : me ? `${me.capped ? '1000+' : me.position}` : '…'}
          />
          {ready.cloud.games === 0 ? <Text style={[styles.dim, { textAlign: 'center' }]}>Joue un match classé pour apparaître ici.</Text> : null}
        </View>
      ) : null}
      <PlayerSheet
        uid={sheet}
        myUid={myUid}
        myName={social.myName}
        isFriend={!!sheet && social.friends.some((f) => f.uid === sheet)}
        blocked={!!sheet && social.blocked.has(sheet)}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

function Row({ row, mine, positionLabel, onPress }: { row: LeaderboardRow; mine?: boolean; positionLabel?: string; onPress?: () => void }) {
  const r = rankFromRp(row.rp);
  const medal = ['🥇', '🥈', '🥉'][row.position - 1];
  return (
    <Pressable onPress={onPress} style={[styles.row, mine && { borderColor: colors.primary, borderWidth: 2 }]}>
      <Text style={styles.pos}>{positionLabel ?? medal ?? row.position}</Text>
      <View style={{ marginRight: 10 }}><Avatar uid={row.uid} name={row.name} size={38} /></View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowName, mine && { color: colors.primary }]} numberOfLines={1}>{row.name}{mine ? ' (toi)' : ''}</Text>
        <Text style={[styles.rowRank, { color: r.tier.color }]}>{r.tier.emoji} {r.label} · {row.wins}V {row.losses}D</Text>
      </View>
      <Text style={styles.rowRp}>{row.rp}</Text>
    </Pressable>
  );
}

const styles = scaledStyles({
  container: { padding: 16, paddingBottom: 40 },
  logo: { color: colors.text, fontSize: 52, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
  back: { color: colors.textDim, fontSize: 16, paddingVertical: 8 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900', marginBottom: 6 },
  h2: { color: colors.text, fontSize: 20, fontWeight: '900', marginBottom: 8 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  help: { color: colors.textDim, fontSize: 12, marginTop: 6, marginBottom: 6 },
  label: { color: colors.textDim, marginBottom: 6 },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 17 },
  error: { color: colors.bad, marginTop: 10, textAlign: 'center', fontWeight: '700' },
  link: { color: colors.primary, textAlign: 'center', marginTop: 18, fontWeight: '700', padding: 6 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginTop: 8 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginVertical: 20 },
  stat: { width: '31%', backgroundColor: colors.card, borderRadius: 14, padding: 12, alignItems: 'center', marginBottom: 10 },
  statValue: { color: colors.text, fontSize: 18, fontWeight: '900' },
  lbHeader: { paddingHorizontal: 16, paddingBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, marginVertical: 4, borderColor: 'transparent' },
  pos: { color: colors.text, fontSize: 17, fontWeight: '900', width: 48, textAlign: 'center' },
  rowEmoji: { fontSize: 24, marginRight: 10 },
  rowName: { color: colors.text, fontSize: 16, fontWeight: '800' },
  rowRank: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  rowRp: { color: colors.text, fontSize: 18, fontWeight: '900' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  switchLabel: { color: colors.text, fontSize: 16, fontWeight: '700' },
  blockedRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  blockedName: { color: colors.text, fontWeight: '700', flex: 1, marginLeft: 10 },
  meBar: { borderTopWidth: 1, borderTopColor: colors.card, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.bg },
});
