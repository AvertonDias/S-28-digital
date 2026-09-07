'use client';

import React, { useState, useMemo } from 'react';
import { useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { 
  PosterItem, 
  PosterSortOption,
  sortPosters,
  resolvePosterPublication 
} from '@/lib/poster-utils';
import { 
  Search, 
  Layers, 
  ShoppingBag, 
  Tv, 
  Check, 
  ZoomIn, 
  Printer, 
  Image as ImageIcon,
  ExternalLink,
  Info,
  LayoutGrid,
  List as ListIcon,
  X,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  ArrowUpDown,
  Calendar,
  ArrowDownAZ,
  ArrowUpAZ
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import Link from 'next/link';

interface PublicPostersPageProps {
  params?: Promise<{ userId: string }> | { userId: string };
  userId?: string;
}

export default function PublicPostersPage(props: PublicPostersPageProps) {
  // Obter userId de forma síncrona segura no cliente sem causar erro de async Client Component
  const [resolvedUserId, setResolvedUserId] = useState<string>(() => {
    if (props.userId) return props.userId;
    if (props.params && 'userId' in props.params && typeof (props.params as any).userId === 'string') {
      return (props.params as any).userId;
    }
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const match = path.match(/\/(posters|cartazes)\/public\/([^/?#]+)/) || path.match(/\/public-posters\/([^/?#]+)/);
      if (match && match[2]) return match[2];
    }
    return '';
  });

  // Se vier como Promise em SSR/Next.js, resolve de forma limpa sem use()
  React.useEffect(() => {
    if (props.userId) {
      setResolvedUserId(props.userId);
    } else if (props.params) {
      if ('then' in props.params && typeof props.params.then === 'function') {
        props.params.then((p) => {
          if (p?.userId) setResolvedUserId(p.userId);
        });
      } else if ('userId' in props.params && typeof props.params.userId === 'string') {
        setResolvedUserId(props.params.userId);
      }
    } else if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const match = path.match(/\/(posters|cartazes)\/public\/([^/?#]+)/) || path.match(/\/public-posters\/([^/?#]+)/);
      if (match && match[2]) setResolvedUserId(match[2]);
    }
  }, [props.userId, props.params]);

  const userId = props.userId || resolvedUserId;

  const db = useFirestore();

  // Estados locais da página pública
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'todos' | 'carrinho' | 'display'>('todos');
  const [sortBy, setSortBy] = useState<PosterSortOption>('alpha-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [zoomPoster, setZoomPoster] = useState<PosterItem | null>(null);

  // Perfil do proprietário para exibir a congregação
  const userProfileRef = useMemoFirebase(() => {
    if (!db || !userId) return null;
    return doc(db, 'users', userId);
  }, [db, userId]);

  const { data: userProfile, isLoading: isProfileLoading } = useDoc(userProfileRef);

  // Consulta da coleção de cartazes em tempo real
  const postersQuery = useMemoFirebase(() => {
    if (!db || !userId) return null;
    return collection(db, 'users', userId, 'posters');
  }, [db, userId]);

  const { data: postersData, isLoading: isPostersLoading } = useCollection(postersQuery);

  // Normalização dos dados
  const posters: PosterItem[] = useMemo(() => {
    if (!postersData) return [];
    return postersData as PosterItem[];
  }, [postersData]);

  // Filtros aplicados e ordenação
  const filteredPosters = useMemo(() => {
    const filtered = posters.filter((poster) => {
      const matchesSearch = 
        poster.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        poster.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (poster.notes && poster.notes.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesType = 
        selectedTypeFilter === 'todos' ? true :
        selectedTypeFilter === 'carrinho' ? (poster.type === 'carrinho') :
        poster.type === 'display';

      return matchesSearch && matchesType;
    });

    return sortPosters(filtered, sortBy);
  }, [posters, searchTerm, selectedTypeFilter, sortBy]);

  // Estatísticas
  const stats = useMemo(() => {
    const total = posters.length;
    const carrinho = posters.filter(p => p.type === 'carrinho').length;
    const display = posters.filter(p => p.type === 'display').length;
    const totalExemplares = posters.reduce((acc, curr) => acc + (Number(curr.quantity) || 1), 0);
    return { total, carrinho, display, totalExemplares };
  }, [posters]);

  const congregationTitle = userProfile?.congregation 
    ? `Congregação ${userProfile.congregation}` 
    : 'Testemunho Público';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="bg-neutral-50/70 min-h-screen font-body w-full pb-16 sm:pb-20 pt-4 sm:pt-8 px-3 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">

        {/* Top Header Card da Visualização Pública */}
        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-neutral-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 print:border-none print:shadow-none print:p-0">
          <div className="space-y-1.5 sm:space-y-2 text-left">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                <Layers className="h-3 w-3" />
                Catálogo de Cartazes
              </span>
              <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                <ShieldCheck className="h-3 w-3" />
                Visualização Pública
              </span>
            </div>

            <h1 className="text-xl sm:text-3xl font-black uppercase tracking-tight text-foreground font-headline leading-tight">
              {congregationTitle}
            </h1>
            <p className="text-[11px] sm:text-sm font-bold text-muted-foreground uppercase tracking-wider max-w-2xl leading-relaxed">
              Consulta pública dos cartazes e banners disponíveis para uso no carrinho e display de publicações
            </p>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-start md:self-center shrink-0 print:hidden">
            <Button
              type="button"
              variant="outline"
              onClick={handlePrint}
              className="w-full sm:w-auto h-10 sm:h-11 px-4 rounded-xl font-black uppercase text-xs tracking-wider border-neutral-200 hover:bg-neutral-100 text-neutral-700 shadow-xs"
            >
              <Printer className="h-4 w-4 mr-2" />
              Imprimir Lista
            </Button>
          </div>
        </div>

        {/* Resumo de Estoque / Estatísticas */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 print:hidden">
          <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex items-center gap-2.5 sm:gap-3.5">
            <div className="bg-blue-50 text-blue-600 p-2 sm:p-2.5 rounded-lg sm:rounded-xl border border-blue-100 shrink-0">
              <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-muted-foreground truncate">Modelos</p>
              <p className="text-lg sm:text-xl font-black text-foreground">{stats.total}</p>
            </div>
          </div>

          <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex items-center gap-2.5 sm:gap-3.5">
            <div className="bg-amber-50 text-amber-600 p-2 sm:p-2.5 rounded-lg sm:rounded-xl border border-amber-100 shrink-0">
              <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-700 truncate">Carrinho</p>
              <p className="text-lg sm:text-xl font-black text-foreground">{stats.carrinho}</p>
            </div>
          </div>

          <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex items-center gap-2.5 sm:gap-3.5">
            <div className="bg-purple-50 text-purple-600 p-2 sm:p-2.5 rounded-lg sm:rounded-xl border border-purple-100 shrink-0">
              <Tv className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-purple-700 truncate">Display</p>
              <p className="text-lg sm:text-xl font-black text-foreground">{stats.display}</p>
            </div>
          </div>
        </div>

        {/* Barra de Filtros, Busca e Alternância de Visualização */}
        <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 print:hidden">
          
          {/* Abas de Filtro por Tipo */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {(
              [
                { id: 'todos', label: 'Todos', icon: Layers, count: stats.total },
                { id: 'carrinho', label: 'Carrinho', icon: ShoppingBag, count: stats.carrinho },
                { id: 'display', label: 'Display', icon: Tv, count: stats.display },
              ] as const
            ).map((filter) => {
              const isActive = selectedTypeFilter === filter.id;
              const Icon = filter.icon;
              return (
                <button
                  key={filter.id}
                  onClick={() => setSelectedTypeFilter(filter.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all shrink-0 select-none",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-neutral-100 hover:bg-neutral-200/70 text-neutral-600 active:bg-neutral-200"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{filter.label}</span>
                  <span className={cn(
                    "ml-0.5 text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                    isActive ? "bg-white/20 text-white" : "bg-neutral-200/80 text-neutral-700"
                  )}>
                    {filter.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Campo de Busca, Seletor de Ordenação e Alternância de Modo de Visualização */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            {/* Campo de Busca */}
            <div className="relative flex-1 md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por tema ou código..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-10 text-xs font-bold uppercase tracking-wider rounded-xl bg-neutral-50 border-neutral-200"
              />
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 p-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Seletor de Ordenação */}
            <div className="w-full sm:w-48 shrink-0">
              <Select value={sortBy} onValueChange={(val) => setSortBy(val as PosterSortOption)}>
                <SelectTrigger className="h-10 text-xs font-bold uppercase tracking-wider rounded-xl bg-neutral-50 border-neutral-200">
                  <div className="flex items-center gap-1.5 truncate">
                    {sortBy.startsWith('alpha') ? (
                      <ArrowDownAZ className="h-3.5 w-3.5 text-primary shrink-0" />
                    ) : sortBy.startsWith('date') ? (
                      <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                    ) : (
                      <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    )}
                    <SelectValue placeholder="Ordenar por..." />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="alpha-asc" className="text-xs font-bold uppercase">
                    Alfabética (A → Z)
                  </SelectItem>
                  <SelectItem value="alpha-desc" className="text-xs font-bold uppercase">
                    Alfabética (Z → A)
                  </SelectItem>
                  <SelectItem value="date-desc" className="text-xs font-bold uppercase">
                    Data (Mais recentes)
                  </SelectItem>
                  <SelectItem value="date-asc" className="text-xs font-bold uppercase">
                    Data (Mais antigos)
                  </SelectItem>
                  <SelectItem value="code-asc" className="text-xs font-bold uppercase">
                    Código (A → Z)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Alternar Grade / Lista */}
            <div className="flex items-center p-1 bg-neutral-100 rounded-xl border border-neutral-200 shrink-0 self-end sm:self-auto">
              <button
                onClick={() => setViewMode('grid')}
                className={cn(
                  "p-2 rounded-lg transition-all",
                  viewMode === 'grid' ? "bg-white text-primary shadow-xs" : "text-neutral-500 hover:text-neutral-900"
                )}
                title="Modo Grade Visual"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={cn(
                  "p-2 rounded-lg transition-all",
                  viewMode === 'list' ? "bg-white text-primary shadow-xs" : "text-neutral-500 hover:text-neutral-900"
                )}
                title="Modo Lista Compacta"
              >
                <ListIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Conteúdo Principal / Listagem */}
        {isPostersLoading ? (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-12 sm:p-16 text-center border border-neutral-200/80 shadow-xs flex flex-col items-center justify-center gap-3">
            <div className="h-8 w-8 sm:h-9 sm:w-9 border-3 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">
              Carregando catálogo de cartazes...
            </p>
          </div>
        ) : filteredPosters.length === 0 ? (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-8 sm:p-16 text-center border border-neutral-200/80 shadow-xs space-y-4">
            <div className="bg-neutral-100 p-4 rounded-2xl w-14 h-14 sm:w-16 sm:h-16 mx-auto flex items-center justify-center text-neutral-400">
              <ImageIcon className="h-7 w-7 sm:h-8 sm:w-8" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h3 className="text-sm sm:text-base font-black uppercase text-foreground">
                {searchTerm || selectedTypeFilter !== 'todos' ? 'Nenhum cartaz encontrado' : 'Nenhum cartaz cadastrado'}
              </h3>
              <p className="text-xs font-bold text-muted-foreground uppercase leading-relaxed">
                {searchTerm || selectedTypeFilter !== 'todos' 
                  ? 'Tente remover os filtros ou pesquisar por outro código ou título.'
                  : 'Nenhum cartaz de testemunho público foi registrado para esta congregação ainda.'}
              </p>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          /* Grade de Cards Visuais - 2 colunas no celular para visual de catálogo moderno */
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filteredPosters.map((poster) => {
              const resolved = resolvePosterPublication(poster.code, poster.imageUrl);
              const imgUrl = poster.imageUrl || resolved.imageUrl;

              return (
                <Card 
                  key={poster.id}
                  className="overflow-hidden border border-neutral-200/90 rounded-xl sm:rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between bg-white group cursor-pointer active:scale-[0.99]"
                  onClick={() => setZoomPoster(poster)}
                >
                  <div>
                    {/* Imagem do Cartaz */}
                    <div className="relative w-full aspect-[4/5] bg-neutral-100 border-b border-neutral-100 overflow-hidden flex items-center justify-center group/img">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={poster.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain p-1.5 sm:p-2.5 transition-transform duration-300 group-hover/img:scale-105"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                            const parent = (e.target as HTMLElement).parentElement;
                            if (parent) {
                              const fallback = parent.querySelector('.fallback-container') as HTMLElement;
                              if (fallback) fallback.style.display = 'flex';
                            }
                          }}
                        />
                      ) : null}

                      {/* Fallback */}
                      <div 
                        className="fallback-container hidden flex-col items-center justify-center p-3 sm:p-6 text-center text-neutral-400 gap-1.5 sm:gap-2"
                        style={{ display: !imgUrl ? 'flex' : 'none' }}
                      >
                        <ImageIcon className="h-8 w-8 sm:h-12 sm:w-12 stroke-[1.5]" />
                        <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest text-neutral-500 line-clamp-1">
                          Sem Imagem
                        </span>
                        <span className="text-[8px] sm:text-[9px] font-mono text-neutral-400 truncate max-w-[80px]">{poster.code}</span>
                      </div>

                      {/* Botão de Zoom (sempre visível no mobile, hover no desktop) */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomPoster(poster);
                        }}
                        className="absolute bottom-2 right-2 bg-black/60 hover:bg-black text-white p-1.5 sm:p-2 rounded-lg sm:rounded-xl backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover/img:opacity-100 transition-all duration-200 shadow-sm"
                        title="Ampliar capa do cartaz"
                      >
                        <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </button>

                      {/* Badge Flutuante de Destino */}
                      <div className="absolute top-2 left-2">
                        <Badge 
                          className={cn(
                            "text-[8px] sm:text-[9px] uppercase font-black tracking-wider px-1.5 sm:px-2 py-0.5 rounded border shadow-xs",
                            poster.type === 'carrinho' 
                              ? "bg-amber-500/90 hover:bg-amber-500 text-white border-amber-600" 
                              : "bg-purple-600/90 hover:bg-purple-600 text-white border-purple-700"
                          )}
                        >
                          {poster.type === 'carrinho' ? 'Carrinho' : 'Display'}
                        </Badge>
                      </div>

                      {/* Badge de Quantidade em Estoque */}
                      <div className="absolute top-2 right-2">
                        <span className="bg-neutral-900/80 backdrop-blur-xs text-white text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2 py-0.5 rounded shadow-xs font-mono">
                          {poster.quantity || 1} un
                        </span>
                      </div>
                    </div>

                    {/* Informações Textuais */}
                    <div className="p-2.5 sm:p-4 space-y-1 sm:space-y-2 text-left">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9px] sm:text-[10px] font-mono font-black uppercase text-primary tracking-wider bg-primary/5 px-1.5 sm:px-2 py-0.5 rounded border border-primary/10 truncate">
                          {poster.code}
                        </span>

                        {poster.condition && (
                          <span className={cn(
                            "text-[8px] sm:text-[9px] font-black uppercase px-1.5 py-0.5 rounded border shrink-0",
                            poster.condition === 'novo' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                            poster.condition === 'bom' ? "bg-blue-50 text-blue-700 border-blue-200" :
                            poster.condition === 'desgastado' ? "bg-amber-50 text-amber-700 border-amber-200" :
                            "bg-rose-50 text-rose-700 border-rose-200"
                          )}>
                            {poster.condition}
                          </span>
                        )}
                      </div>

                      <h3 className="text-[11px] sm:text-xs font-black uppercase text-foreground line-clamp-2 leading-tight min-h-[1.75rem] sm:min-h-[2rem]">
                        {poster.name}
                      </h3>

                      {poster.notes && (
                        <p className="text-[9px] sm:text-[10px] text-muted-foreground font-medium line-clamp-2 bg-neutral-50 p-1.5 sm:p-2 rounded-lg border border-neutral-100 hidden sm:block">
                          {poster.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Rodapé do Card */}
                  <div className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-neutral-50/70 border-t border-neutral-100 flex items-center justify-between text-[9px] sm:text-[10px] text-muted-foreground font-bold uppercase">
                    <span className="truncate">No armário</span>
                    <span className="text-primary group-hover:underline flex items-center gap-0.5 shrink-0 ml-1">
                      Ver <ZoomIn className="h-3 w-3 inline ml-0.5" />
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          /* Modo Lista Compacta */
          <div className="bg-white rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs divide-y divide-neutral-100 overflow-hidden">
            {filteredPosters.map((poster) => {
              const resolved = resolvePosterPublication(poster.code, poster.imageUrl);
              const imgUrl = poster.imageUrl || resolved.imageUrl;

              return (
                <div 
                  key={poster.id}
                  onClick={() => setZoomPoster(poster)}
                  className="p-3 sm:p-4 hover:bg-neutral-50/80 active:bg-neutral-100 transition-colors flex items-center justify-between gap-2.5 sm:gap-4 text-left cursor-pointer group"
                >
                  {/* Thumbnail do Cartaz */}
                  <div className="relative w-10 h-12 sm:w-12 sm:h-14 bg-neutral-100 rounded-lg overflow-hidden border border-neutral-200 shrink-0 flex items-center justify-center">
                    {imgUrl ? (
                      <img 
                        src={imgUrl} 
                        alt={poster.name} 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain p-0.5" 
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 sm:h-5 sm:w-5 text-neutral-400" />
                    )}
                  </div>

                  {/* Dados do Cartaz */}
                  <div className="flex-1 min-w-0 space-y-0.5 sm:space-y-1">
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <span className="text-[9px] sm:text-[10px] font-mono font-black uppercase text-primary bg-primary/5 px-1.5 sm:px-2 py-0.5 rounded border border-primary/10">
                        {poster.code}
                      </span>
                      <Badge 
                        className={cn(
                          "text-[8px] sm:text-[9px] uppercase font-black px-1.5 py-0.2 rounded",
                          poster.type === 'carrinho' 
                            ? "bg-amber-500 text-white" 
                            : "bg-purple-600 text-white"
                        )}
                      >
                        {poster.type === 'carrinho' ? 'Carrinho' : 'Display'}
                      </Badge>
                      {poster.condition && (
                        <span className="text-[8px] sm:text-[9px] font-bold uppercase text-muted-foreground">
                          • {poster.condition}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-black uppercase text-foreground truncate group-hover:text-primary transition-colors">
                      {poster.name}
                    </p>
                    {poster.notes && (
                      <p className="text-[9px] sm:text-[10px] text-muted-foreground truncate max-w-xl">
                        {poster.notes}
                      </p>
                    )}
                  </div>

                  {/* Quantidade */}
                  <div className="text-right shrink-0">
                    <span className="text-xs sm:text-sm font-black text-foreground">
                      {poster.quantity} {poster.quantity === 1 ? 'un' : 'un'}
                    </span>
                    <p className="text-[8px] sm:text-[9px] font-bold uppercase text-muted-foreground">Estoque</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Rodapé / Informações de Acesso */}
        <div className="pt-4 sm:pt-6 border-t border-neutral-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left print:hidden">
          <p className="text-[11px] sm:text-xs font-bold text-muted-foreground uppercase">
            {congregationTitle} • Gestão de Testemunho Público
          </p>
          <Link 
            href="/login"
            className="text-[11px] sm:text-xs font-black uppercase text-primary hover:underline flex items-center gap-1.5 py-1"
          >
            <span>Acesso Administrativo (S-28 Digital)</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>

      </div>

      {/* Modal de Zoom do Cartaz */}
      {zoomPoster && (
        <Dialog open={!!zoomPoster} onOpenChange={(open) => !open && setZoomPoster(null)}>
          <DialogContent className="w-[94vw] sm:max-w-lg bg-white rounded-2xl sm:rounded-3xl p-0 overflow-hidden border border-neutral-200 shadow-2xl">
            <div className="p-3.5 sm:p-4 bg-neutral-100 border-b border-neutral-200 flex items-center justify-between text-left">
              <div>
                <DialogTitle className="text-xs sm:text-sm font-black uppercase text-foreground truncate max-w-[240px] sm:max-w-xs">
                  {zoomPoster.name}
                </DialogTitle>
                <DialogDescription className="text-[9px] sm:text-[10px] font-mono font-bold text-muted-foreground uppercase">
                  {zoomPoster.code} • Destino: {zoomPoster.type}
                </DialogDescription>
              </div>
            </div>

            <div className="p-4 sm:p-6 bg-neutral-900 flex items-center justify-center min-h-[260px] max-h-[50vh] sm:min-h-[340px] sm:max-h-[500px]">
              {(() => {
                const resolved = resolvePosterPublication(zoomPoster.code, zoomPoster.imageUrl);
                const img = zoomPoster.imageUrl || resolved.imageUrl;
                return img ? (
                  <img
                    src={img}
                    alt={zoomPoster.name}
                    referrerPolicy="no-referrer"
                    className="max-h-[44vh] sm:max-h-[460px] w-auto max-w-full object-contain rounded-lg shadow-lg"
                  />
                ) : (
                  <div className="text-center text-neutral-400 p-6 sm:p-8">
                    <ImageIcon className="h-12 w-12 sm:h-16 sm:w-16 mx-auto mb-2 opacity-50" />
                    <p className="text-xs font-black uppercase">Imagem não disponível</p>
                  </div>
                );
              })()}
            </div>

            <div className="p-4 sm:p-5 bg-white space-y-2.5 sm:space-y-3 text-left">
              <div className="grid grid-cols-2 gap-2 sm:gap-3 text-xs">
                <div className="bg-neutral-50 p-2.5 sm:p-3 rounded-xl border border-neutral-100">
                  <p className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-muted-foreground">Quantidade</p>
                  <p className="text-xs sm:text-sm font-black text-foreground mt-0.5">{zoomPoster.quantity || 1} exemplares</p>
                </div>
                <div className="bg-neutral-50 p-2.5 sm:p-3 rounded-xl border border-neutral-100">
                  <p className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-muted-foreground">Estado</p>
                  <p className="text-xs sm:text-sm font-black text-foreground capitalize mt-0.5">{zoomPoster.condition || 'Bom'}</p>
                </div>
              </div>

              {zoomPoster.notes && (
                <div className="bg-neutral-50 p-2.5 sm:p-3 rounded-xl border border-neutral-100 text-xs text-neutral-700">
                  <p className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-muted-foreground mb-0.5">Armazenamento / Local</p>
                  <p className="text-[11px] sm:text-xs font-medium leading-relaxed">{zoomPoster.notes}</p>
                </div>
              )}
            </div>

            <div className="p-3 sm:p-4 bg-neutral-50 border-t border-neutral-100 flex items-center justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setZoomPoster(null)}
                className="w-full sm:w-auto font-black uppercase text-xs tracking-wider h-10 sm:h-9 px-4 rounded-xl"
              >
                Fechar
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

    </div>
  );
}
