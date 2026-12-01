import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  type Persistence,
  type Auth,
} from 'firebase/auth';
import * as FirebaseAuth from 'firebase/auth';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const mockMode = process.env.EXPO_PUBLIC_API_MODE !== 'real';
const firebaseAuthEnabled = !mockMode || process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase';
let firebaseAuth: Auth | undefined;
// Firebase exposes this on its React Native runtime entry; TypeScript's default
// condition resolves the web declarations, so the platform-only export needs a type bridge.
const getNativePersistence = (FirebaseAuth as typeof FirebaseAuth & {
  getReactNativePersistence(storage: typeof AsyncStorage): Persistence;
}).getReactNativePersistence;

if (firebaseAuthEnabled) {
  if (Object.values(firebaseConfig).some((value) => !value)) {
    throw new Error('Firebase configuration is required when Firebase authentication is enabled.');
  }
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  if (Platform.OS === 'web') {
    firebaseAuth = getAuth(app);
  } else {
    try {
      firebaseAuth = initializeAuth(app, {
        persistence: getNativePersistence(AsyncStorage),
      });
    } catch {
      firebaseAuth = getAuth(app);
    }
  }
}

export { firebaseAuth, firebaseAuthEnabled };
