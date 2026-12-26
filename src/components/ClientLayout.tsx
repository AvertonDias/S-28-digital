'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { Toaster } from '@/components/ui/toaster';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import ApkInstalledNotice from '@/components/ApkInstalledNotice';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { MandatoryProfileCheck } from '@/components/MandatoryProfileCheck';
import { NetworkStatusNotifier } from '@/components/NetworkStatusNotifier';
import { PendingInviteProcessor } from '@/components/PendingInviteProcessor';
import { PresenceHeartbeat } from '@/components/PresenceHeartbeat';
import { UpdateChecker } from '@/components/UpdateChecker';

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => registration.unregister());
      }).catch(() => {});
      if ('caches' in window) {
        caches.keys().then((keys) => {
          keys.forEach((key) => caches.delete(key));
        }).catch(() => {});
      }
      return;
    }

    let refreshing = false;
    let updateInterval: ReturnType<typeof setInterval> | undefined;
    let focusHandler: (() => void) | undefined;

    const handleControllerChange = () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    const handleServiceWorker = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');

        const promptNewVersion = (worker: ServiceWorker) => {
          worker.postMessage({ type: 'SKIP_WAITING' });
        };

        if (registration.waiting) {
          promptNewVersion(registration.waiting);
        }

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

        registration.update().catch(() => {});

        focusHandler = () => {
          registration.update().catch(() => {});
        };
        window.addEventListener('focus', focusHandler);

        updateInterval = setInterval(() => {
          registration.update().catch(() => {});
        }, 60 * 60 * 1000);
      } catch (err) {
        console.error('Erro ao registrar Service Worker:', err);
      }
    };

    if (document.readyState === 'complete') {
      handleServiceWorker();
    } else {
      window.addEventListener('load', handleServiceWorker);
    }

    return () => {
      window.removeEventListener('load', handleServiceWorker);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      if (focusHandler) window.removeEventListener('focus', focusHandler);
      if (updateInterval) clearInterval(updateInterval);
    };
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
          <main className="flex-1 w-full min-w-0 max-w-full flex flex-col">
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
        <SidebarInset className="bg-background flex flex-col min-h-screen min-w-0 w-full max-w-full">
          <NetworkStatusNotifier />
          <Header />
          <div className="flex-1 flex flex-col min-w-0 w-full max-w-full">
            {children}
            <Footer />
          </div>
          <Toaster />
          <PWAInstallPrompt />
          <ApkInstalledNotice />
          <MandatoryProfileCheck />
          <PendingInviteProcessor />
          <PresenceHeartbeat />
        <UpdateChecker />
        </SidebarInset>
      </SidebarProvider>
    </FirebaseClientProvider>
  );
}
