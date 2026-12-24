'use client';

import { useEffect, useRef } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';

/**
 * Componente que escuta eventos globais de erro no Firestore,
 * registra no console e exibe toast visível ao usuário sem derrubar a aplicação.
 */
export function FirebaseErrorListener() {
  const { toast } = useToast();
  const lastToastAtRef = useRef<number>(0);

  useEffect(() => {
    const handleError = (error: FirestorePermissionError) => {
      console.error('Erro de permissão/gravação no Firestore:', error);

      const now = Date.now();
      if (now - lastToastAtRef.current < 2500) {
        return;
      }
      lastToastAtRef.current = now;

      const isPermissionDenied = error.code === 'permission-denied';
      toast({
        variant: 'destructive',
        title: isPermissionDenied
          ? 'Sem permissão para esta operação'
          : 'Erro ao salvar dados no servidor',
        description: isPermissionDenied
          ? 'O servidor bloqueou esta alteração (permission-denied). Se você atua como ajudante, verifique se o convite continua válido ou peça um novo link ao responsável.'
          : 'Não foi possível sincronizar a alteração com o Firestore. Verifique sua conexão e tente novamente.',
        duration: 7000,
      });
    };

    errorEmitter.on('permission-error', handleError);

    return () => {
      errorEmitter.off('permission-error', handleError);
    };
  }, [toast]);

  return null;
}
