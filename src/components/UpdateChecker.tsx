'use client';
import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { useToast } from '@/hooks/use-toast';

export function UpdateChecker() {
  const { toast } = useToast();
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    (async () => {
      try {
        const info = await App.getInfo();
        const res = await fetch('https://api.github.com/repos/AvertonDias/S-28-digital/releases/latest');
        if (!res.ok) return;
        const rel = await res.json();
        const latest = String(rel.tag_name || '').replace(/^v/, '');
        if (latest && latest !== info.version) {
          const apk = (rel.assets || []).find((a: any) => a.name.endsWith('.apk'));
        toast({
            title: 'Atualização disponível',
            description: `Versão ${latest} do S-28 Digital já saiu. Toque para baixar.`,
            duration: 15000,
            onClick: () => window.open(apk?.browser_download_url || rel.html_url, '_system'),
          } as any);
        }
      } catch {}
    })();
  }, [toast]);
  return null;
}
