import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, initializeAuth, onAuthStateChanged, User } from 'firebase/auth';
import { connectDatabaseEmulator, Database, getDatabase } from 'firebase/database';
import { authPersistence } from './authPersistence';
import { emulatorHost, firebaseConfig } from './firebaseConfig';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Database | null = null;

export function services() {
  if (!app) {
    const cfg = emulatorHost
      ? { ...firebaseConfig, apiKey: 'demo-key', projectId: 'demo-quizzit', databaseURL: `http://${emulatorHost}:9000?ns=demo-quizzit` }
      : firebaseConfig;
    app = getApps()[0] ?? initializeApp(cfg);
    auth = initializeAuth(app, { persistence: authPersistence });
    db = getDatabase(app);
    if (emulatorHost) {
      connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
      connectDatabaseEmulator(db, emulatorHost, 9000);
    }
  }
  return { auth: auth!, db: db! };
}

/** Attend que Firebase ait restauré la session enregistrée (ou constaté qu'il n'y en a pas). */
export function waitForAuth(): Promise<User | null> {
  const { auth } = services();
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (u) => {
      unsub();
      resolve(u);
    });
  });
}
