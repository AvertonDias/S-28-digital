'use client';
import { useEffect, useRef, useState } from 'react';
// Aviso unico no layout: navegador sem atalho/APK pede instalar; o botao
// Instalar dispara o prompt nativo (beforeinstallprompt capturado cedo no
// layout em window.__pwaInstallPrompt, ou aqui) e a pessoa so confirma.
// Instrucoes manuais so como reserva sem prompt nativo (iOS/criterio).
// Navegador/atalho com APK avisa que ja tem o aplicativo; atalho sem APK
// ou dentro do APK: nenhum aviso. Dispensar so nesta abertura.
// Limite: getInstalledRelatedApps so detecta APK com related_applications
// no manifest + assetlinks.json (assinatura) + asset_statements no APK.
const APP_NAME = 'S-28 Digital';
type RelatedApp = { id?: string; platform?: string; url?: string };
type Nav = Navigator & { getInstalledRelatedApps?: () => Promise<RelatedApp[]>; standalone?: boolean; userAgentData?: { mobile?: boolean } };
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Mode = 'install' | 'apk' | null;
export default function ApkInstalledNotice() {
  const [mode, setMode] = useState<Mode>(null);
  const [manual, setManual] = useState(false);
  const deferred = useRef<BIP | null>(null);
  const dismissed = useRef(false);
  const modeRef = useRef<Mode>(null);
  modeRef.current = mode;
  useEffect(() => {
    let cancelled = false;
    try { Object.keys(localStorage).filter((k) => /apk-?installed|pwa-?install/i.test(k)).forEach((k) => localStorage.removeItem(k)); } catch {}
    const nav = navigator as Nav;
    const ua = navigator.userAgent || '';
    if ((window as any).Capacitor?.isNativePlatform?.() || /; wv\)/.test(ua) || location.protocol === 'capacitor:') return;
    const standalone = ['standalone','minimal-ui','fullscreen','window-controls-overlay'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || nav.standalone === true;
    const mobile = nav.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    deferred.current = (window as any).__pwaInstallPrompt || null;
    const onBIP = (e: Event) => { e.preventDefault(); deferred.current = e as BIP; (window as any).__pwaInstallPrompt = e; if (!standalone && !dismissed.current && !modeRef.current) setMode('install'); };
    const onInstalled = () => { deferred.current = null; (window as any).__pwaInstallPrompt = null; if (modeRef.current === 'install') setMode(null); };
    addEventListener('beforeinstallprompt', onBIP);
    addEventListener('appinstalled', onInstalled);
    let checks = 0;
    const check = async () => {
      if (cancelled || dismissed.current) return;
      checks += 1;
      if (!deferred.current) deferred.current = (window as any).__pwaInstallPrompt || null;
      let apk = false, pwa = false;
      if (typeof nav.getInstalledRelatedApps === 'function') {
        try { const apps = await nav.getInstalledRelatedApps(); apk = apps.some((a) => a.platform && a.platform !== 'webapp'); pwa = apps.some((a) => a.platform === 'webapp'); } catch {}
      }
      if (cancelled || dismissed.current) return;
      if (apk) { setMode('apk'); return; }
      if (standalone || pwa) { if (modeRef.current === 'install') setMode(null); return; }
      if ((mobile || deferred.current) && checks >= 2) setMode('install');
    };
    const timers = [0, 900, 2600, 6000].map((ms) => setTimeout(check, ms));
    const onVis = () => {
      if (document.visibilityState === 'hidden') { if (modeRef.current === 'apk') { dismissed.current = false; setMode(null); } }
      else check();
    };
    document.addEventListener('visibilitychange', onVis);
    addEventListener('focus', check);
    return () => { cancelled = true; timers.forEach(clearTimeout); removeEventListener('beforeinstallprompt', onBIP); removeEventListener('appinstalled', onInstalled); document.removeEventListener('visibilitychange', onVis); removeEventListener('focus', check); };
  }, []);
  if (!mode) return null;
  const install = async () => {
    const promptEvent = deferred.current || (window as any).__pwaInstallPrompt;
    if (!promptEvent) { setManual(true); return; }
    try { await promptEvent.prompt(); const c = await promptEvent.userChoice; deferred.current = null; (window as any).__pwaInstallPrompt = null; if (c.outcome === 'accepted') setMode(null); else setManual(true); } catch { setManual(true); }
  };
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const btn = { borderRadius: 10, padding: '8px 14px', fontSize: 14, cursor: 'pointer' } as const;
  return (
    <div role="dialog" aria-label={mode === 'apk' ? 'Aplicativo já instalado' : `Instalar ${APP_NAME}`} style={{ position: 'fixed', left: 12, right: 12, bottom: 12, zIndex: 2147483000, maxWidth: 520, margin: '0 auto', background: '#111827', color: '#fff', borderRadius: 16, padding: '14px 16px', boxShadow: '0 12px 32px rgba(0,0,0,.35)', fontFamily: 'system-ui, sans-serif', fontSize: 14, lineHeight: 1.45 }}>
      <strong style={{ display: 'block', fontSize: 16, marginBottom: 4 }}>{mode === 'apk' ? `Você já tem o aplicativo ${APP_NAME} instalado` : `Instalar o ${APP_NAME}`}</strong>
      <span>{mode === 'apk' ? 'Use o aplicativo instalado no aparelho; não precisa deste atalho nem abrir pelo navegador.' : 'Toque em Instalar e confirme para colocar o atalho na tela inicial e abrir como aplicativo.'}</span>
      {mode === 'install' && manual && <span style={{ display: 'block', marginTop: 6 }}>{ios ? 'Neste aparelho o navegador não oferece instalação direta: toque em Compartilhar e depois em “Adicionar à Tela de Início”.' : 'O navegador não ofereceu a instalação direta agora: toque no menu ⋮ e depois em “Instalar aplicativo” ou “Adicionar à tela inicial”.'}</span>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
        <button type="button" onClick={() => { dismissed.current = true; setMode(null); }} style={{ ...btn, background: 'transparent', color: '#e5e7eb', border: '1px solid #4b5563' }}>Agora não</button>
        {mode === 'install' && <button type="button" onClick={install} style={{ ...btn, background: '#2563eb', color: '#fff', border: 'none', fontWeight: 600 }}>Instalar</button>}
      </div>
    </div>
  );
}
