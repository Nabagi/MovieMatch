import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
// getReactNativePersistence is exported by the "react-native" build of
// firebase/auth (Metro resolves it via the package "exports" condition).
// The public type bundle omits it, hence the ts-expect-error below.
import {
  initializeAuth,
  getAuth,
  // @ts-expect-error react-native-only export, present at runtime in RN bundle
  getReactNativePersistence,
  type Auth,
} from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Public client config — identical to the web app so mobile + web share the
// same realtime rooms and accounts. Secured by Firebase database rules.
export const FB_CONFIG = {
  apiKey: 'AIzaSyCHvQFCWVQ-sJR4rIXoWt3Id1qjcUL5DWI',
  authDomain: 'moviematch-ff115.firebaseapp.com',
  databaseURL: 'https://moviematch-ff115-default-rtdb.firebaseio.com',
  projectId: 'moviematch-ff115',
  storageBucket: 'moviematch-ff115.firebasestorage.app',
  messagingSenderId: '222388949042',
  appId: '1:222388949042:web:61dd612c9553af9d5bac2b',
  measurementId: 'G-YEEMMHWPNG',
};

let app: FirebaseApp;
let auth: Auth;
let db: Database;

export function getFirebase() {
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(FB_CONFIG);
    try {
      auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    } catch {
      // initializeAuth throws if already initialized (e.g. fast refresh).
      auth = getAuth(app);
    }
    db = getDatabase(app);
  }
  return { app, auth, db };
}
