'use client';
import { savePdf } from '@/lib/save-pdf';

import { use, useEffect, useState } from 'react';
import { HistoryTable } from "@/components/inventory/HistoryTable";
import { FileDown, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from 'next/navigation';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useToast } from "@/hooks/use-toast";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cleanOklabForHtml2Canvas } from "@/lib/utils";

export default function HistoryPage(props: {
  params: Promise<any>;
  searchParams: Promise<any>;
}) {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);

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

      const element = document.getElementById('s28-history-content');
      if (!element) throw new Error('Elemento não encontrado');

      const scale = 2;
      const canvas = await html2canvas(element, {
        scale: scale,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 800,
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
      await savePdf(pdf, `S28_T_${fileDate}.pdf`);

      toast({
        title: "Download concluído!",
        description: "O formulário S-28-T foi gerado com sucesso.",
      });

    } catch (error) {
      console.error('Erro ao processar documento:', error);
      toast({
        variant: "destructive",
        title: "Erro ao baixar",
        description: "Não foi possível gerar o PDF completo.",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  if (isUserLoading || isCheckingHelper || !user) return null;

  return (
    <div className="min-h-screen overflow-x-clip print:overflow-visible bg-neutral-200 pt-24 pb-6 px-0 sm:px-4 print:p-0 print:bg-white font-body">
      <div className="max-w-[850px] mx-auto space-y-4 print:space-y-0 px-4 sm:px-0">
        <div className="sticky top-14 z-30 flex items-center justify-between gap-2 bg-neutral-200 py-2 print:hidden">
          <div className="flex items-center gap-2 text-left">
            {isHelper && (
              <div className="flex items-center gap-2 bg-accent/10 border border-accent/20 px-3 py-1.5 rounded-lg">
                <ShieldCheck className="h-4 w-4 text-accent-foreground" />
                <span className="text-[10px] font-black uppercase text-accent-foreground tracking-widest">
                  {ownerProfile?.congregation ? `Congregação ${ownerProfile.congregation}` : `Histórico de ${helperInvite.ownerName}`}
                </span>
              </div>
            )}
          </div>

          <Button 
            variant="outline" 
            className="gap-2 bg-white font-bold uppercase text-xs shadow-sm hover:bg-neutral-50 shrink-0 border-primary/20" 
            onClick={handleDownloadPDF}
            disabled={isDownloading}
          >
            {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Baixar PDF
          </Button>
        </div>

        <div className="w-full overflow-x-auto pb-6 print:overflow-visible">
          <div id="s28-history-content" className="bg-white shadow-2xl p-6 rounded-sm border border-neutral-300 print:shadow-none print:border-none print:p-2 w-max mx-auto pdf-export-content">
            <HistoryTable targetUserId={targetUserId} />
            <div className="mt-2 flex justify-between items-end border-t border-black pt-1 print:mt-1">
              <span className="text-[8px] font-bold text-black uppercase">S-28-T (2/26)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
