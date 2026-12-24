'use client';

import { useEffect, useRef } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { isStrongInviteToken } from '@/lib/invite-token';
import { claimInviteWithTransaction } from '@/lib/invite-claim';

export function PendingInviteProcessor() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const processingRef = useRef<boolean>(false);

  useEffect(() => {
    async function processInvite() {
      if (isUserLoading || !user || user.isAnonymous || !db) return;

      const urlToken = searchParams.get('token');
      const localToken = typeof window !== 'undefined' ? localStorage.getItem('pending_invite_token') : null;
      const token = urlToken || localToken;

      if (!token || processingRef.current) return;

      processingRef.current = true;

      const clearPendingToken = () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('pending_invite_token');
        }
        if (urlToken) {
          router.replace(pathname);
        }
      };

      try {
        if (!isStrongInviteToken(token)) {
          clearPendingToken();
          toast({
            variant: 'destructive',
            title: 'Convite antigo ou inválido',
            description:
              'Este link de convite é de uma versão antiga e não aceita novos ajudantes. Peça ao responsável para gerar um novo convite.',
            duration: 9000,
          });
          return;
        }

        const result = await claimInviteWithTransaction(db, token, user);

        if (result.status === 'not_found') {
          clearPendingToken();
          toast({
            variant: 'destructive',
            title: 'Convite não encontrado',
            description:
              'Este link de convite foi revogado ou não existe mais. Peça ao responsável para gerar um novo convite.',
            duration: 8000,
          });
          return;
        }

        if (result.status === 'self_invite') {
          clearPendingToken();
          return;
        }

        if (result.status === 'claimed_by_other') {
          clearPendingToken();
          toast({
            variant: 'destructive',
            title: 'Convite indisponível',
            description:
              'Este link de convite já foi utilizado por outro ajudante. Peça ao responsável para gerar um novo convite.',
            duration: 9000,
          });
          return;
        }

        if (result.status === 'expired') {
          clearPendingToken();
          toast({
            variant: 'destructive',
            title: 'Convite expirado',
            description:
              'Este convite expirou (validade de 7 dias) ou é antigo. Peça ao responsável para gerar um novo convite em Ajudantes.',
            duration: 9000,
          });
          return;
        }

        if (result.status === 'linked_to_other_owner') {
          clearPendingToken();
          toast({
            variant: 'destructive',
            title: 'Conta já vinculada a outro responsável',
            description: result.currentOwnerName
              ? `Sua conta já está vinculada como ajudante de ${result.currentOwnerName}. Desvincule o acesso anterior antes de aceitar outro convite.`
              : 'Sua conta já está vinculada a outro responsável. Desvincule o acesso anterior antes de aceitar outro convite.',
            duration: 9000,
          });
          return;
        }

        if (result.status === 'already_linked_same_owner') {
          clearPendingToken();
          toast({
            title: 'Você já está conectado',
            description: `Sua conta já possui acesso ativo ao inventário de ${result.ownerName}.`,
          });
          return;
        }

        if (result.status === 'claimed') {
          let ownerCongregation = result.ownerCongregation;
          if (!ownerCongregation) {
            try {
              const ownerUserSnap = await getDoc(doc(db, 'users', result.ownerId));
              if (ownerUserSnap.exists()) {
                ownerCongregation = ownerUserSnap.data().congregation || '';
              }
            } catch (err) {
              console.warn('Não foi possível consultar a congregação do responsável:', err);
            }
          }

          const nowIso = new Date().toISOString();
          await setDoc(
            doc(db, 'users', user.uid),
            {
              id: user.uid,
              name: result.helperName,
              email: user.email,
              congregation: ownerCongregation,
              ownerId: result.ownerId,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          clearPendingToken();

          toast({
            title: 'Convite Aceito com Sucesso!',
            description: ownerCongregation
              ? `Sua conta foi conectada à congregação "${ownerCongregation}" de ${result.ownerName}. Seus dados foram sincronizados!`
              : `Sua conta foi conectada à conta de ${result.ownerName}. Seus dados foram sincronizados!`,
          });
        }
      } catch (err: any) {
        console.error('Erro ao processar convite pendente:', err);
        clearPendingToken();
        const isPermissionDenied = err?.code === 'permission-denied';
        toast({
          variant: 'destructive',
          title: isPermissionDenied ? 'Sem permissão para aceitar o convite' : 'Convite indisponível',
          description: isPermissionDenied
            ? 'O servidor recusou o vínculo (permission-denied). O convite pode já ter sido usado, expirado ou revogado. Peça um novo link ao responsável.'
            : 'Não foi possível validar este convite. Verifique sua conexão ou peça um novo convite ao responsável.',
          duration: 8000,
        });
      } finally {
        processingRef.current = false;
      }
    }

    processInvite();
  }, [user, isUserLoading, db, searchParams, router, pathname, toast]);

  return null;
}
