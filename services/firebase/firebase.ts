import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, initializeFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

/**
 * The Firebase web config, from the project's `.env` (see `.env.example`). None of these values
 * is secret: access is decided by the rules in `firestore.rules`.
 */
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

/** Why the app can't reach Firebase, or null when the config is complete. */
export const firebaseConfigError: string | null =
  config.apiKey && config.projectId && config.appId
    ? null
    : 'Firebase settings are missing. Copy .env.example to .env and fill in your Firebase project.';

export function firebaseApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(config);
}

let auth: Auth | null = null;
export function firebaseAuth(): Auth {
  if (auth) return auth;
  const app = firebaseApp();
  if (Platform.OS === 'web') {
    auth = getAuth(app);
  } else {
    // The phone version of the auth library keeps the login in AsyncStorage. It isn't in the
    // package's TypeScript types, so it is read by name.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('@firebase/auth') as {
      initializeAuth: (app: FirebaseApp, deps: { persistence: unknown }) => Auth;
      getReactNativePersistence: (storage: unknown) => unknown;
    };
    auth = rn.initializeAuth(app, { persistence: rn.getReactNativePersistence(AsyncStorage) });
  }
  return auth;
}

let firestore: Firestore | null = null;
export function firestoreDb(): Firestore {
  // React Native has no IndexedDB, and some networks block Firestore's streaming connection: long
  // polling is the setting that works everywhere.
  firestore ??= initializeFirestore(firebaseApp(), { experimentalAutoDetectLongPolling: true });
  return firestore;
}
