import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import mobileAds, {
  AdEventType,
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  MaxAdContentRating,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';
import { requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { INTERSTITIAL_EVERY_N_GAMES, MIN_SECONDS_BETWEEN_FULLSCREEN_ADS, REAL_AD_UNITS, USE_TEST_ADS } from './adConfig';

const real = Platform.OS === 'ios' ? REAL_AD_UNITS.ios : REAL_AD_UNITS.android;
const UNITS = USE_TEST_ADS
  ? { interstitial: TestIds.INTERSTITIAL, rewarded: TestIds.REWARDED, banner: TestIds.ADAPTIVE_BANNER }
  : real;

/* ---------- État partagé ---------- */

let canRequestAds = false;
let privacyRequired = false;
let started = false;
let gamesSinceAd = 0;
let lastFullscreenAt = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

let interstitial: InterstitialAd | null = null;
let interstitialLoaded = false;
let rewarded: RewardedAd | null = null;
let rewardedLoaded = false;

/* ---------- Démarrage : consentement (RGPD), suivi iOS, puis initialisation ---------- */

/** À appeler une fois au lancement. Affiche le formulaire de consentement si la loi l'exige. */
export async function initAds(): Promise<void> {
  if (started) return;
  started = true;
  try {
    const info = await AdsConsent.gatherConsent();
    canRequestAds = info.canRequestAds;
    privacyRequired = info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    // Pas de réseau ou formulaire indisponible : on garde la dernière décision connue
    try {
      const info = await AdsConsent.getConsentInfo();
      canRequestAds = info.canRequestAds;
    } catch {
      canRequestAds = false;
    }
  }
  if (Platform.OS === 'ios') {
    // Fenêtre Apple « Autoriser le suivi ? » : en cas de refus, les pubs ne sont pas personnalisées
    await requestTrackingPermissionsAsync().catch(() => {});
  }
  if (!canRequestAds) return notify();
  await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.PG });
  await mobileAds().initialize();
  loadInterstitial();
  loadRewarded();
  notify();
}

function loadInterstitial() {
  interstitial = InterstitialAd.createForAdRequest(UNITS.interstitial);
  interstitialLoaded = false;
  interstitial.addAdEventListener(AdEventType.LOADED, () => {
    interstitialLoaded = true;
  });
  interstitial.addAdEventListener(AdEventType.ERROR, () => {
    interstitialLoaded = false;
    setTimeout(loadInterstitial, 60_000); // nouvel essai plus tard
  });
  interstitial.load();
}

function loadRewarded() {
  rewarded = RewardedAd.createForAdRequest(UNITS.rewarded);
  rewardedLoaded = false;
  rewarded.addAdEventListener(RewardedAdEventType.LOADED, () => {
    rewardedLoaded = true;
    notify();
  });
  rewarded.addAdEventListener(AdEventType.ERROR, () => {
    rewardedLoaded = false;
    notify();
    setTimeout(loadRewarded, 60_000);
  });
  rewarded.load();
}

/* ---------- Pub entre deux parties ---------- */

/**
 * À appeler quand une partie se termine, avant l'écran de résultat.
 * Affiche une pub plein écran toutes les N parties ; la promesse se résout quand elle est fermée.
 */
export function onGameFinished(): Promise<void> {
  gamesSinceAd++;
  const tooSoon = Date.now() - lastFullscreenAt < MIN_SECONDS_BETWEEN_FULLSCREEN_ADS * 1000;
  if (!canRequestAds || !interstitial || !interstitialLoaded || gamesSinceAd < INTERSTITIAL_EVERY_N_GAMES || tooSoon) {
    return Promise.resolve();
  }
  const ad = interstitial;
  return new Promise((resolve) => {
    const done = () => {
      unsubClose();
      unsubErr();
      loadInterstitial();
      resolve();
    };
    const unsubClose = ad.addAdEventListener(AdEventType.CLOSED, done);
    const unsubErr = ad.addAdEventListener(AdEventType.ERROR, done);
    gamesSinceAd = 0;
    lastFullscreenAt = Date.now();
    ad.show().catch(done);
  });
}

/* ---------- Pub récompensée ---------- */

export function isRewardedReady() {
  return canRequestAds && rewardedLoaded;
}

/** Affiche la pub récompensée. Renvoie true si le joueur l'a regardée jusqu'au bout. */
export function showRewarded(): Promise<boolean> {
  if (!rewarded || !rewardedLoaded) return Promise.resolve(false);
  const ad = rewarded;
  rewardedLoaded = false;
  notify();
  return new Promise((resolve) => {
    let earned = false;
    const unsubReward = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
      earned = true;
    });
    const finish = () => {
      unsubReward();
      unsubClose();
      unsubErr();
      lastFullscreenAt = Date.now();
      loadRewarded();
      resolve(earned);
    };
    const unsubClose = ad.addAdEventListener(AdEventType.CLOSED, finish);
    const unsubErr = ad.addAdEventListener(AdEventType.ERROR, finish);
    ad.show().catch(finish);
  });
}

/* ---------- Choix de confidentialité (obligatoire en Europe) ---------- */

export function privacyOptionsRequired() {
  return privacyRequired;
}

/** Rouvre le formulaire de consentement pour que le joueur modifie ses choix. */
export async function openPrivacyOptions(): Promise<void> {
  const info = await AdsConsent.showPrivacyOptionsForm();
  canRequestAds = info.canRequestAds;
  notify();
}

/* ---------- Hooks React ---------- */

/** Se met à jour quand l'état des pubs change (consentement, pub récompensée prête…). */
export function useAdsState() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((t) => t + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { canRequestAds, rewardedReady: isRewardedReady(), privacyRequired };
}

/** Bannière discrète (accueil uniquement, jamais pendant une question). */
export function AdBanner() {
  const { canRequestAds: ok } = useAdsState();
  if (!ok) return null;
  return React.createElement(
    View,
    { style: { alignItems: 'center', paddingTop: 4 } },
    React.createElement(BannerAd, { unitId: UNITS.banner, size: BannerAdSize.ANCHORED_ADAPTIVE_BANNER }),
  );
}
