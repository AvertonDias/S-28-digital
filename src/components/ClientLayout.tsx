'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { Toaster } from '@/components/ui/toaster';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { MandatoryProfileCheck } from '@/components/MandatoryProfileCheck';
import { NetworkStatusNotifier } from '@/components/NetworkStatusNotifier';
import { PendingInviteProcessor } from '@/components/PendingInviteProcessor';

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      // Registra o Service Worker apenas uma vez
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then(
          (registration) => {
            console.log('SW registrado com sucesso:', registration.scope);
            
            // Lógica de atualização silenciosa
            registration.onupdatefound = () => {
              const installingWorker = registration.installing;
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    // Notificar o usuário ou recarregar se necessário
                    console.log('Nova versão do app disponível.');
                  }
                };
              }
            };
          }
        ).catch(err => {
          console.error('Erro ao registrar Service Worker:', err);
        });
      });
    }
  }, []);

  const isPublicPage = 
    pathname.startsWith('/posters/public/') || 
    pathname.startsWith('/cartazes/public/') || 
    pathname.startsWith('/public-posters/') ||
    pathname.startsWith('/guest/');

  if (isPublicPage) {
    return (
      <FirebaseClientProvider>
        <div className="bg-background min-h-screen flex flex-col w-full">
          <NetworkStatusNotifier />
          <main className="flex-1 w-full flex flex-col">
            {children}
          </main>
          <Toaster />
        </div>
      </FirebaseClientProvider>
    );
  }

  return (
    <FirebaseClientProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="bg-background flex flex-col min-h-screen">
          <NetworkStatusNotifier />
          <Header />
          <div className="flex-1 flex flex-col">
            {children}
            <Footer />
          </div>
          <Toaster />
          <PWAInstallPrompt />
          <MandatoryProfileCheck />
          <PendingInviteProcessor />
        </SidebarInset>
      </SidebarProvider>
    </FirebaseClientProvider>
  );
}
