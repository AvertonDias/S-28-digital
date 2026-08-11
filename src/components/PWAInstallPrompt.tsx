'use client';

import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Download, X, Share } from "lucide-react";
import { useUser } from "@/firebase";

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const { user, isUserLoading } = useUser();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Detect if running in standalone mode (already installed)
    const isStandalone = 
      window.matchMedia('(display-mode: standalone)').matches || 
      (navigator as any).standalone === true;

    // Detect iOS
    const iosDetected = 
      /iPad|iPhone|iPod/.test(navigator.userAgent) && 
      !(window as any).MSStream;
    
    setIsIOS(iosDetected);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      const isDismissed = sessionStorage.getItem('pwa_prompt_dismissed');
      if (!isDismissed && !isStandalone) {
        setIsVisible(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // If on iOS and not standalone, show prompt
    if (iosDetected && !isStandalone) {
      const isDismissed = sessionStorage.getItem('pwa_prompt_dismissed');
      if (!isDismissed) {
        setIsVisible(true);
      }
    }

    if (isStandalone) {
      setIsVisible(false);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setIsVisible(false);
    }
    
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setIsVisible(false);
    sessionStorage.setItem('pwa_prompt_dismissed', 'true');
  };

  // Previne erro de hidratação: aguarda a montagem e o estado de autenticação
  if (!mounted || !isVisible || isUserLoading || !user || user.isAnonymous) {
    return null;
  }

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-[92%] max-w-md animate-in slide-in-from-bottom-10 duration-500">
      <Card className="bg-primary/95 backdrop-blur-md border-primary-foreground/20 shadow-2xl overflow-hidden text-primary-foreground">
        <CardContent className="p-4">
          {isIOS ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl overflow-hidden w-[42px] h-[42px] border border-white/20 shadow-sm shrink-0 bg-white p-1">
                    <img 
                      src="/icon.png" 
                      alt="Logo" 
                      className="object-cover w-full h-full rounded-lg" 
                    />
                  </div>
                  <div>
                    <p className="text-sm font-black uppercase tracking-tight">Instalar S-28 Digital</p>
                    <p className="text-[10px] font-bold uppercase opacity-80 leading-none">
                      Salve o app no seu iPhone para uso rápido e offline
                    </p>
                  </div>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={handleDismiss}
                  className="h-7 w-7 text-primary-foreground/60 hover:text-primary-foreground hover:bg-white/10 rounded-full"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="bg-primary-foreground/10 border border-primary-foreground/10 rounded-xl p-3 text-xs space-y-2.5">
                <p className="font-bold text-white text-[11px] uppercase tracking-wider">Como instalar:</p>
                <ol className="list-decimal pl-4 space-y-1.5 text-primary-foreground">
                  <li className="leading-tight">
                    Toque no botão <span className="font-bold text-white bg-white/20 px-1.5 py-0.5 rounded inline-flex items-center gap-1"><Share className="h-3.5 w-3.5 inline" /> Compartilhar</span> na barra inferior do Safari.
                  </li>
                  <li className="leading-tight">
                    Role para baixo e toque em <span className="font-bold text-white bg-white/20 px-1.5 py-0.5 rounded">Adicionar à Tela de Início</span>.
                  </li>
                  <li className="leading-tight">
                    Confirme tocando em <span className="font-bold text-white bg-white/20 px-1.5 py-0.5 rounded">Adicionar</span> no canto superior direito.
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="rounded-xl overflow-hidden w-[42px] h-[42px] border border-white/20 shadow-sm shrink-0 bg-white p-1">
                <img 
                  src="/icon.png" 
                  alt="Logo" 
                  className="object-cover w-full h-full rounded-lg" 
                />
              </div>
              <div className="flex-1 space-y-0.5">
                <p className="text-sm font-black uppercase tracking-tight">Instalar S-28 Digital</p>
                <p className="text-[10px] font-bold uppercase opacity-80 leading-tight">
                  Acesse instantaneamente e use offline em qualquer lugar.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button 
                  onClick={handleInstallClick}
                  size="sm"
                  className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 font-black uppercase text-[10px] tracking-widest h-8 px-4"
                >
                  <Download className="h-3 w-3 mr-1.5" /> Instalar
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={handleDismiss}
                  className="h-8 w-8 text-primary-foreground/50 hover:text-primary-foreground hover:bg-white/10 rounded-full"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
