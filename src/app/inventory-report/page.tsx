'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
  FileText, 
  Loader2, 
  ShieldCheck, 
  Info, 
  FileDown, 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon,
  TrendingUp
} from "lucide-react";
import { useRouter } from 'next/navigation';
import { useUser, useFirestore, useDoc, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, getDocs } from 'firebase/firestore';
import { format, subMonths, startOfMonth, addMonths, setMonth, addYears, subYears } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { OFFICIAL_PUBLICATIONS } from "@/app/lib/publications";
import { InventoryItem } from "@/app/types/inventory";
import { cn, formatNumber, cleanOklabForHtml2Canvas } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Image from "next/image";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

export default function InventoryReportPage() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const [selectedMonth, setSelectedMonth] = useState<Date | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [isMonthPopoverOpen, setIsMonthPopoverOpen] = useState(false);
  
  const [historicalMinStock, setHistoricalMinStock] = useState<Record<string, number>>({});
  const [rawAverages, setRawAverages] = useState<Record<string, number>>({});

  useEffect(() => {
    setIsMounted(true);
    setSelectedMonth(startOfMonth(subMonths(new Date(), 1)));
  }, []);
  
  const displayMonth = selectedMonth || new Date();
  const monthKey = format(displayMonth, 'yyyy-MM');
  const monthLabel = format(displayMonth, 'MMMM yyyy', { locale: ptBR });

  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, 'invites', user.uid);
  }, [db, user]);

  const { data: helperInvite, isLoading: isCheckingHelper } = useDoc(helperInviteRef);

  useEffect(() => {
    if (isMounted && !isUserLoading && !user) {
      router.push('/login');
    }
  }, [user, isUserLoading, router, isMounted]);

  const activeUserId = helperInvite ? helperInvite.ownerId : user?.uid;

  const ownerProfileRef = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return doc(db, 'users', activeUserId);
  }, [db, activeUserId]);

  const { data: ownerProfile } = useDoc(ownerProfileRef);

  useEffect(() => {
    async function calculateSmartMinStock() {
      if (!db || !activeUserId || !isMounted || !selectedMonth) return;
      
      const last12Months = Array.from({ length: 12 }, (_, i) => i + 1).map(i => format(subMonths(selectedMonth, i), 'yyyy-MM'));
      const itemOutgoings: Record<string, number[]> = {};

      try {
        const snapshots = await Promise.all(
          last12Months.map(mKey => 
            getDocs(collection(db, 'users', activeUserId, 'monthly_records', mKey, 'items'))
          )
        );

        snapshots.forEach(snap => {
          snap.forEach(docSnap => {
            const d = docSnap.data();
            const prev = Number(d.previous) || 0;
            const rec = Number(d.received) || 0;
            const curr = Number(d.current) || 0;
            const outgoing = Math.max(0, (prev + rec) - curr);
            
            if (!itemOutgoings[docSnap.id]) itemOutgoings[docSnap.id] = [];
            itemOutgoings[docSnap.id].push(outgoing);
          });
        });

        const smartMins: Record<string, number> = {};
        const averages: Record<string, number> = {};
        Object.entries(itemOutgoings).forEach(([id, outs]) => {
          if (outs.length === 0) return;
          const totalOut = outs.reduce((a, b) => a + b, 0);
          const avg = totalOut / outs.length;
          smartMins[id] = Math.max(1, Math.ceil(avg * 1.2));
          averages[id] = avg;
        });
        setHistoricalMinStock(smartMins);
        setRawAverages(averages);
      } catch (e) {
        console.error("Erro ao calcular estoque inteligente:", e);
      }
    }
    calculateSmartMinStock();
  }, [db, activeUserId, selectedMonth, isMounted]);

  const customItemsQuery = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return collection(db, 'users', activeUserId, 'inventory');
  }, [db, activeUserId]);

  const { data: customDefinitions } = useCollection(customItemsQuery);

  const monthItemsQuery = useMemoFirebase(() => {
    if (!db || !activeUserId || !monthKey || !isMounted) return null;
    return collection(db, 'users', activeUserId, 'monthly_records', monthKey, 'items');
  }, [db, activeUserId, monthKey, isMounted]);

  const { data: remoteItems, isLoading: isFetchingData } = useCollection(monthItemsQuery);

  const filteredItems = useMemo(() => {
    if (!remoteItems && !isFetchingData) return [];
    
    const finalBuffer: InventoryItem[] = [];
    const officialIds = new Set(OFFICIAL_PUBLICATIONS.map((pub, idx) => pub.code || pub.abbr || `item_${idx}`));

    let lastCategory: any = null;
    let itemsInCategory: InventoryItem[] = [];

    OFFICIAL_PUBLICATIONS.forEach((pub, idx) => {
      const id = pub.code || pub.abbr || `item_${idx}`;

      if (pub.isCategory) {
        if (lastCategory && itemsInCategory.length > 0) {
          finalBuffer.push(lastCategory);
          finalBuffer.push(...itemsInCategory);
        }
        lastCategory = { ...pub, id: `cat_${idx}` };
        itemsInCategory = [];

        if (customDefinitions) {
          const categoryCustomItems = customDefinitions
            .filter(cd => cd.category === pub.category && !officialIds.has(cd.id))
            .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));

          categoryCustomItems.forEach(cd => {
            const remoteCustom = remoteItems?.find(i => i.id === cd.id);
            const rec = Number(remoteCustom?.received) || 0;
            const curr = Number(remoteCustom?.current) || 0;
            if (curr > 0 || rec > 0) {
              itemsInCategory.push({ ...cd, received: rec, current: curr } as InventoryItem);
            }
          });
        }
        return;
      }

      const remote = remoteItems?.find(i => i.id === id);
      const rec = Number(remote?.received) || 0;
      const curr = Number(remote?.current) || 0;

      if (curr > 0 || rec > 0) {
        itemsInCategory.push({
          ...pub,
          id,
          received: rec,
          current: curr,
        } as InventoryItem);
      }
    });

    if (lastCategory && itemsInCategory.length > 0) {
      finalBuffer.push(lastCategory);
      finalBuffer.push(...itemsInCategory);
    }

    return finalBuffer;
  }, [remoteItems, customDefinitions, isFetchingData]);

  const handleDownloadPDF = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    
    toast({
      title: "Preparando PDF...",
      description: "Ajustando para caber em uma página",
    });

    try {
      const jspdfModule = await import('jspdf');
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;
      const html2canvas = (await import('html2canvas')).default;

      const element = document.getElementById('report-content');
      if (!element) throw new Error('Elemento não encontrado');

      const scale = 2;
      const canvas = await html2canvas(element, {
        scale: scale,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 1200,
        onclone: cleanOklabForHtml2Canvas,
      });

      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });

      const margin = 10;
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const availableWidth = pdfWidth - (margin * 2);
      const availableHeight = pdfHeight - (margin * 2);

      const contentWidth = canvas.width;
      const contentHeight = canvas.height;
      const ratio = Math.min(availableWidth / contentWidth, availableHeight / contentHeight);
      
      const imgWidth = contentWidth * ratio;
      const imgHeight = contentHeight * ratio;
      const xPos = margin + (availableWidth - imgWidth) / 2;

      const imgData = canvas.toDataURL('image/jpeg', 0.7);
      pdf.addImage(imgData, 'JPEG', xPos, margin, imgWidth, imgHeight);
      
      const now = new Date();
      const timestamp = format(now, "dd/MM/yyyy HH:mm");
      pdf.setFontSize(7);
      pdf.setTextColor(150);
      pdf.text(`Impresso por S-28 Digital em ${timestamp}`, pdfWidth - margin, pdfHeight - 5, { align: 'right' });
      
      const fileDate = format(new Date(), 'yyyy-MM-dd');
      pdf.save(`Revisao_Inventario_${monthKey}_${fileDate}.pdf`);

      toast({
        title: "Download concluído!",
        description: "O documento foi salvo em página única.",
      });

    } catch (error) {
      console.error('Erro ao baixar documento:', error);
      toast({
        variant: "destructive",
        title: "Erro ao baixar",
        description: "Não foi possível gerar o PDF.",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  if (!isMounted || !selectedMonth) return null;

  if (isUserLoading || isCheckingHelper || !user) {
    return <div className="p-20 text-center"><Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" /></div>;
  }

  return (
    <div className="min-h-screen bg-neutral-50 pt-24 pb-6 px-6 font-body print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto space-y-6">
        
        <div className="pb-4 pt-2 flex flex-col sm:flex-row sm:items-start justify-between gap-4 print:hidden text-left">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <h1 className="text-xl font-black uppercase tracking-tight font-headline">Revisão do inventário</h1>
            </div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Esta página irá ajudar a revisar se as quantidades estão corretas do Relatório de inventário no JW Hub
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center bg-white p-1 rounded-lg border shadow-sm print:hidden">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setSelectedMonth(prev => prev ? subMonths(prev, 1) : null)} 
                className="h-8 w-8"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              
              <Popover open={isMonthPopoverOpen} onOpenChange={setIsMonthPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button variant="ghost" className="h-8 px-3 font-black text-[10px] uppercase tracking-widest gap-2">
                    <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                    {monthLabel}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-3" align="center">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedMonth(prev => prev ? subYears(prev, 1) : null)}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="text-[10px] font-black uppercase tracking-widest text-foreground">{format(displayMonth, 'yyyy')}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedMonth(prev => prev ? addYears(prev, 1) : null)}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {Array.from({ length: 12 }).map((_, i) => {
                        const date = setMonth(displayMonth, i);
                        const isSelected = displayMonth.getMonth() === i;
                        return (
                          <Button 
                            key={i} 
                            variant={isSelected ? "default" : "ghost"} 
                            className={cn("h-9 text-[10px] font-bold uppercase", isSelected && "bg-primary text-primary-foreground")} 
                            onClick={() => { setSelectedMonth(date); setIsMonthPopoverOpen(false); }}
                          >
                            {format(date, 'MMM', { locale: ptBR })}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setSelectedMonth(prev => prev ? addMonths(prev, 1) : null)} 
                className="h-8 w-8"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <Button 
              onClick={handleDownloadPDF} 
              disabled={isDownloading || filteredItems.length === 0}
              className="gap-2 font-black uppercase text-[10px] tracking-widest h-10 shadow-md transition-all active:scale-95"
            >
              {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Baixar PDF
            </Button>
          </div>
        </div>

        <Card id="report-content" className="border-none shadow-xl overflow-hidden print:shadow-none print:border border-black bg-white pdf-export-content">
          <CardHeader className="bg-white border-b border-neutral-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4">
            <div className="text-left space-y-1">
              <CardTitle className="uppercase font-black text-base">Resumo de Saldo Físico</CardTitle>
              <CardDescription className="uppercase font-bold text-[10px] tracking-widest text-muted-foreground">
                Competência: {monthLabel}
              </CardDescription>
            </div>
            {helperInvite && (
              <div className="bg-accent/10 border border-accent/20 px-3 py-1 rounded-lg flex items-center gap-2 print:hidden">
                <ShieldCheck className="h-3 w-3 text-accent-foreground" />
                <span className="text-[8px] font-black uppercase text-accent-foreground tracking-widest">
                  {ownerProfile?.congregation ? `Congregação ${ownerProfile.congregation}` : `Ajudante de ${helperInvite.ownerName}`}
                </span>
              </div>
            )}
          </CardHeader>
          <CardContent className="p-0">
            {isFetchingData ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Gerando relatório...</p>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="py-20 text-center space-y-4">
                <div className="bg-neutral-50 p-6 rounded-full w-fit mx-auto">
                  <Info className="h-12 w-12 text-neutral-200" />
                </div>
                <p className="text-neutral-400 font-bold uppercase text-[10px] tracking-widest">Nenhuma movimentação no mês selecionado</p>
              </div>
            ) : (
              <Table className="border-black border-separate border-spacing-0">
                <TableHeader className="bg-neutral-50/50">
                  <TableRow className="border-b border-black">
                    <TableHead className="w-[80px] font-black uppercase text-[9px] text-center border-r border-b border-black h-10">N.º</TableHead>
                    <TableHead className="font-black uppercase text-[9px] border-r border-b border-black h-10">Publicação</TableHead>
                    <TableHead className="w-[80px] font-black uppercase text-[9px] text-center border-r border-b border-black bg-neutral-100/50 h-10 leading-tight">Recebido</TableHead>
                    <TableHead className="w-[80px] font-black uppercase text-[9px] text-center border-b border-black bg-accent/5 h-10 leading-tight">Atual</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    if (item.isCategory) {
                      return (
                        <TableRow key={item.id} className="bg-neutral-100/80 hover:bg-neutral-100/80 border-b border-black">
                          <TableCell colSpan={4} className="py-2 px-4 font-black text-[11px] uppercase text-neutral-600 tracking-widest text-left">
                            {item.item}
                          </TableCell>
                        </TableRow>
                      );
                    }

                    const isSelected = selectedRowId === item.id;
                    const imagePlaceholder = item.imageKey ? PlaceHolderImages.find(img => img.id === item.imageKey) : null;
                    const rawAvg = rawAverages[item.id] || 0;
                    
                    return (
                      <TableRow 
                        key={item.id} 
                        onClick={() => setSelectedRowId(isSelected ? null : item.id)}
                        className={cn(
                          "hover:bg-accent/5 transition-all border-none cursor-pointer",
                          isSelected && "bg-primary/20 hover:bg-primary/25"
                        )}
                      >
                        <TableCell className="text-center font-bold text-[10px] text-neutral-400 border-r border-b border-black p-1 leading-tight">
                          <Popover>
                            <PopoverTrigger asChild>
                              <div className="cursor-help hover:text-primary transition-colors py-1">
                                {item.code || '---'}
                              </div>
                            </PopoverTrigger>
                            <PopoverContent className="w-80 p-6 space-y-6 shadow-2xl border-primary/20 bg-white" align="center">
                              <div className="flex items-center gap-2 border-b border-neutral-100 pb-2 text-left">
                                <TrendingUp className="h-4 w-4 text-primary" />
                                <span className="text-sm font-black uppercase tracking-widest">Análise de Movimento</span>
                              </div>
                              <div className="space-y-4 text-left">
                                <p className="text-sm font-black uppercase text-foreground leading-tight border-l-2 border-primary pl-2">{item.item}</p>
                                <div className="flex justify-between items-center">
                                  <span className="text-sm font-bold text-muted-foreground uppercase">Média Mensal (12 meses):</span>
                                  <span className="text-lg font-black text-primary">{rawAvg > 0 ? rawAvg.toFixed(1) : '0'} un.</span>
                                </div>
                                <div className="flex justify-between items-center bg-primary/5 p-3 rounded-lg">
                                  <span className="text-sm font-bold text-primary uppercase">Estoque Sugerido (3 meses):</span>
                                  <span className="text-xl font-black text-primary">{Math.ceil(rawAvg * 3)} un.</span>
                                </div>
                                <p className="text-xs font-bold text-muted-foreground uppercase leading-relaxed text-justify bg-neutral-50 p-3 rounded border border-neutral-100 italic">
                                  "Geralmente, a média do movimento mensal deve ser usada como base para determinar quantos exemplares deverão ser pedidos de modo a manter um estoque de publicações para no máximo três meses."
                                </p>
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell className="border-r border-b border-black p-1 px-3 text-left leading-tight">
                          <div className="flex justify-between items-center">
                            {imagePlaceholder ? (
                              <Popover>
                                <PopoverTrigger asChild>
                                  <span className={cn(
                                    "font-bold text-[11px] uppercase cursor-pointer transition-colors leading-tight",
                                    (item.current || 0) === 0 ? "text-destructive" : "text-foreground hover:text-primary"
                                  )}>
                                    {item.item}
                                  </span>
                                </PopoverTrigger>
                                <PopoverContent side="top" className="p-0 border-none shadow-2xl overflow-hidden rounded-lg w-[180px]">
                                  <div className="relative aspect-[2/3] bg-neutral-50 p-2">
                                    <div className="relative w-full h-full rounded shadow-sm overflow-hidden">
                                      <Image 
                                        src={imagePlaceholder.imageUrl} 
                                        alt={imagePlaceholder.description} 
                                        fill 
                                        sizes="180px" 
                                        className="object-contain" 
                                        unoptimized 
                                      />
                                    </div>
                                  </div>
                                </PopoverContent>
                              </Popover>
                            ) : (
                              <span className={cn(
                                "font-bold text-[11px] uppercase leading-tight",
                                (item.current || 0) === 0 && "text-destructive"
                              )}>{item.item}</span>
                            )}
                            {item.abbr && <span className="text-[10px] font-black bg-neutral-100 text-neutral-600 px-2 py-0.5 rounded ml-2 leading-tight border border-neutral-200/50">{item.abbr}</span>}
                          </div>
                        </TableCell>
                        <TableCell className={cn(
                          "text-center font-black text-xs border-r border-b border-black bg-neutral-100/50 p-1 leading-tight",
                          (item.received || 0) === 0 && "text-neutral-300 font-normal"
                        )}>
                          {formatNumber(item.received)}
                        </TableCell>
                        <TableCell className={cn(
                          "text-center font-black text-xs border-b border-black bg-accent/5 p-1 leading-tight",
                          (item.current || 0) === 0 && "text-destructive"
                        )}>
                          {formatNumber(item.current)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center gap-2 p-3 bg-primary/5 rounded-xl border border-primary/10 print:hidden text-left">
          <Info className="h-3.5 w-3.5 text-primary shrink-0" />
          <p className="text-[9px] font-bold text-muted-foreground uppercase leading-tight">
            Esta revisão oculta automaticamente publicações que não possuem estoque inicial, final ou recebimentos no período selecionado. Clique no nome da publicação para ver a capa ou no código para ver a média mensal.
          </p>
        </div>
      </div>
    </div>
  );
}
