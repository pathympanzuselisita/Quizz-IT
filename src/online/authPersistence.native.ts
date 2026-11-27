import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Persistence } from 'firebase/auth';
// Sur iOS/Android, Metro charge la version "react-native" de Firebase Auth qui fournit cette fonction.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getReactNativePersistence } = require('firebase/auth') as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
};

/** La session reste ouverte entre deux lancements de l'app. */
export const authPersistence: Persistence = getReactNativePersistence(AsyncStorage);
