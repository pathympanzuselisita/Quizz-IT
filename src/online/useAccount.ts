import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { CloudUser, ensureSignedIn, onAccountChange, pguLoginInProgress, startPguLogin, subscribeUser } from './account';
import { isConfigured } from './firebaseConfig';
import { cleanupAbandonedRooms } from './room';

export type AccountState =
  | { status: 'off' } // Firebase non configuré : tout reste local
  | { status: 'loading' }
  | { status: 'offline' } // pas de connexion : on joue quand même
  | { status: 'needsName'; user: User }
  | { status: 'ready'; user: User; cloud: CloudUser };

const OFFLINE_AFTER_MS = 8000;

/** Suit la session du joueur et son profil serveur en temps réel. */
export function useAccount(): AccountState {
  const [state, setState] = useState<AccountState>(isConfigured ? { status: 'loading' } : { status: 'off' });

  useEffect(() => {
    if (!isConfigured) return;
    let unsubUser: (() => void) | null = null;
    let resolved = false;
    const timer = setTimeout(() => {
      if (!resolved) setState({ status: 'offline' });
    }, OFFLINE_AFTER_MS);

    startPguLogin(); // web : arrivée depuis le launcher PGU avec un badge (#pgu=…)
    const unsubAuth = onAccountChange((user) => {
      unsubUser?.();
      unsubUser = null;
      if (!user) {
        // Première ouverture (ou déconnexion) : compte invité automatique,
        // sauf si une connexion PGU est en cours (elle ouvrira la session elle-même)
        const pending = pguLoginInProgress();
        if (pending) { pending.then(() => ensureSignedIn()).catch(() => setState({ status: 'offline' })); return; }
        ensureSignedIn().catch(() => setState({ status: 'offline' }));
        return;
      }
      cleanupAbandonedRooms(); // petit ménage à l'ouverture de l'app
      unsubUser = subscribeUser(user.uid, (cloud) => {
        resolved = true;
        setState(cloud ? { status: 'ready', user, cloud } : { status: 'needsName', user });
      });
    });

    return () => {
      clearTimeout(timer);
      unsubAuth();
      unsubUser?.();
    };
  }, []);

  return state;
}
