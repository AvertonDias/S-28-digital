'use client';

import React, { useEffect } from 'react';
import { StatsDashboard } from "@/components/inventory/StatsDashboard";
import { BarChart3, ShieldCheck, Lightbulb } from "lucide-react";
import { useRouter } from 'next/navigation';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';

export default function StatsPage() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const router = useRouter();

  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, 'invites', user.uid);
  }, [db, user]);

  const { data: helperInvite, isLoading: isCheckingHelper } = useDoc(helperInviteRef);

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.push('/login');
    }
  }, [user, isUserLoading, router]);

  const isHelper = !!helperInvite;
  const targetUserId = isHelper ? helperInvite.ownerId : user?.uid;

  const ownerProfileRef = useMemoFirebase(() => {
    if (!db || !targetUserId) return null;
    return doc(db, 'users', targetUserId);
  }, [db, targetUserId]);

  const { data: ownerProfile } = useDoc(ownerProfileRef);

  if (isUserLoading || isCheckingHelper || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="text-center space-y-4">
          <BarChart3 className="h-12 w-12 text-primary animate-pulse mx-auto" />
          <p className="text-sm font-black uppercase tracking-widest text-muted-foreground">Carregando estatísticas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 pt-24 pb-6 px-4 md:px-6 font-body">
      <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
        <div className="flex flex-col items-start gap-1 pb-2">
          <div className="flex items-center gap-3 md:gap-4">
            <div className="bg-primary p-2 md:p-3 rounded-lg shadow-md shrink-0">
              <BarChart3 className="h-5 w-5 md:h-7 md:w-7 text-primary-foreground" />
            </div>
            <h1 className="text-2xl md:text-4xl font-black uppercase tracking-tight font-headline text-foreground">
              Estatísticas
            </h1>
          </div>
          
          {(ownerProfile?.congregation || isHelper) && (
            <div className="flex items-center gap-2 ml-1 md:ml-2 mt-1 px-1">
              <div className="h-1 w-6 md:w-8 bg-primary/30 rounded-full" />
              <div className="flex items-center gap-1.5">
                {isHelper && <ShieldCheck className="h-3 w-3 text-accent" />}
                <p className="text-[10px] md:text-xs font-black uppercase text-muted-foreground tracking-[0.25em]">
                  {ownerProfile?.congregation ? `Congregação ${ownerProfile.congregation}` : (helperInvite?.ownerName ? `Conta de ${helperInvite.ownerName}` : 'Dados da Congregação')}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white shadow-xl md:shadow-2xl rounded-xl md:rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="p-4 md:p-10 border-b border-neutral-100 bg-neutral-50/50">
            <h2 className="text-xs md:text-lg font-black uppercase tracking-widest text-neutral-500">Visão Geral</h2>
            <p className="text-[10px] md:text-base text-muted-foreground mt-1 uppercase font-bold">Dados do último mês preenchido</p>
          </div>
          
          <div className="p-4 md:p-10">
            <StatsDashboard targetUserId={targetUserId} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8 mt-6 md:mt-10 pb-16">
          <div className="bg-white p-6 md:p-10 rounded-xl md:rounded-2xl border border-neutral-200 shadow-sm">
            <h3 className="text-sm md:text-lg font-black uppercase mb-4 md:mb-8 text-primary flex items-center gap-2">
              <Lightbulb className="h-5 w-5" />
              Dicas de Análise
            </h3>
            <ul className="space-y-3 md:space-y-5 text-xs md:text-base font-bold uppercase text-muted-foreground leading-relaxed">
              <li className="flex gap-3 md:gap-4">
                <span className="text-primary text-xl md:text-2xl">•</span>
                <span>Observe os picos de saída para planejar pedidos.</span>
              </li>
              <li className="flex gap-3 md:gap-4">
                <span className="text-primary text-xl md:text-2xl">•</span>
                <span className="text-foreground">Geralmente, a média do movimento mensal deve ser usada como base para determinar quantos exemplares deverão ser pedidos de modo a manter um estoque de publicações para no máximo três meses.</span>
              </li>
              <li className="flex gap-3 md:gap-4">
                <span className="text-primary text-xl md:text-2xl">•</span>
                <span>Itens com saída zero podem estar obsoletos (S-60).</span>
              </li>
              <li className="flex gap-3 md:gap-4">
                <span className="text-primary text-xl md:text-2xl">•</span>
                <span>Mantenha o estoque anterior atualizado para precisão.</span>
              </li>
            </ul>
          </div>
          
          <div className="bg-primary/5 p-6 md:p-10 rounded-xl md:rounded-2xl border border-primary/10 shadow-sm flex flex-col justify-center items-center text-center">
            <p className="text-[10px] md:text-sm font-black uppercase text-primary tracking-[0.2em] mb-2 md:mb-4">Relatório S-28-T</p>
            <p className="text-sm md:text-xl font-bold text-neutral-700 leading-snug">
              Este painel ajuda a preencher o JW Hub visualizando as tendências de forma clara.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
