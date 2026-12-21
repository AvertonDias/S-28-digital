'use client';

import React, { useEffect, useState } from 'react';
import { HistoryTable } from "@/components/inventory/HistoryTable";
import { BookOpen, ShieldCheck, FileDown, AlertTriangle, Loader2 } from "lucide-react";
import { useFirestore, useDoc, useMemoFirebase, useUser, setDocumentNonBlocking } from '@/firebase';
import { doc, Timestamp } from 'firebase/firestore';
import { Button } from "@/components/ui/button";
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useToast } from "@/hooks/use-toast";
import { format } from 'date-fns';
import { cleanOklabForHtml2Canvas } from "@/lib/utils";
import {
  isInviteClaimedByOther,
  isInviteExpired,
  isStrongInviteToken,
  isValidInviteIdFormat,
} from "@/lib/invite-token";

export default function GuestHistoryPage(props: {
  params?: Promise<{ token: string }> | { token: string };
  token?: string;
}) {
  const [token, setToken] = useState<string>(() => {
    if (props.token) return props.token;
    if (props.params && 'token' in props.params && typeof (props.params as any).token === 'string') {
      return (props.params as any).token;
    }
    if (typeof window !== 'undefined') {
      const match = window.location.pathname.match(/\/guest\/([^/?#]+)/);
      if (match && match[1]) return match[1];
    }
    return '';
  });

  React.useEffect(() => {
    if (props.token) {
      setToken(props.token);
    } else if (props.params) {
      if ('then' in props.params && typeof props.params.then === 'function') {
        props.params.then((p) => {
          if (p?.token) setToken(p.token);
        });
      } else if ('token' in props.params && typeof props.params.token === 'string') {
        setToken(props.params.token);
      }
    } else if (typeof window !== 'undefined') {
      const match = window.location.pathname.match(/\/guest\/([^/?#]+)/);
      if (match && match[1]) setToken(match[1]);
    }
  }, [props.token, props.params]);

  const currentToken = props.token || token;
  const db = useFirestore();
  const { user: guestUser, isUserLoading } = useUser();
  const router = useRouter();
  const { toast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!isUserLoading && !guestUser) {
      const safeGuestTarget = isValidInviteIdFormat(currentToken)
        ? `/login?redirect=${encodeURIComponent(`/guest/${currentToken}`)}`
        : '/login';
      router.push(safeGuestTarget);
    }
  }, [guestUser, isUserLoading, router, currentToken]);

  const inviteRef = useMemoFirebase(() => {
    if (!db || !currentToken || !isValidInviteIdFormat(currentToken) || !guestUser || guestUser.isAnonymous) return null;
    return doc(db, 'invites', currentToken);
  }, [db, currentToken, guestUser]);

  const { data: invite, isLoading, error } = useDoc(inviteRef);

  const isLegacyOrExpiredForNewHelper = Boolean(
    invite &&
    guestUser &&
    guestUser.uid !== invite.ownerId &&
    invite.helperId !== guestUser.uid &&
    (!isStrongInviteToken(currentToken) || isInviteExpired(invite))
  );

  // LOGICA PARA EVITAR LOOP INFINITO: Só vincula se convite for forte, válido e não expirado
  useEffect(() => {
    if (invite && guestUser && !guestUser.isAnonymous && db) {
      if (isInviteClaimedByOther(invite, guestUser.uid)) {
        return;
      }
      if (guestUser.uid !== invite.ownerId) {
        if (!isStrongInviteToken(currentToken) || isInviteExpired(invite)) {
          return;
        }

        const helperUidDocRef = doc(db, 'invites', guestUser.uid);
        
        // Verifica se já existe um registro atualizado recentemente para este ajudante nesta sessão
        const lastSync = localStorage.getItem(`sync_helper_${guestUser.uid}`);
        const now = Date.now();
        const shouldSync = !lastSync || (now - parseInt(lastSync) > 3600000); // 1 hora

        if (shouldSync) {
          const helperName = guestUser.displayName || guestUser.email?.split('@')[0] || 'Ajudante Conectado';
          const nowIso = new Date().toISOString();
          
          setDocumentNonBlocking(helperUidDocRef, {
            id: guestUser.uid,
            ownerId: invite.ownerId,
            ownerName: invite.ownerName || 'Irmão Responsável',
            helperId: guestUser.uid,
            label: helperName,
            tokenUsed: invite.id,
            updatedAt: nowIso
          }, { merge: true });

          if (!invite.helperId || invite.label === 'Aguardando cadastro...') {
            const tokenDocRef = doc(db, 'invites', invite.id);
            setDocumentNonBlocking(tokenDocRef, {
              label: helperName,
              helperId: guestUser.uid,
              status: 'accepted',
              usedAt: Timestamp.now(),
              updatedAt: nowIso
            }, { merge: true });
          }

          localStorage.setItem(`sync_helper_${guestUser.uid}`, now.toString());
        }
      }
    }
  }, [invite, guestUser, db, currentToken]);

  const handleDownloadPDF = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    
    toast({
      title: "Preparando PDF...",
      description: "Preparando Formulário S-28",
    });

    try {
      const jspdfModule = await import('jspdf');
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;
      const html2canvas = (await import('html2canvas')).default;

      const element = document.getElementById('s28-history-content-guest');
      if (!element) throw new Error('Elemento não encontrado');

      const scale = 3;
      const canvas = await html2canvas(element, {
        scale: scale,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: element.scrollWidth,
        onclone: cleanOklabForHtml2Canvas,
      });

      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });

      const sideMarginMm = 8;
      const topBottomMarginMm = 8;
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const contentWidthMm = pdfWidth - (sideMarginMm * 2);
      const pxToMm = contentWidthMm / canvas.width;
      
      const rows = Array.from(element.querySelectorAll('tr'));
      const rect = element.getBoundingClientRect();
      
      const rowData = rows.map(row => {
        const rowRect = row.getBoundingClientRect();
        return {
          top: (rowRect.top - rect.top) * scale,
          height: rowRect.height * scale,
          bottom: (rowRect.top - rect.top + rowRect.height) * scale
        };
      });

      let currentYPx = 0;
      let pageNum = 1;
      const now = new Date();
      const timestamp = format(now, "dd/MM/yyyy HH:mm");

      while (currentYPx < canvas.height - 5) {
        if (pageNum > 1) {
          pdf.addPage();
        }

        const availableHeightPx = (pdfHeight - (topBottomMarginMm * 2) - 6) / pxToMm;
        let sliceHeightPx = Math.min(availableHeightPx, canvas.height - currentYPx);

        const rowsInThisSlice = rowData.filter(r => 
          r.top >= currentYPx - 2 && 
          r.bottom <= currentYPx + availableHeightPx + 2
        );

        if (rowsInThisSlice.length > 0 && (currentYPx + sliceHeightPx < canvas.height - 15)) {
          const lastRow = rowsInThisSlice[rowsInThisSlice.length - 1];
          sliceHeightPx = lastRow.bottom - currentYPx;
        }

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = sliceHeightPx;
        const ctx = tempCanvas.getContext('2d');
        
        if (ctx) {
          ctx.drawImage(canvas, 0, currentYPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);
          const pageImgData = tempCanvas.toDataURL('image/png');
          pdf.addImage(pageImgData, 'PNG', sideMarginMm, topBottomMarginMm, contentWidthMm, sliceHeightPx * pxToMm);
          
          pdf.setFontSize(7);
          pdf.setTextColor(120);
          pdf.text(`S-28-T (2/26)`, sideMarginMm, pdfHeight - 4);
          pdf.text(`Página ${pageNum}`, pdfWidth / 2, pdfHeight - 4, { align: 'center' });
          pdf.text(`Impresso por S-28 Digital em ${timestamp}`, pdfWidth - sideMarginMm, pdfHeight - 4, { align: 'right' });
        }

        currentYPx += sliceHeightPx;
        pageNum++;
      }
      
      const fileDate = format(new Date(), 'yyyy-MM-dd');
      pdf.save(`S28_T_Compartilhada_${fileDate}.pdf`);

      toast({
        title: "Download concluído!",
        description: "O documento foi baixado com sucesso.",
      });

    } catch (error) {
      console.error('Erro ao baixar documento:', error);
      toast({
        variant: "destructive",
        title: "Erro ao baixar",
        description: "Não foi possível gerar o PDF completo.",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  if (isUserLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-100">
        <div className="text-center space-y-4">
          <BookOpen className="h-12 w-12 text-primary animate-pulse mx-auto" />
          <p className="text-xs font-black uppercase tracking-widest text-neutral-500">Autenticando convite...</p>
        </div>
      </div>
    );
  }

  if (!guestUser) return null;

  if (error || !invite || isLegacyOrExpiredForNewHelper || isInviteClaimedByOther(invite, guestUser.uid)) {
    return (
      <div className="min-h-screen items-center justify-center bg-neutral-100 p-6 flex">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl text-center space-y-6">
          <div className="bg-destructive/10 p-4 rounded-full w-fit mx-auto">
            <AlertTriangle className="h-12 w-12 text-destructive" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black uppercase">
              {isLegacyOrExpiredForNewHelper ? "Convite Antigo ou Expirado" : "Convite Inválido"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isLegacyOrExpiredForNewHelper
                ? "Este link de convite expirou (validade de 7 dias) ou é de uma versão antiga. Peça ao responsável para gerar um novo convite na página Ajudantes."
                : "O link de acesso expirou, já foi utilizado ou foi revogado pelo proprietário do inventário."}
            </p>
          </div>
          <Button asChild className="w-full uppercase font-bold text-xs" variant="outline">
            <Link href="/">Voltar ao Início</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-200 py-6 px-0 sm:px-4 print:p-0 print:bg-white font-body overflow-x-hidden">
      <div className="max-w-[850px] mx-auto space-y-4 print:space-y-0 px-4 sm:px-0">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white/50 backdrop-blur-md p-4 rounded-xl border border-white/20 print:hidden text-left">
          <div className="flex items-center gap-3">
            <div className="bg-primary p-2 rounded-lg">
              <ShieldCheck className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase text-primary tracking-widest">Acesso Ajudante</p>
              <h2 className="text-sm font-bold uppercase">Visualizando histórico de {invite.label}</h2>
            </div>
          </div>
          <Button 
            variant="outline" 
            className="gap-2 bg-white font-bold uppercase text-xs shrink-0 border-primary/20" 
            onClick={handleDownloadPDF}
            disabled={isDownloading}
          >
            {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Baixar PDF
          </Button>
        </div>

        <div className="w-full overflow-x-auto pb-6 scrollbar-thin scrollbar-thumb-primary/20">
          <div id="s28-history-content-guest" className="bg-white shadow-2xl p-6 rounded-sm border border-neutral-300 print:shadow-none print:border-none print:p-2 w-max mx-auto pdf-export-content">
            <HistoryTable targetUserId={invite.ownerId} />
            <div className="mt-2 flex justify-between items-end border-t border-black pt-1 print:mt-1">
              <span className="text-[8px] font-bold text-black uppercase">S-28-T (2/26)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
