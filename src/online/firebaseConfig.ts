/**
 * ⚙️ À REMPLIR : colle ici la configuration de TON projet Firebase.
 * Console Firebase → Paramètres du projet → Vos applications → Application Web (</>) → "Configuration".
 * (Ces valeurs ne sont pas secrètes : la sécurité vient des règles de la base, voir database.rules.json.)
 */
export const firebaseConfig = {
  apiKey: 'REMPLACE_MOI',
  authDomain: 'REMPLACE_MOI.firebaseapp.com',
  databaseURL: 'https://REMPLACE_MOI-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'REMPLACE_MOI',
  appId: 'REMPLACE_MOI',
};

/**
 * Pour tester en local avec l'émulateur Firebase, lance l'app avec :
 *   EXPO_PUBLIC_FIREBASE_EMULATOR=<ip-de-ton-pc> npx expo start
 */
export const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR;

export const isConfigured = !!emulatorHost || !firebaseConfig.apiKey.startsWith('REMPLACE');
