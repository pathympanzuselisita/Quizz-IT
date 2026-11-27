import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  isUserCancelledError,
  Purchase,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  restorePurchases,
} from 'expo-iap';
import { createPurchases, StoreApi } from './purchasesCore';
import { REMOVE_ADS_SKU } from './purchasesConfig';

// Branchement réel sur Google Play / App Store
const store: StoreApi<Purchase> = {
  async connect() {
    await initConnection();
  },
  async fetchPrice(sku) {
    const products = (await fetchProducts({ skus: [sku], type: 'in-app' })) ?? [];
    const p = (products as { id?: string; displayPrice?: string }[]).find((x) => x.id === sku) ?? products[0];
    return (p as { displayPrice?: string } | undefined)?.displayPrice ?? null;
  },
  async ownedPurchases() {
    return (await getAvailablePurchases()) ?? [];
  },
  async requestPurchase(sku) {
    await requestPurchase({ request: { apple: { sku }, google: { skus: [sku] } }, type: 'in-app' });
  },
  async finish(purchase) {
    await finishTransaction({ purchase, isConsumable: false });
  },
  async restore() {
    await restorePurchases();
  },
  onPurchase(cb) {
    const sub = purchaseUpdatedListener(cb);
    return () => sub.remove();
  },
  onError(cb) {
    const sub = purchaseErrorListener(cb);
    return () => sub.remove();
  },
  isCancel: (e) => isUserCancelledError(e),
};

const storage = {
  get: (k: string) => AsyncStorage.getItem(k),
  set: (k: string, v: string) => AsyncStorage.setItem(k, v),
};

const purchases = createPurchases(store, storage, REMOVE_ADS_SKU);

export const initPurchases = purchases.init;
export const buyRemoveAds = purchases.buy;
export const restoreRemoveAds = purchases.restore;
export const isAdsRemoved = purchases.isAdsRemoved;
export const subscribePurchases = purchases.subscribe;

export function usePurchases() {
  const [state, setState] = useState(purchases.getState());
  useEffect(() => purchases.subscribe(() => setState(purchases.getState())), []);
  return state;
}
