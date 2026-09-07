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
      let refreshing = false;

      // Escuta troca de controlador para recarregar com a versão nova
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });

      const handleServiceWorker = async () => {
        try {
          const registration = await navigator.serviceWorker.register('/sw.js');

          // Função para acionar a nova versão instalada
          const promptNewVersion = (worker: ServiceWorker) => {
            worker.postMessage({ type: 'SKIP_WAITING' });
          };

          // Se já houver um worker esperando, ativa-o imediatamente
          if (registration.waiting) {
            promptNewVersion(registration.waiting);
          }

          // Monitora quando uma nova versão for detectada
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  promptNewVersion(newWorker);
                }
              });
            }
          });

          // Força verificação ativa no servidor a cada inicialização e foco na janela
          registration.update().catch(() => {});

          window.addEventListener('focus', () => {
            registration.update().catch(() => {});
          });

          // Checagem periódica a cada 1 hora
          const interval = setInterval(() => {
            registration.update().catch(() => {});
          }, 60 * 60 * 1000);

          return () => clearInterval(interval);
        } catch (err) {
          console.error('Erro ao registrar Service Worker:', err);
        }
      };

      if (document.readyState === 'complete') {
        handleServiceWorker();
      } else {
        window.addEventListener('load', handleServiceWorker);
      }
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
