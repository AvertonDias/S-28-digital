'use client';

import { useEffect, useRef } from 'react';
import { useUser, useFirestore, setDocumentNonBlocking } from '@/firebase';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import {
  isInviteClaimedByOther,
  isInviteExpired,
  isStrongInviteToken,
} from '@/lib/invite-token';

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
            variant: "destructive",
            title: "Convite antigo ou inválido",
            description: "Este link de convite é de uma versão antiga e não aceita novos ajudantes. Peça ao responsável para gerar um novo convite.",
            duration: 9000,
          });
          return;
        }

        const inviteRef = doc(db, 'invites', token);
        const inviteSnap = await getDoc(inviteRef);

        if (inviteSnap.exists()) {
          const inviteData = inviteSnap.data();
          const ownerId = inviteData.ownerId;
          const ownerName = inviteData.ownerName || 'Irmão Responsável';

          // Convite já reivindicado por outro usuário (uso único)
          if (isInviteClaimedByOther(inviteData, user.uid)) {
            clearPendingToken();
            toast({
              variant: "destructive",
              title: "Convite indisponível",
              description: "Este link de convite já foi utilizado por outro ajudante. Peça ao responsável para gerar um novo convite.",
              duration: 9000,
            });
            return;
          }

          // Convite expirado ou legado sem expiração
          if (isInviteExpired(inviteData)) {
            clearPendingToken();
            toast({
              variant: "destructive",
              title: "Convite expirado",
              description: "Este convite expirou (validade de 7 dias) ou é antigo. Peça ao responsável para gerar um novo convite em Ajudantes.",
              duration: 9000,
            });
            return;
          }

          // Evita loop se o próprio dono usou o token de convite
          if (ownerId && user.uid !== ownerId) {
            const helperName = user.displayName || user.email?.split('@')[0] || 'Ajudante Conectado';
            const nowIso = new Date().toISOString();

            // 1. Vincula o ajudante criando o documento 'invites/{user.uid}' antes de consultar 'users/{ownerId}'
            const helperInviteRef = doc(db, 'invites', user.uid);
            await setDoc(helperInviteRef, {
              id: user.uid,
              ownerId: ownerId,
              ownerName: ownerName,
              helperId: user.uid,
              label: helperName,
              tokenUsed: token,
              updatedAt: nowIso
            }, { merge: true });

            // 2. Marca o token original 'invites/{token}' como utilizado (uso único)
            if (!inviteData.helperId || inviteData.label === 'Aguardando cadastro...') {
              setDocumentNonBlocking(inviteRef, {
                label: helperName,
                helperId: user.uid,
                status: 'accepted',
                usedAt: Timestamp.now(),
                updatedAt: nowIso
              }, { merge: true });
            }

            // 3. Busca a congregação do proprietário (agora já autorizado via isAuthorizedHelper)
            let ownerCongregation = inviteData.ownerCongregation || '';
            if (!ownerCongregation) {
              try {
                const ownerUserSnap = await getDoc(doc(db, 'users', ownerId));
                if (ownerUserSnap.exists()) {
                  ownerCongregation = ownerUserSnap.data().congregation || '';
                }
              } catch (e) {
                console.warn("Erro ao buscar congregação do dono:", e);
              }
            }

            // 4. Substitui os dados do usuário (congregação e vinculação do dono)
            const userRef = doc(db, 'users', user.uid);
            setDocumentNonBlocking(userRef, {
              id: user.uid,
              name: helperName,
              email: user.email,
              congregation: ownerCongregation,
              ownerId: ownerId,
              updatedAt: nowIso
            }, { merge: true });

            clearPendingToken();

            toast({
              title: "Convite Aceito com Sucesso!",
              description: ownerCongregation 
                ? `Sua conta foi conectada à congregação "${ownerCongregation}" de ${ownerName}. Seus dados foram sincronizados!`
                : `Sua conta foi conectada à conta de ${ownerName}. Seus dados foram sincronizados!`,
            });
          } else {
            // É o próprio dono abrindo seu próprio link
            clearPendingToken();
          }
        } else {
          // Token revogado ou não encontrado
          clearPendingToken();
          toast({
            variant: "destructive",
            title: "Convite não encontrado",
            description: "Este link de convite foi revogado ou não existe mais. Peça ao responsável para gerar um novo convite.",
            duration: 8000,
          });
        }
      } catch (err) {
        console.error("Erro ao processar convite pendente:", err);
        clearPendingToken();
        toast({
          variant: "destructive",
          title: "Convite indisponível",
          description: "Não foi possível validar este convite (pode já ter sido usado, expirado ou revogado). Peça um novo convite ao responsável.",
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
