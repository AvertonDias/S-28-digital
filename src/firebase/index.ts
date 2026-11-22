'use client';

import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  Firestore,
} from 'firebase/firestore';

let cachedSdks: { firebaseApp: FirebaseApp; auth: Auth; firestore: Firestore } | null = null;

function resolveFirebaseConfig() {
  const envConfig =
    typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_FIREBASE_CONFIG
      ? process.env.NEXT_PUBLIC_FIREBASE_CONFIG
      : undefined;

  if (envConfig) {
    try {
      return JSON.parse(envConfig);
    } catch {
      return firebaseConfig;
    }
  }
  return firebaseConfig;
}

// Função de inicialização robusta para evitar erros de "no-options" e reinicialização
export function initializeFirebase() {
  if (cachedSdks) return cachedSdks;

  const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(resolveFirebaseConfig());
  return getSdks(firebaseApp);
}

export function getSdks(firebaseApp: FirebaseApp) {
  if (cachedSdks && cachedSdks.firebaseApp === firebaseApp) {
    return cachedSdks;
  }

  let firestoreInstance: Firestore;
  try {
    firestoreInstance = initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    firestoreInstance = getFirestore(firebaseApp);
  }

  cachedSdks = {
    firebaseApp,
    auth: getAuth(firebaseApp),
    firestore: firestoreInstance,
  };

  return cachedSdks;
}

export * from './provider';
export * from './client-provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './non-blocking-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';
