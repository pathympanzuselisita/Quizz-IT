/**
 * Logique de l'achat « Supprimer les pubs », indépendante de la boutique.
 * Le branchement réel (Google Play / App Store via expo-iap) est dans purchases.native.ts ;
 * cette séparation permet de tester la logique sans téléphone.
 */

export type StorePurchase = { productId: string; purchaseState: 'pending' | 'purchased' | 'unknown' };

export interface StoreApi<P extends StorePurchase = StorePurchase> {
  connect(): Promise<void>;
  fetchPrice(sku: string): Promise<string | null>;
  ownedPurchases(): Promise<P[]>;
  requestPurchase(sku: string): Promise<void>;
  finish(purchase: P): Promise<void>;
  restore(): Promise<void>;
  onPurchase(cb: (p: P) => void): () => void;
  onError(cb: (e: unknown) => void): () => void;
  isCancel(e: unknown): boolean;
}

export interface KeyValue {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export type PurchasesState = {
  /** La boutique répond et le produit existe : on peut proposer l'achat. */
  available: boolean;
  /** Prix localisé affiché par la boutique, ex. « 2,99 € ». */
  price: string | null;
  adsRemoved: boolean;
  /** Achat en attente de paiement (Android : paiement en espèces, validation parentale…). */
  pending: boolean;
};

export type BuyResult = 'purchased' | 'pending' | 'cancelled' | 'unavailable' | { error: string };

const STORAGE_KEY = 'quizzit.adsRemoved.v1';

export function createPurchases<P extends StorePurchase>(store: StoreApi<P>, storage: KeyValue, sku: string) {
  const state: PurchasesState = { available: false, price: null, adsRemoved: false, pending: false };
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  let waiting: ((r: BuyResult) => void) | null = null;
  let started: Promise<void> | null = null;

  const grant = async () => {
    if (!state.adsRemoved) {
      state.adsRemoved = true;
      await storage.set(STORAGE_KEY, '1').catch(() => {});
    }
    state.pending = false;
    notify();
  };

  const handlePurchase = async (p: P) => {
    if (p.productId !== sku) return;
    if (p.purchaseState === 'purchased') {
      await grant();
      // Achat définitif : on confirme à la boutique (sinon Google rembourse au bout de 3 jours)
      await store.finish(p).catch(() => {});
      waiting?.('purchased');
      waiting = null;
    } else if (p.purchaseState === 'pending') {
      state.pending = true;
      notify();
      waiting?.('pending');
      waiting = null;
    }
  };

  /** À appeler au lancement : relit l'achat mémorisé, puis vérifie auprès de la boutique. */
  function init(): Promise<void> {
    if (started) return started;
    started = (async () => {
      // 1. Ce qui est mémorisé sur le téléphone (fonctionne hors ligne)
      if ((await storage.get(STORAGE_KEY).catch(() => null)) === '1') {
        state.adsRemoved = true;
        notify();
      }
      // 2. La boutique
      try {
        await store.connect();
        store.onPurchase((p) => {
          handlePurchase(p);
        });
        store.onError((e) => {
          if (!waiting) return;
          waiting(store.isCancel(e) ? 'cancelled' : { error: e instanceof Error ? e.message : 'Erreur de la boutique' });
          waiting = null;
        });
        state.price = await store.fetchPrice(sku);
        state.available = state.price !== null;
        notify();
        // 3. Achat déjà fait (autre téléphone, réinstallation…) : restauré en silence
        for (const p of await store.ownedPurchases()) await handlePurchase(p);
      } catch {
        // Boutique injoignable : on garde l'état mémorisé
      }
    })();
    return started;
  }

  function buy(): Promise<BuyResult> {
    if (state.adsRemoved) return Promise.resolve('purchased');
    if (!state.available) return Promise.resolve('unavailable');
    return new Promise<BuyResult>((resolve) => {
      waiting = resolve;
      store.requestPurchase(sku).catch((e) => {
        if (waiting !== resolve) return;
        waiting = null;
        resolve(store.isCancel(e) ? 'cancelled' : { error: e instanceof Error ? e.message : 'Erreur de la boutique' });
      });
    });
  }

  /** Bouton « Restaurer mes achats » (obligatoire sur l'App Store). */
  async function restore(): Promise<boolean> {
    try {
      await store.restore();
      for (const p of await store.ownedPurchases()) await handlePurchase(p);
    } catch {
      // ignoré : on renvoie simplement l'état actuel
    }
    return state.adsRemoved;
  }

  return {
    init,
    buy,
    restore,
    getState: () => ({ ...state }),
    isAdsRemoved: () => state.adsRemoved,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
