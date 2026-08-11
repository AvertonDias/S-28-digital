'use client';

import { useEffect, useRef } from 'react';
import { useUser, useFirestore, setDocumentNonBlocking } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';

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

      try {
        const inviteRef = doc(db, 'invites', token);
        const inviteSnap = await getDoc(inviteRef);

        if (inviteSnap.exists()) {
          const inviteData = inviteSnap.data();
          const ownerId = inviteData.ownerId;
          const ownerName = inviteData.ownerName || 'Irmão Responsável';

          // Evita loop se o próprio dono usou o token de convite
          if (user.uid !== ownerId) {
            // Busca a congregação do proprietário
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

            const helperName = user.displayName || user.email?.split('@')[0] || 'Ajudante Conectado';

            // 1. Vincula o ajudante criando o documento 'invites/{user.uid}'
            const helperInviteRef = doc(db, 'invites', user.uid);
            setDocumentNonBlocking(helperInviteRef, {
              id: user.uid,
              ownerId: ownerId,
              ownerName: ownerName,
              helperId: user.uid,
              label: helperName,
              tokenUsed: token,
              updatedAt: new Date().toISOString()
            }, { merge: true });

            // 2. Atualiza o token original 'invites/{token}' se estiver pendente
            if (inviteData.label === 'Aguardando cadastro...') {
              setDocumentNonBlocking(inviteRef, {
                label: helperName,
                helperId: user.uid
              }, { merge: true });
            }

            // 3. Substitui os dados do usuário (congregação e vinculação do dono)
            const userRef = doc(db, 'users', user.uid);
            setDocumentNonBlocking(userRef, {
              id: user.uid,
              name: helperName,
              email: user.email,
              congregation: ownerCongregation,
              ownerId: ownerId,
              updatedAt: new Date().toISOString()
            }, { merge: true });

            // Remove o token de pendência do localStorage
            if (typeof window !== 'undefined') {
              localStorage.removeItem('pending_invite_token');
            }

            toast({
              title: "Convite Aceito com Sucesso!",
              description: ownerCongregation 
                ? `Sua conta foi conectada à congregação "${ownerCongregation}" de ${ownerName}. Seus dados foram sincronizados!`
                : `Sua conta foi conectada à conta de ${ownerName}. Seus dados foram sincronizados!`,
            });

            // Se havia token na URL, limpa a URL sem recarregar a página
            if (urlToken) {
              router.replace(pathname);
            }
          } else {
            // É o próprio dono abrindo seu próprio link
            if (typeof window !== 'undefined') {
              localStorage.removeItem('pending_invite_token');
            }
          }
        } else {
          // Token expirado ou não encontrado
          if (typeof window !== 'undefined') {
            localStorage.removeItem('pending_invite_token');
          }
        }
      } catch (err) {
        console.error("Erro ao processar convite pendente:", err);
      } finally {
        processingRef.current = false;
      }
    }

    processInvite();
  }, [user, isUserLoading, db, searchParams, router, pathname, toast]);

  return null;
}
