// Test de la logique d'achat « Supprimer les pubs » avec une fausse boutique : npm run test:achats
import { createPurchases, StorePurchase, StoreApi } from '../src/purchases/purchasesCore';
const SKU = 'quizzit_remove_ads';
let ok = 0, ko = 0;
const check = (label: string, cond: boolean) => { cond ? ok++ : ko++; console.log(cond ? 'OK  ' : 'FAIL', label); };
function fakeStore(opts: { owned?: StorePurchase[]; behaviour?: 'buy' | 'cancel' | 'pending' | 'error'; offline?: boolean; price?: string | null }) {
  let onP: (p: StorePurchase) => void = () => {}; let onE: (e: unknown) => void = () => {};
  const finished: StorePurchase[] = []; const owned = [...(opts.owned ?? [])];
  const store: StoreApi = {
    async connect() { if (opts.offline) throw new Error('offline'); },
    async fetchPrice() { return opts.price === undefined ? '2,99 €' : opts.price; },
    async ownedPurchases() { return owned; },
    async requestPurchase(sku) {
      setTimeout(() => {
        if (opts.behaviour === 'buy') { const p = { productId: sku, purchaseState: 'purchased' as const }; owned.push(p); onP(p); }
        else if (opts.behaviour === 'pending') onP({ productId: sku, purchaseState: 'pending' });
        else if (opts.behaviour === 'cancel') onE({ code: 'user-cancelled' });
        else onE(new Error('Carte refusée'));
      }, 10);
    },
    async finish(p) { finished.push(p); },
    async restore() {},
    onPurchase(cb) { onP = cb; return () => {}; },
    onError(cb) { onE = cb; return () => {}; },
    isCancel: (e: any) => e?.code === 'user-cancelled',
  };
  return { store, finished };
}
const mem = () => { const m = new Map<string, string>(); return { get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: string) => { m.set(k, v); }, m }; };
(async () => {
  // 1. Achat réussi
  let kv = mem(); let f = fakeStore({ behaviour: 'buy' }); let p = createPurchases(f.store, kv, SKU);
  await p.init();
  check('produit disponible avec son prix', p.getState().available && p.getState().price === '2,99 €');
  check('pubs actives avant achat', !p.isAdsRemoved());
  check('achat → "purchased"', (await p.buy()) === 'purchased');
  check('pubs supprimées après achat', p.isAdsRemoved());
  check('transaction confirmée à la boutique (sinon remboursement Google)', f.finished.length === 1);
  check('achat mémorisé sur le téléphone', kv.m.get('quizzit.adsRemoved.v1') === '1');
  // 2. Relance de l'app hors ligne : l'achat reste
  let p2 = createPurchases(fakeStore({ offline: true }).store, kv, SKU); await p2.init();
  check('relance hors ligne : toujours sans pubs', p2.isAdsRemoved());
  // 3. Annulation
  kv = mem(); p = createPurchases(fakeStore({ behaviour: 'cancel' }).store, kv, SKU); await p.init();
  check('annulation → "cancelled", pubs conservées', (await p.buy()) === 'cancelled' && !p.isAdsRemoved());
  // 4. Erreur
  p = createPurchases(fakeStore({ behaviour: 'error' }).store, mem(), SKU); await p.init();
  const r = await p.buy(); check('erreur de paiement → message', typeof r === 'object' && r.error === 'Carte refusée' && !p.isAdsRemoved());
  // 5. Paiement en attente (Android)
  p = createPurchases(fakeStore({ behaviour: 'pending' }).store, mem(), SKU); await p.init();
  check('paiement en attente → "pending", pubs pas encore retirées', (await p.buy()) === 'pending' && p.getState().pending && !p.isAdsRemoved());
  // 6. Nouveau téléphone : achat déjà possédé restauré automatiquement au lancement
  f = fakeStore({ owned: [{ productId: SKU, purchaseState: 'purchased' }] }); p = createPurchases(f.store, mem(), SKU); await p.init();
  check('nouveau téléphone : restauré automatiquement', p.isAdsRemoved());
  // 7. Restaurer mes achats sans rien avoir acheté
  p = createPurchases(fakeStore({}).store, mem(), SKU); await p.init();
  check('restaurer sans achat → false', (await p.restore()) === false);
  // 8. Produit pas encore créé dans la console
  p = createPurchases(fakeStore({ price: null }).store, mem(), SKU); await p.init();
  check('produit absent → bouton masqué, achat "unavailable"', !p.getState().available && (await p.buy()) === 'unavailable');
  // 9. Achat d'un autre produit ignoré
  f = fakeStore({ owned: [{ productId: 'autre', purchaseState: 'purchased' }] }); p = createPurchases(f.store, mem(), SKU); await p.init();
  check('autre produit ignoré', !p.isAdsRemoved());
  console.log(`\n${ok} OK, ${ko} échec(s)`);
})();
