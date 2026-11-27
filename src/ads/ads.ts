/**
 * Version web (et types) du module de publicités : AdMob n'existe que sur Android et iOS,
 * donc ici tout est désactivé. Sur téléphone, c'est ads.native.ts qui est utilisé.
 */
export async function initAds(): Promise<void> {}
export function onGameFinished(): Promise<void> {
  return Promise.resolve();
}
export function isRewardedReady() {
  return false;
}
export function showRewarded(): Promise<boolean> {
  return Promise.resolve(false);
}
export function privacyOptionsRequired() {
  return false;
}
export async function openPrivacyOptions(): Promise<void> {}
// Mode démo (captures d'écran web uniquement) : affiche le bouton de vidéo bonus.
const DEMO = process.env.EXPO_PUBLIC_DEMO_STORE === '1';
export function useAdsState() {
  return { canRequestAds: false, rewardedReady: DEMO, privacyRequired: false };
}
