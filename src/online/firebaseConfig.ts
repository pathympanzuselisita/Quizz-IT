/**
 * Configuration du projet Firebase « Quizz It » (quizz-it-bf29f).
 * Console Firebase → Paramètres du projet → Vos applications → Application Web (</>) → "Configuration".
 * (Ces valeurs ne sont pas secrètes : la sécurité vient des règles de la base, voir database.rules.json.)
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyB_1WCPJueCu5QdbUDiahbyHDFj96NRLEE',
  authDomain: 'quizz-it-bf29f.firebaseapp.com',
  databaseURL: 'https://quizz-it-bf29f-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'quizz-it-bf29f',
  storageBucket: 'quizz-it-bf29f.firebasestorage.app',
  messagingSenderId: '410139134699',
  appId: '1:410139134699:web:de305b3f62a874b20b4cae',
};

/**
 * Pour tester en local avec l'émulateur Firebase, lance l'app avec :
 *   EXPO_PUBLIC_FIREBASE_EMULATOR=<ip-de-ton-pc> npx expo start
 */
export const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR;

export const isConfigured = !!emulatorHost || !firebaseConfig.apiKey.startsWith('REMPLACE');
