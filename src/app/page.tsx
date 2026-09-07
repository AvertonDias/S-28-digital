'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { InventoryTable } from "@/components/inventory/InventoryTable";
import { Smartphone, Loader2, ShieldCheck } from "lucide-react";
import { useUser, useFirestore, useMemoFirebase, useDoc, setDocumentNonBlocking } from "@/firebase";
import Image from "next/image";
import { useRouter, useSearchParams } from 'next/navigation';
import { useIsMobile } from "@/hooks/use-mobile";
import { doc } from 'firebase/firestore';

function HomeLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-8 p-4">
      <div className="relative">
        <div className="rounded-2xl overflow-hidden w-[80px] h-[80px] shadow-2xl bg-white border border-primary/10 relative z-10">
          <Image 
            src="/icon.png" 
            alt="Logo S-28 Digital" 
            width={80} 
            height={80} 
            className="object-cover w-full h-full" 
            unoptimized 
            priority 
          />
        </div>
        <div className="absolute -inset-4 border-4 border-primary/20 border-t-primary rounded-full animate-spin z-0" />
      </div>
      
      <div className="text-center space-y-3">
        <div className="flex flex-col items-center gap-1">
          <p className="text-[11px] font-black uppercase tracking-[0.4em] text-foreground flex items-center gap-2">
            <Loader2 className="h-3 w-3 animate-spin text-primary" />
            Sincronizando
          </p>
          <div className="h-1 w-24 bg-neutral-200 rounded-full overflow-hidden">
            <div className="h-full bg-primary animate-pulse w-full" />
          </div>
        </div>
        <p className="text-[9px] font-bold uppercase text-muted-foreground tracking-widest opacity-60">
          Preparando ambiente seguro...
        </p>
      </div>
    </div>
  );
}

function HomeContent() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !user || user.isAnonymous) return null;
    return doc(db, 'invites', user.uid);
  }, [db, user]);

  const { data: helperInvite, isLoading: isCheckingHelper } = useDoc(helperInviteRef);

  const targetUserId = useMemo(() => {
    if (!user) return undefined;
    return helperInvite ? helperInvite.ownerId : user.uid;
  }, [user, helperInvite]);

  const ownerProfileRef = useMemoFirebase(() => {
    if (!db || !targetUserId) return null;
    return doc(db, 'users', targetUserId);
  }, [db, targetUserId]);

  const { data: ownerProfile } = useDoc(ownerProfileRef);

  // LOGICA PARA EVITAR LOOP INFINITO: Só atualiza se necessário ou se passou 1 hora
  useEffect(() => {
    if (helperInvite && user && !user.isAnonymous && db && helperInvite.ownerId !== user.uid) {
      const lastUpdate = helperInvite.updatedAt ? new Date(helperInvite.updatedAt).getTime() : 0;
      const now = Date.now();
      
      // Verifica se já sincronizamos nesta sessão ou na última hora para evitar loops de quota
      const lastSessionSync = sessionStorage.getItem(`helper_sync_${user.uid}`);
      const needsSync = (!lastSessionSync || (now - parseInt(lastSessionSync) > 3600000)) && (now - lastUpdate > 3600000);

      if (needsSync) {
        const helperIdDocRef = doc(db, 'invites', user.uid);
        setDocumentNonBlocking(helperIdDocRef, {
          id: user.uid,
          helperId: user.uid,
          ownerId: helperInvite.ownerId,
          ownerName: helperInvite.ownerName,
          label: user.displayName || user.email?.split('@')[0] || 'Ajudante',
          updatedAt: new Date().toISOString()
        }, { merge: true });
        sessionStorage.setItem(`helper_sync_${user.uid}`, now.toString());
      }
    }
  }, [helperInvite, user, db]);

  useEffect(() => {
    if (mounted && !isUserLoading && !user) {
      const urlToken = searchParams.get('token');
      const localToken = typeof window !== 'undefined' ? localStorage.getItem('pending_invite_token') : null;
      const token = urlToken || localToken;
      router.replace(token ? `/register?token=${token}` : '/login');
    }
  }, [user, isUserLoading, router, mounted, searchParams]);

  if (!mounted || isUserLoading) {
    return <HomeLoading />;
  }

  if (!user) return null;

  return (
    <div className="min-h-screen pb-12 bg-background/50 font-body overflow-x-hidden w-full">
      <main className="max-w-7xl mx-auto px-2 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-6 w-full overflow-x-hidden">
        
        {helperInvite && helperInvite.ownerId !== user.uid && (
          <div className="bg-accent/10 border border-accent/20 p-3 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
            <ShieldCheck className="h-5 w-5 text-accent-foreground shrink-0" />
            <div className="text-left">
              <p className="text-xs font-black uppercase text-accent-foreground leading-none">Acesso Ajudante</p>
              <p className="text-[10px] font-bold text-muted-foreground uppercase mt-1">
                {ownerProfile?.congregation ? `Congregação ${ownerProfile.congregation}` : `Conta de ${helperInvite.ownerName}`}
              </p>
            </div>
          </div>
        )}

        {isMobile && (
          <div className="bg-primary/10 border border-primary/20 p-3 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-500 landscape:hidden">
            <div className="bg-primary/20 p-2 rounded-lg animate-rotate-phone">
              <Smartphone className="h-4 w-4 text-primary" />
            </div>
            <p className="text-[10px] font-black uppercase text-foreground leading-tight tracking-wider text-left">
              Dica: aproveite ao máximo o aplicativo usando o celular na horizontal ou acessando-o pelo computador.
            </p>
          </div>
        )}
        
        <div className="w-full">
          <InventoryTable targetUserId={targetUserId} />
        </div>
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeContent />
    </Suspense>
  );
}
