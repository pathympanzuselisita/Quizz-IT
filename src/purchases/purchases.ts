/**
 * Version web (et types) : les achats intégrés n'existent que sur Android et iOS.
 * Sur téléphone, c'est purchases.native.ts qui est utilisé.
 */
import type { BuyResult, PurchasesState } from './purchasesCore';

// Mode démo (captures d'écran web uniquement) : EXPO_PUBLIC_DEMO_STORE=1 affiche la carte d'achat avec un prix fictif.
const DEMO = process.env.EXPO_PUBLIC_DEMO_STORE === '1';
const state: PurchasesState = { available: DEMO, price: DEMO ? '2,99 €' : null, adsRemoved: false, pending: false };

export async function initPurchases(): Promise<void> {}
export async function buyRemoveAds(): Promise<BuyResult> {
  return 'unavailable';
}
export async function restoreRemoveAds(): Promise<boolean> {
  return false;
}
export function isAdsRemoved() {
  return false;
}
export function subscribePurchases(_l: () => void) {
  return () => {};
}
export function usePurchases(): PurchasesState {
  return state;
}
