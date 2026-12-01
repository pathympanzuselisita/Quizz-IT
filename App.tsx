import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { APP_SIZE, colors, IS_DESKTOP_WEB } from './src/theme';
import { Profile, Screen } from './src/types';
import { defaultProfile, loadProfile, saveProfile } from './src/storage';
import { getCategory } from './src/data/questions';
import GameScreen from './src/screens/GameScreen';
import PartyScreen from './src/screens/PartyScreen';
import OnlineScreen from './src/screens/OnlineScreen';
import { RankedHubScreen, RankedMatchScreen, RankedOutcome, RankedResultScreen } from './src/screens/RankedScreens';
import { rpDelta } from './src/ranked';
import { CategoryScreen, HomeScreen, PartySetupScreen, ResultScreen } from './src/screens/MenuScreens';
import { LeaderboardScreen, ProfileScreen, WelcomeScreen } from './src/screens/AccountScreens';
import { useAccount } from './src/online/useAccount';
import { recordRankedResult } from './src/online/account';
import { initAds, onGameFinished } from './src/ads/ads';
import { initPurchases } from './src/purchases/purchases';
import { ScreenTransition } from './src/components/anim';
import { Background } from './src/components/Background';
import { initAudio, setMusic } from './src/audio/sound';
import { useFonts } from 'expo-font';
import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black } from '@expo-google-fonts/nunito';
import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { SocialProvider, useSocial } from './src/online/SocialContext';
import { InviteBanner } from './src/components/InviteBanner';
import { ProfileSetup } from './src/components/ProfileEditors';
import { FriendsScreen } from './src/screens/FriendsScreen';

// L'écran de démarrage reste affiché jusqu'au chargement du profil (appelé hors composant, comme recommandé)
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 400, fade: true });
const SPLASH_MAX_MS = 3000; // au-delà, on affiche l'app (avec un indicateur de chargement)

/**
 * Sur ordinateur, le jeu s'affiche dans une colonne centrée (format téléphone) ;
 * sur téléphone et tablette, rien ne change.
 */
export default function Root() {
  if (!IS_DESKTOP_WEB) return <App />;
  return (
    <View style={styles.desktop}>
      <View style={styles.desktopColumn}>
        <App />
      </View>
    </View>
  );
}

function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [gameKey, setGameKey] = useState(0);
  const account = useAccount();
  const [fontsLoaded] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
  });

  // Masque l'écran de démarrage dès que l'app est prête, ou après 3 s au plus
  const appReady = !!profile && account.status !== 'loading' && fontsLoaded;
  useEffect(() => {
    if (appReady) SplashScreen.hideAsync().catch(() => {});
  }, [appReady]);

  // Sons et musique : chargés une fois l'app prête
  useEffect(() => {
    if (appReady) initAudio().catch(() => {});
  }, [appReady]);
  // Musique d'ambiance : calme dans les menus, plus rythmée en partie
  useEffect(() => {
    setMusic(['duel', 'solo', 'rankedMatch', 'party', 'online'].includes(screen.name) ? 'game' : 'menu');
  }, [screen.name]);

  // Achats puis publicités : on vérifie d'abord si le joueur a supprimé les pubs,
  // sinon consentement et chargement des pubs, une fois l'app affichée
  useEffect(() => {
    if (appReady) initPurchases().finally(() => initAds().catch(() => {}));
  }, [appReady]);
  useEffect(() => {
    const id = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), SPLASH_MAX_MS);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    loadProfile().then(setProfile);
  }, []);

  const updateProfile = useCallback((fn: (p: Profile) => Profile) => {
    setProfile((p) => {
      const next = fn(p ?? defaultProfile);
      saveProfile(next);
      return next;
    });
  }, []);

  const home = useCallback(() => setScreen({ name: 'home' }), []);

  // Le serveur fait foi pour le pseudo et le classement
  const cloud = account.status === 'ready' ? account.cloud : null;
  useEffect(() => {
    if (!cloud) return;
    updateProfile((p) => ({
      ...p,
      name: cloud.name,
      rp: cloud.rp,
      bestRp: cloud.bestRp,
      rankedWins: cloud.wins,
      rankedLosses: cloud.losses,
    }));
  }, [cloud, updateProfile]);

  // Bouton retour Android : revient à l'accueil plutôt que de quitter l'app
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen.name === 'home') return false;
      if (screen.name === 'rankedMatch') return true; // pas de fuite en plein match classé
      home();
      return true;
    });
    return () => sub.remove();
  }, [screen, home]);

  if (!profile || account.status === 'loading' || !fontsLoaded) {
    return (
      <View style={[styles.root, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (account.status === 'needsName') {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.root}>
          <Background />
          <StatusBar style="light" />
          <WelcomeScreen suggested={profile.name} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  // Juste après la création du compte : photo et bio (facultatives)
  if (account.status === 'ready' && !profile.setupDone) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.root}>
          <Background />
          <StatusBar style="light" />
          <ProfileSetup uid={account.user.uid} name={account.cloud.name} onDone={() => updateProfile((p) => ({ ...p, setupDone: true }))} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const addXp = (bonus: number) => updateProfile((p) => ({ ...p, xp: p.xp + bonus }));

  const replay = (s: Screen) => {
    setGameKey((k) => k + 1);
    setScreen(s);
  };

  let content: React.ReactNode = null;
  switch (screen.name) {
    case 'home':
      content = (
        <HomeSocial
          profile={profile}
          onDuel={() => setScreen({ name: 'categories', mode: 'duel' })}
          onSolo={() => setScreen({ name: 'categories', mode: 'solo' })}
          onParty={() => setScreen({ name: 'partySetup' })}
          onOnline={() => setScreen({ name: 'online' })}
          onRanked={() => setScreen({ name: 'ranked' })}
          onLeaderboard={() => setScreen({ name: 'leaderboard' })}
          onFriends={() => setScreen({ name: 'friends' })}
          onProfile={() => setScreen({ name: 'profile' })}
        />
      );
      break;
    case 'categories':
      content = (
        <CategoryScreen
          title={screen.mode === 'duel' ? 'Duel : choisis un thème' : 'Solo : choisis un thème'}
          profile={profile}
          onBack={home}
          onPick={(id) => replay({ name: screen.mode, categoryId: id })}
        />
      );
      break;
    case 'duel':
    case 'solo': {
      const s = screen;
      content = (
        <GameScreen
          key={gameKey}
          categoryId={s.categoryId}
          playerName={profile.name}
          playerUid={account.status === 'ready' ? account.user.uid : undefined}
          withBot={s.name === 'duel'}
          onQuit={home}
          onFinish={async (r) => {
            const win = r.me > r.bot;
            const isDuel = s.name === 'duel';
            const xp = r.me + (isDuel ? (win ? 50 : 10) : 5);
            updateProfile((p) => ({
              ...p,
              xp: p.xp + xp,
              played: p.played + 1,
              wins: p.wins + (isDuel && win ? 1 : 0),
              losses: p.losses + (isDuel && r.me < r.bot ? 1 : 0),
              bestByCategory: { ...p.bestByCategory, [s.categoryId]: Math.max(p.bestByCategory[s.categoryId] ?? 0, r.me) },
            }));
            await onGameFinished(); // pub plein écran de temps en temps
            setScreen(
              isDuel
                ? { name: 'duelResult', categoryId: s.categoryId, me: r.me, bot: r.bot, botName: r.botName, correct: r.correct, total: r.total }
                : { name: 'soloResult', categoryId: s.categoryId, score: r.me, correct: r.correct, total: r.total },
            );
          }}
        />
      );
      break;
    }
    case 'duelResult': {
      const win = screen.me > screen.bot;
      const draw = screen.me === screen.bot;
      content = (
        <ResultScreen
          title={draw ? 'Égalité !' : win ? 'Victoire ! 🎉' : 'Défaite 😢'}
          sound={draw ? 'correct' : win ? 'victory' : 'defeat'}
          subtitle={`${getCategory(screen.categoryId).emoji} ${getCategory(screen.categoryId).name}`}
          lines={[`${profile.name} : ${screen.me} pts`, `${screen.botName} : ${screen.bot} pts`, `${screen.correct}/${screen.total} bonnes réponses`]}
          xpGained={screen.me + (win ? 50 : 10)}
          celebrate={win}
          onBonusXp={addXp}
          onReplay={() => replay({ name: 'duel', categoryId: screen.categoryId })}
          onHome={home}
        />
      );
      break;
    }
    case 'soloResult':
      content = (
        <ResultScreen
          title={`${screen.score} pts`}
          subtitle={`${getCategory(screen.categoryId).emoji} ${getCategory(screen.categoryId).name}`}
          lines={[`${screen.correct}/${screen.total} bonnes réponses`]}
          xpGained={screen.score + 5}
          celebrate={screen.correct === screen.total}
          onBonusXp={addXp}
          onReplay={() => replay({ name: 'solo', categoryId: screen.categoryId })}
          onHome={home}
        />
      );
      break;
    case 'partySetup':
      content = <PartySetupScreen onBack={home} onStart={(players, categoryId) => replay({ name: 'party', players, categoryId })} />;
      break;
    case 'party':
      content = (
        <PartyScreen
          key={gameKey}
          players={screen.players}
          categoryId={screen.categoryId}
          onExit={async (finished) => {
            if (finished) await onGameFinished();
            home();
          }}
        />
      );
      break;
    case 'online':
      content = (
        <OnlineScreen
          key={gameKey}
          joinCode={screen.joinCode}
          startCreating={screen.startCreating}
          playerName={profile.name}
          onExit={home}
          onGameEnd={(score, rank, players) => {
            updateProfile((p) => ({
              ...p,
              xp: p.xp + score + (rank === 1 ? 50 : 10),
              played: p.played + 1,
              wins: p.wins + (rank === 1 && players > 1 ? 1 : 0),
              losses: p.losses + (rank > 1 ? 1 : 0),
            }));
            onGameFinished(); // pub éventuelle par-dessus le podium
          }}
        />
      );
      break;
    case 'ranked':
      content = (
        <RankedHubScreen
          profile={profile}
          onBack={home}
          onPlay={() => replay({ name: 'rankedMatch' })}
          onLeaderboard={() => setScreen({ name: 'leaderboard' })}
          blockedReason={account.status === 'offline' ? 'Connexion internet requise pour jouer en classé.' : undefined}
        />
      );
      break;
    case 'rankedMatch':
      content = (
        <RankedMatchScreen
          key={gameKey}
          profile={profile}
          onCancel={() => setScreen({ name: 'ranked' })}
          onFinish={async (r: RankedOutcome) => {
            const xpGain = Math.max(0, r.me) + (r.outcome === 'win' ? 50 : 10);
            updateProfile((p) => ({ ...p, xp: p.xp + xpGain, played: p.played + 1 }));
            if (account.status === 'ready') {
              // Résultat enregistré sur le serveur (le profil local suit automatiquement)
              try {
                const { before, after } = await recordRankedResult(account.user.uid, r);
                await onGameFinished();
                setScreen({ name: 'rankedResult', before, after, xpGained: xpGain, ...r });
              } catch (e: any) {
                await onGameFinished();
                setScreen({
                  xpGained: xpGain,
                  name: 'rankedResult',
                  before: profile.rp,
                  after: profile.rp,
                  ...r,
                  note: `Résultat non enregistré : ${e?.message ?? 'erreur réseau'}`,
                });
              }
              return;
            }
            // Mode sans serveur : classement local uniquement
            const before = profile.rp;
            const delta =
              r.outcome === 'draw'
                ? rpDelta(before, 0, 0, false)
                : r.outcome === 'win'
                  ? rpDelta(before, Math.max(r.me, r.opp + 1), r.opp, r.perfect)
                  : rpDelta(before, 0, 1, false);
            const after = Math.max(0, before + delta);
            updateProfile((p) => ({
              ...p,
              rp: after,
              bestRp: Math.max(p.bestRp, after),
              rankedWins: p.rankedWins + (r.outcome === 'win' ? 1 : 0),
              rankedLosses: p.rankedLosses + (r.outcome === 'loss' ? 1 : 0),
            }));
            await onGameFinished();
            setScreen({ name: 'rankedResult', before, after, xpGained: xpGain, ...r });
          }}
        />
      );
      break;
    case 'rankedResult':
      content = <RankedResultScreen {...screen} onBonusXp={addXp} onReplay={() => replay({ name: 'rankedMatch' })} onHome={home} />;
      break;
    case 'friends':
      content = <FriendsScreen onBack={home} onCreatePrivate={() => replay({ name: 'online', startCreating: true })} />;
      break;
    case 'leaderboard':
      content = <LeaderboardScreen account={account} onBack={home} />;
      break;
    case 'profile':
      content = (
        <ProfileScreen
          profile={profile}
          account={account}
          onBack={home}
          onSaveLocalName={(name) => updateProfile((p) => ({ ...p, name }))}
        />
      );
      break;
  }

  // Pas d'invitation qui s'affiche en pleine partie
  const inGame = ['duel', 'solo', 'rankedMatch', 'party', 'online'].includes(screen.name);

  return (
    <SafeAreaProvider>
      <SocialProvider uid={account.status === 'ready' ? account.user.uid : undefined} name={profile.name}>
        <SafeAreaView style={styles.root}>
          <Background />
          <StatusBar style="light" />
          <ScreenTransition screenKey={screen.name}>{content}</ScreenTransition>
          {!inGame ? <InviteBanner onJoin={(inv) => replay({ name: 'online', joinCode: inv.code })} /> : null}
        </SafeAreaView>
      </SocialProvider>
    </SafeAreaProvider>
  );
}

/** Accueil + pastille d'amis (demandes et invitations en attente). */
function HomeSocial(props: Omit<React.ComponentProps<typeof HomeScreen>, 'friendsBadge' | 'myUid'>) {
  const social = useSocial();
  return <HomeScreen {...props} friendsBadge={social.requests.length + social.invites.length} myUid={social.myUid} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  desktop: { flex: 1, backgroundColor: '#03060F', alignItems: 'center' },
  desktopColumn: {
    width: APP_SIZE.width,
    flex: 1,
    overflow: 'hidden',
    backgroundColor: colors.bg,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    boxShadow: '0 0 80px rgba(245,184,46,0.08)',
  },
});
