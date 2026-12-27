'use client';

import { useEffect, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { useUser } from "@/firebase";
import { ExternalLink, MessageCircle } from "lucide-react";

export const APP_VERSION = "1.1.2";
const App = registerPlugin<any>("App");

export function Footer() {
  const { user, isUserLoading } = useUser();
  const [version, setVersion] = useState(APP_VERSION);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    App.getInfo().then((info: any) => { if (info?.version) setVersion(info.version); }).catch(() => {});
  }, []);

  if (isUserLoading || !user || user.isAnonymous) return null;

  return (
    <footer className="w-full border-t border-border bg-transparent px-6 py-6 mt-auto print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 text-sm text-muted-foreground">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a href="https://aplicativos-ton.vercel.app/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-medium hover:text-primary transition-colors">
            <ExternalLink className="h-4 w-4" />
            Conheça meus aplicativos
          </a>
          <span>|</span>
          <a href="https://wa.me/5535991210466?text=Olá!%20Preciso%20de%20ajuda%20com%20o%20aplicativo%20S-28%20Digital." target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-medium hover:text-primary transition-colors">
            <MessageCircle className="h-4 w-4 text-emerald-500" />
            Suporte
          </a>
        </div>
        <p>© {new Date().getFullYear()} S-28 Digital • v{version}</p>
      </div>
    </footer>
  );
}
