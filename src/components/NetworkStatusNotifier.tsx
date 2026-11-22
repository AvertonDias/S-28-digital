'use client';

import { useEffect, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import { WifiOff } from 'lucide-react';

export function NetworkStatusNotifier() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      toast({
        title: "Conexão reestabelecida",
        description: "Você está online novamente e os dados serão sincronizados.",
        variant: "default",
      });
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast({
        title: "Você está offline",
        description: "O aplicativo continuará funcionando no modo offline.",
        variant: "destructive",
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="bg-amber-600 text-white px-3 py-1 text-xs font-medium text-center flex items-center justify-center gap-1.5 select-none print:hidden">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Modo Offline: As alterações locais serão salvas e sincronizadas quando a conexão retornar.</span>
    </div>
  );
}
