'use client';
import {
  Auth,
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  UserCredential,
  signInWithCredential
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

/** Initiate anonymous sign-in. Returns a promise for error handling. */
export function initiateAnonymousSignIn(authInstance: Auth): Promise<UserCredential> {
  return signInAnonymously(authInstance);
}

/** Initiate email/password sign-up with optional display name. Returns a promise. */
export function initiateEmailSignUp(authInstance: Auth, email: string, password: string, displayName?: string): Promise<UserCredential> {
  return createUserWithEmailAndPassword(authInstance, email, password)
    .then(async (userCredential) => {
      if (displayName) {
        await updateProfile(userCredential.user, { displayName });
      }
      return userCredential;
    });
}

/** Initiate email/password sign-in. Returns a promise. */
export function initiateEmailSignIn(authInstance: Auth, email: string, password: string): Promise<UserCredential> {
  return signInWithEmailAndPassword(authInstance, email, password);
}

/** Initiate Google sign-in with account selection prompt. */
export async function initiateGoogleSignIn(authInstance: Auth): Promise<UserCredential> {
  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle({ useCredentialManager: false });
    const idToken = result.credential?.idToken;
    if (!idToken) throw new Error('Login Google sem token. Tente de novo.');
    return signInWithCredential(authInstance, GoogleAuthProvider.credential(idToken));
  }
  const provider = new GoogleAuthProvider();
  // Força a escolha da conta em vez de logar direto
  provider.setCustomParameters({
    prompt: 'select_account'
  });
  return signInWithPopup(authInstance, provider);
}

/** Initiate sign-out. Returns a promise. */
export async function initiateSignOut(authInstance: Auth): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => undefined);
  }
  return signOut(authInstance);
}

/** Initiate password reset email. Returns a promise. */
export function initiatePasswordReset(authInstance: Auth, email: string): Promise<void> {
  return sendPasswordResetEmail(authInstance, email);
}
