
'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LayoutGrid, Image as ImageIcon, Info, Calendar, Sparkles, ChevronLeft, ChevronRight, X, ZoomIn, ExternalLink } from "lucide-react";
import Image from "next/image";
import { PlaceHolderImages } from "@/lib/placeholder-images";

interface ScheduleItem {
  period: string;
  code: string;
  title: string;
  imageKey: string | null;
  jwUrl?: string;
  editionName?: string;
}

const schedulesByYear: Record<string, ScheduleItem[]> = {
  "2027": [
    { 
      period: "Janeiro - Fevereiro (2027)", 
      code: "wp23.1", 
      title: "Saúde Mental — Como a Bíblia pode ajudar", 
      editionName: "A Sentinela N.º 1 2023",
      imageKey: "wp23.1",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/sentinela-no1-2023/"
    },
    { 
      period: "Março - Abril (2027)", 
      code: "g20.2", 
      title: "Sofrimento — 5 coisas que você precisa saber", 
      editionName: "Despertai! N.º 2 2020",
      imageKey: "g20.2",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/despertai-no2-2020-jul-ago/"
    },
    { 
      period: "Maio - Junho (2027)", 
      code: "wp27.1-T", 
      title: "Nova Edição (A Sentinela)", 
      editionName: "A Sentinela N.º 1 2027",
      imageKey: null,
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/sentinela-no1-2027/"
    },
    { 
      period: "Julho - Agosto (2027)", 
      code: "g22.1", 
      title: "Um Mundo em Crise — O que você pode fazer?", 
      editionName: "Despertai! N.º 1 2022", 
      imageKey: "g22.1",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/despertai-no1-2022/"
    },
    { 
      period: "Setembro - Outubro (2027)", 
      code: "wp21.3", 
      title: "Como ter um futuro seguro?", 
      editionName: "A Sentinela N.º 3 2021",
      imageKey: "wp21.3",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/sentinela-no3-2021-set-out/"
    },
    { 
      period: "Novembro - Dezembro (2027)", 
      code: "g27.1-T", 
      title: "Nova Edição (Despertai!)", 
      editionName: "Despertai! N.º 1 2027",
      imageKey: null,
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/despertai-no1-2027/"
    }
  ],
  "2026": [
    { 
      period: "Janeiro - Fevereiro (2026)", 
      code: "wp18.3", 
      title: "Será que Deus se importa com você?", 
      editionName: "A Sentinela N.º 3 2018",
      imageKey: "wp18.3",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/sentinela-no3-2018-set-out/"
    },
    { 
      period: "Março - Abril (2026)", 
      code: "g20.1", 
      title: "Como aliviar o estresse", 
      editionName: "Despertai! N.º 1 2020",
      imageKey: "g20.1",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/despertai-no1-2020-mar-abr/"
    },
    { 
      period: "Maio - Junho (2026)", 
      code: "wp19.2", 
      title: "Você perdeu a alegria de viver?", 
      editionName: "A Sentinela N.º 2 2019",
      imageKey: "wp19.2",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/sentinela-no2-2019-maio-jun/"
    },
    { 
      period: "Julho - Agosto (2026)", 
      code: "g18.2", 
      title: "12 segredos para uma família ser feliz", 
      editionName: "Despertai! N.º 2 2018",
      imageKey: "g18.2",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/despertai-no2-2018-jul-ago/"
    },
    { 
      period: "Setembro - Outubro (2026)", 
      code: "wp26.1", 
      title: "A Sentinela N.º 1 2026", 
      editionName: "A Sentinela N.º 1 2026",
      imageKey: "wp26.1",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/sentinela-no1-2026/"
    },
    { 
      period: "Novembro - Dezembro (2026)", 
      code: "g26.1", 
      title: "Despertai! N.º 1 2026", 
      editionName: "Despertai! N.º 1 2026",
      imageKey: "g26.1",
      jwUrl: "https://www.jw.org/pt/biblioteca/revistas/despertai-no1-2026/"
    }
  ]
};

export default function MagazineDisplayPage() {
  const [selectedYear, setSelectedYear] = useState<string>(() => {
    const realYear = String(new Date().getFullYear());
    return schedulesByYear[realYear] ? realYear : (schedulesByYear["2026"] ? "2026" : "2027");
  });
  const [highlightedCode, setHighlightedCode] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<ScheduleItem | null>(null);

  const displaySchedule = schedulesByYear[selectedYear] || schedulesByYear["2026"] || schedulesByYear["2027"];

  const handleCardClick = (item: ScheduleItem) => {
    setHighlightedCode(item.code);
    setModalItem(item);
  };

  const handleNavigateModal = (direction: 'prev' | 'next') => {
    if (!modalItem) return;
    const currentIndex = displaySchedule.findIndex(i => i.code === modalItem.code);
    if (currentIndex === -1) return;
    
    let newIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (newIndex < 0) newIndex = displaySchedule.length - 1;
    if (newIndex >= displaySchedule.length) newIndex = 0;

    const nextItem = displaySchedule[newIndex];
    setModalItem(nextItem);
    setHighlightedCode(nextItem.code);
  };

  const modalImagePlaceholder = modalItem?.imageKey ? PlaceHolderImages.find(img => img.id === modalItem.imageKey) : null;

  return (
    <div className="min-h-screen bg-neutral-50 pt-24 pb-12 px-6 font-body">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 p-2.5 rounded-xl">
              <LayoutGrid className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight font-headline">
                Programação de Exibição {selectedYear}
              </h1>
              <p className="text-xs text-muted-foreground font-semibold">
                Clique em qualquer revista para destacar e ver os detalhes
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 bg-white p-1 rounded-xl shadow-xs border border-neutral-200 self-start sm:self-auto">
            {Object.keys(schedulesByYear).sort().map((year) => (
              <button
                key={year}
                onClick={() => {
                  setSelectedYear(year);
                  setHighlightedCode(null);
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedYear === year 
                    ? "bg-primary text-primary-foreground shadow-sm" 
                    : "text-neutral-600 hover:bg-neutral-100"
                }`}
              >
                {year}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displaySchedule.map((item, idx) => {
            const isHighlighted = highlightedCode === item.code;
            const imagePlaceholder = item.imageKey ? PlaceHolderImages.find(img => img.id === item.imageKey) : null;
            
            return (
              <Card 
                key={idx}
                onClick={() => handleCardClick(item)}
                className={`group relative overflow-hidden transition-all duration-300 cursor-pointer text-left ${
                  isHighlighted 
                    ? "ring-4 ring-primary shadow-2xl scale-[1.03] border-primary bg-primary/[0.02]" 
                    : "border-neutral-200/80 shadow-md hover:shadow-xl hover:scale-[1.02] bg-white hover:border-primary/40"
                }`}
              >
                {isHighlighted && (
                  <div className="absolute top-3 right-3 z-10">
                    <Badge className="bg-primary text-primary-foreground font-bold shadow-md flex items-center gap-1 text-[11px] px-2.5 py-0.5 animate-pulse">
                      <Sparkles className="h-3 w-3" />
                      Destaque
                    </Badge>
                  </div>
                )}

                <CardHeader className={`p-4 border-b space-y-1.5 transition-colors ${
                  isHighlighted ? "bg-primary/15 border-primary/20" : "bg-primary/5 border-primary/10 group-hover:bg-primary/10"
                }`}>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-blue-800 shrink-0" />
                    <p className="text-[11px] font-black uppercase tracking-[0.1em] text-blue-800 truncate">
                      {item.period}
                    </p>
                  </div>
                  <CardTitle className="text-sm font-bold uppercase line-clamp-1 group-hover:text-primary transition-colors">
                    {item.title}
                  </CardTitle>
                  <div className="flex items-center justify-between pt-0.5">
                    <CardDescription className="text-[11px] font-black opacity-75">
                      CÓDIGO: {item.code}
                    </CardDescription>
                    <span className="text-[10px] font-bold text-primary/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                      <ZoomIn className="h-3 w-3" /> Ver capa
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  <div className="relative aspect-[3/4] bg-neutral-100 flex items-center justify-center overflow-hidden">
                    {imagePlaceholder ? (
                      <Image 
                        src={imagePlaceholder.imageUrl} 
                        alt={item.title} 
                        fill 
                        className="object-contain p-4 group-hover:scale-105 transition-transform duration-300" 
                        unoptimized 
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-neutral-400 p-6 text-center">
                        <div className="p-3 rounded-full bg-neutral-200/60">
                          <ImageIcon className="h-8 w-8 text-neutral-400" />
                        </div>
                        <span className="text-[11px] font-black uppercase tracking-widest text-neutral-500">
                          Sem imagem da capa
                        </span>
                        <span className="text-[10px] text-neutral-400 font-semibold">
                          (Exibir conforme orientação)
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Fullscreen Spotlight Dialog */}
        <Dialog open={!!modalItem} onOpenChange={(open) => !open && setModalItem(null)}>
          <DialogContent 
            hideCloseButton 
            className="w-screen h-screen max-w-none sm:max-w-none m-0 rounded-none border-none p-0 flex flex-col bg-neutral-950 text-white top-0 left-0 translate-x-0 translate-y-0 z-50 overflow-hidden shadow-none gap-0"
          >
            {modalItem && (
              <div className="w-full h-full flex flex-col justify-between">
                {/* Header */}
                <DialogHeader className="px-6 py-4 bg-neutral-900/90 backdrop-blur-md border-b border-neutral-800 shrink-0 space-y-2">
                  <div className="max-w-5xl mx-auto w-full">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-sky-400 shrink-0" />
                        <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-sky-300">
                          {modalItem.period}
                        </span>
                      </div>
                      <Badge variant="secondary" className="bg-sky-500/20 text-sky-200 font-mono font-bold text-xs sm:text-sm border border-sky-400/30 px-3 py-0.5">
                        {modalItem.code}
                      </Badge>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                      <DialogTitle className="text-xl sm:text-2xl lg:text-3xl font-black uppercase tracking-tight text-white leading-tight">
                        {modalItem.title}
                      </DialogTitle>
                      
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs text-neutral-400 font-semibold hidden md:inline">
                          {modalItem.editionName || 'Edição oficial'}
                        </span>
                        {modalItem.jwUrl && (
                          <a 
                            href={modalItem.jwUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 hover:text-white font-bold text-xs transition-colors border border-sky-400/30 shadow-xs"
                          >
                            Abrir no JW.ORG <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </DialogHeader>

                {/* Main Large Visual Stage */}
                <div className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-radial from-neutral-900 to-neutral-950 overflow-hidden relative">
                  {modalImagePlaceholder ? (
                    <div className="relative w-full h-[calc(100vh-210px)] max-h-[750px] max-w-2xl flex items-center justify-center">
                      <Image
                        src={modalImagePlaceholder.imageUrl}
                        alt={modalItem.title}
                        fill
                        className="object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.8)] filter rounded-lg"
                        priority
                        unoptimized
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-4 p-8 sm:p-12 text-center bg-neutral-900/80 rounded-2xl border border-neutral-800 w-full max-w-lg shadow-2xl">
                      <div className="p-5 rounded-2xl bg-neutral-800/80 border border-neutral-700">
                        <ImageIcon className="h-16 w-16 text-neutral-400" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-black text-white uppercase text-base sm:text-lg">
                          Sem Imagem Oficial da Capa
                        </h4>
                        <p className="text-xs sm:text-sm text-neutral-400 font-medium max-w-md">
                          Utilize o código da publicação <strong className="text-sky-300 font-mono">{modalItem.code}</strong> para identificar o lote no inventário.
                        </p>
                      </div>
                      <p className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                        {modalItem.editionName}
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="px-6 py-4 bg-neutral-900/90 backdrop-blur-md border-t border-neutral-800 shrink-0">
                  <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
                    <Button
                      variant="outline"
                      size="default"
                      onClick={() => handleNavigateModal('prev')}
                      className="font-bold text-xs sm:text-sm flex items-center gap-2 bg-neutral-800 hover:bg-neutral-700 text-white border-neutral-700 hover:border-neutral-600 px-4 py-2"
                    >
                      <ChevronLeft className="h-4 w-4" /> Anterior
                    </Button>

                    <Button
                      variant="default"
                      size="default"
                      onClick={() => setModalItem(null)}
                      className="font-black text-xs sm:text-sm px-8 py-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg tracking-wide uppercase"
                    >
                      Fechar
                    </Button>

                    <Button
                      variant="outline"
                      size="default"
                      onClick={() => handleNavigateModal('next')}
                      className="font-bold text-xs sm:text-sm flex items-center gap-2 bg-neutral-800 hover:bg-neutral-700 text-white border-neutral-700 hover:border-neutral-600 px-4 py-2"
                    >
                      Próxima <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Card className="bg-white border-l-4 border-l-primary shadow-sm">
          <CardContent className="p-6 flex items-start gap-4">
            <div className="bg-primary/10 p-3 rounded-full shrink-0">
              <Info className="h-6 w-6 text-primary" />
            </div>
            <div className="space-y-2">
              <h3 className="font-black uppercase text-sm tracking-tight">Dica para o Balcão</h3>
              <p className="text-xs text-muted-foreground font-bold leading-relaxed uppercase">
                Mantenha estas revistas em destaque no balcão de publicações durante os meses indicados. 
                Isso ajuda na uniformidade da congregação e incentiva a distribuição dos itens recomendados para o período.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
