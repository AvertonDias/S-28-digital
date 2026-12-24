'use client';

import {
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  CollectionReference,
  DocumentReference,
  SetOptions,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

function handleWriteError(
  error: any,
  context: {
    path: string;
    operation: 'create' | 'update' | 'delete' | 'write';
    requestResourceData?: any;
  }
) {
  console.error(`Erro ao gravar no Firestore (${context.operation} em ${context.path}):`, error);
  errorEmitter.emit(
    'permission-error',
    new FirestorePermissionError({
      ...context,
      code: typeof error?.code === 'string' ? error.code : 'unknown',
      originalMessage: typeof error?.message === 'string' ? error.message : undefined,
    })
  );
}

/**
 * Executa setDoc sem bloquear a UI, mas preserva o erro real no console,
 * emite notificação global para toast e retorna boolean indicando sucesso.
 */
export function setDocumentNonBlocking(docRef: DocumentReference, data: any, options: SetOptions): Promise<boolean> {   return setDoc(docRef, data, options)     .then(() => true)     .catch((error) => {       console.warn(`Sincronizacao opcional nao aplicada em ${docRef.path}:`, error?.code || error);       return false;     }); }  export function setDocumentNonBlocking(docRef: DocumentReference, data: any, options: SetOptions): Promise<boolean> {
  return setDoc(docRef, data, options)
    .then(() => true)
    .catch((error) => {
      handleWriteError(error, {
        path: docRef.path,
        operation: 'write',
        requestResourceData: data,
      });
      return false;
    });
}

/**
 * Executa addDoc sem bloquear a UI, notifica falhas ao listener global e retorna a referência ou null.
 */
export function addDocumentNonBlocking(colRef: CollectionReference, data: any) {
  return addDoc(colRef, data).catch((error) => {
    handleWriteError(error, {
      path: colRef.path,
      operation: 'create',
      requestResourceData: data,
    });
    return null;
  });
}

/**
 * Executa updateDoc sem bloquear a UI, notifica falhas ao listener global e retorna boolean.
 */
export function updateDocumentNonBlocking(docRef: DocumentReference, data: any): Promise<boolean> {
  return updateDoc(docRef, data)
    .then(() => true)
    .catch((error) => {
      handleWriteError(error, {
        path: docRef.path,
        operation: 'update',
        requestResourceData: data,
      });
      return false;
    });
}

/**
 * Executa deleteDoc sem bloquear a UI, notifica falhas ao listener global e retorna boolean.
 */
export function deleteDocumentNonBlocking(docRef: DocumentReference): Promise<boolean> {
  return deleteDoc(docRef)
    .then(() => true)
    .catch((error) => {
      handleWriteError(error, {
        path: docRef.path,
        operation: 'delete',
      });
      return false;
    });
}
/**
 * Gravação opcional (best-effort): nunca emite toast. Usada para sincronizações
 * que dependem de regras do Firestore ainda não publicadas; se as regras
 * atuais negarem, apenas registra no console e retorna false.
 */
export function setDocumentBestEffort(docRef: DocumentReference, data: any, options: SetOptions): Promise<boolean> {
  return setDoc(docRef, data, options)
    .then(() => true)
    .catch((error) => {
      console.warn('Sincronizacao opcional nao aplicada em ' + docRef.path + ':', error?.code || error);
      return false;
    });
}
