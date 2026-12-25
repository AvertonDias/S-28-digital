'use client';

import React, { useState, useMemo } from 'react';
import { useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc, getDoc } from 'firebase/firestore';
import { isValidInviteIdFormat } from '@/lib/invite-token';
import { 
  PosterItem, 
  PosterSortOption,
  PosterDisplaySuggestion,
  POSTER_DISPLAY_SUGGESTIONS,
  sortPosters,
  resolvePosterPublication,
  getBasePublicationCoverUrl,
  detectPosterLanguage,
  cleanPosterCode,
  getPosterSuggestionStatus,
  getCloudinaryPosterUrl,
  getVerticalPosterUrl,
  getPosterImageUrl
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
  ImageOff,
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
  ArrowUpAZ,
  BookOpen,
  Globe,
  Loader2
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

const getConditionBadge = (condition?: 'novo' | 'bom' | 'desgastado' | 'substituir') => {
  const cond = condition || 'bom';
  switch (cond) {
    case 'novo':
      return (
        <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md font-bold flex items-center gap-1 shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          ✨ Novo
        </span>
      );
    case 'bom':
      return (
        <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md font-bold flex items-center gap-1 shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          👍 Bom
        </span>
      );
    case 'desgastado':
      return (
        <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-md font-bold flex items-center gap-1 shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          😐 Desgastado
        </span>
      );
    case 'substituir':
      return (
        <span className="text-[10px] bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md font-bold flex items-center gap-1 shrink-0 animate-pulse">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          ⚠️ Substituir
        </span>
      );
    default:
      return null;
  }
};

function safeDecodeParam(raw: string): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function extractPathUserId(path: string): string {
  const primary = path.match(/^\/(?:posters|cartazes)\/public\/([^/?#]+)/);
  if (primary?.[1]) return primary[1];
  const fallback = path.match(/^\/public-posters\/([^/?#]+)/);
  if (fallback?.[1]) return fallback[1];
  return '';
}

export default function PublicPostersPage(props: PublicPostersPageProps) {
  // Obter userId de forma síncrona segura no cliente sem causar erro de async Client Component
  const [resolvedUserId, setResolvedUserId] = useState<string>(() => {
    if (props.userId) return safeDecodeParam(props.userId);
    if (props.params && 'userId' in props.params && typeof (props.params as any).userId === 'string') {
      return safeDecodeParam((props.params as any).userId);
    }
    if (typeof window !== 'undefined') {
      return safeDecodeParam(extractPathUserId(window.location.pathname));
    }
    return '';
  });

  // Se vier como Promise em SSR/Next.js, resolve de forma limpa sem use()
  React.useEffect(() => {
    if (props.userId) {
      setResolvedUserId(safeDecodeParam(props.userId));
    } else if (props.params) {
      if ('then' in props.params && typeof props.params.then === 'function') {
        props.params.then((p) => {
          if (p?.userId) setResolvedUserId(safeDecodeParam(p.userId));
        });
      } else if ('userId' in props.params && typeof props.params.userId === 'string') {
        setResolvedUserId(safeDecodeParam(props.params.userId));
      }
    } else if (typeof window !== 'undefined') {
      const extracted = safeDecodeParam(extractPathUserId(window.location.pathname));
      if (extracted) setResolvedUserId(extracted);
    }
  }, [props.userId, props.params]);

  const paramId = safeDecodeParam(props.userId || resolvedUserId);
  const db = useFirestore();

  const [effectiveUserId, setEffectiveUserId] = useState<string>('');
  const [isResolvingSlug, setIsResolvingSlug] = useState<boolean>(true);

  React.useEffect(() => {
    if (!db || !paramId) {
      setEffectiveUserId(paramId);
      setIsResolvingSlug(false);
      return;
    }
    const lookupRef = doc(db, 'public_posters', paramId);
    getDoc(lookupRef).then((snap) => {
      if (snap.exists() && snap.data()?.ownerId) {
        setEffectiveUserId(snap.data().ownerId);
      } else {
        setEffectiveUserId(paramId);
      }
      setIsResolvingSlug(false);
    }).catch(() => {
      setEffectiveUserId(paramId);
      setIsResolvingSlug(false);
    });
  }, [db, paramId]);

  const userId = effectiveUserId;
  const isValidUserId = Boolean(userId && isValidInviteIdFormat(userId));

  // Estados locais da página pública
  const [activeMainTab, setActiveMainTab] = useState<'acervo' | 'sugestoes'>('acervo');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'todos' | 'carrinho' | 'display'>('todos');
  const [selectedLanguageFilter, setSelectedLanguageFilter] = useState<'todos' | 'pt' | 'outros'>('todos');
  const [selectedConditionFilter, setSelectedConditionFilter] = useState<'todos' | 'novo' | 'bom' | 'desgastado' | 'substituir'>('todos');
  const [sortBy, setSortBy] = useState<PosterSortOption>('alpha-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [zoomPoster, setZoomPoster] = useState<PosterItem | null>(null);

  // Estados da aba de sugestões de exibição
  const [suggestionFilter, setSuggestionFilter] = useState<'todas' | 'futuras' | 'passadas' | 'no-acervo' | 'falta-acervo'>('todas');
  const [suggestionSearch, setSuggestionSearch] = useState('');

  // Metadado público mínimo para exibir o nome da congregação sem expor perfil privado
  const userProfileRef = useMemoFirebase(() => {
    if (!db || !isValidUserId) return null;
    return doc(db, 'users', userId, 'public_meta', 'posters');
  }, [db, isValidUserId, userId]);

  const { data: userProfile, isLoading: isProfileLoading, error: profileError } = useDoc(userProfileRef);

  // Consulta da coleção de cartazes em tempo real
  const postersQuery = useMemoFirebase(() => {
    if (!db || !isValidUserId) return null;
    return collection(db, 'users', userId, 'posters');
  }, [db, isValidUserId, userId]);

  const { data: postersData, isLoading: isPostersLoading, error: postersError } = useCollection(postersQuery);

  // Normalização dos dados
  const posters: PosterItem[] = useMemo(() => {
    if (!postersData) return [];
    return postersData as PosterItem[];
  }, [postersData]);

  // Filtros aplicados e ordenação
  const filteredPosters = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    const filtered = posters.filter((poster) => {
      const langInfo = detectPosterLanguage(poster.code);

      const matchesSearch = 
        !term ||
        poster.name.toLowerCase().includes(term) ||
        poster.code.toLowerCase().includes(term) ||
        langInfo.name.toLowerCase().includes(term) ||
        langInfo.code.toLowerCase() === term ||
        (poster.notes && poster.notes.toLowerCase().includes(term));

      const matchesType = 
        selectedTypeFilter === 'todos' ? true :
        selectedTypeFilter === 'carrinho' ? (poster.type === 'carrinho') :
        poster.type === 'display';

      const matchesLanguage = 
        selectedLanguageFilter === 'todos' ? true :
        selectedLanguageFilter === 'pt' ? langInfo.isPortuguese :
        !langInfo.isPortuguese;

      const matchesCondition = 
        selectedConditionFilter === 'todos' ? true :
        (poster.condition || 'bom') === selectedConditionFilter;

      return matchesSearch && matchesType && matchesLanguage && matchesCondition;
    });

    return sortPosters(filtered, sortBy);
  }, [posters, searchTerm, selectedTypeFilter, selectedLanguageFilter, selectedConditionFilter, sortBy]);

  // Estatísticas
  const stats = useMemo(() => {
    const total = posters.length;
    const carrinho = posters.filter(p => p.type === 'carrinho').length;
    const display = posters.filter(p => p.type === 'display').length;
    const portugues = posters.filter(p => detectPosterLanguage(p.code).isPortuguese).length;
    const outrosIdiomas = posters.filter(p => !detectPosterLanguage(p.code).isPortuguese).length;
    const totalExemplares = posters.reduce((acc, curr) => acc + (Number(curr.quantity) || 1), 0);
    return { total, carrinho, display, portugues, outrosIdiomas, totalExemplares };
  }, [posters]);

  const congregationTitle = userProfile?.congregation 
    ? `Congregação ${userProfile.congregation}` 
    : 'Testemunho Público';

  // Sugestões filtradas e estatísticas para a aba pública de sugestões (agrupadas sem duplicar imagem)
  const filteredSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const uniqueList: PosterDisplaySuggestion[] = [];

    for (const sug of POSTER_DISPLAY_SUGGESTIONS) {
      const clean = cleanPosterCode(sug.code);
      const key = `${clean}_${sug.displayPeriod}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueList.push(sug);
      }
    }

    return uniqueList.filter((sug) => {
      const status = getPosterSuggestionStatus(sug);
      const resolved = resolvePosterPublication(sug.code);
      const isPresentInInventory = posters.some((p) => {
        return p.code.toLowerCase() === sug.code.toLowerCase() || 
               cleanPosterCode(p.code) === cleanPosterCode(sug.code);
      });

      if (suggestionFilter === 'futuras' && !status.isFuture) return false;
      if (suggestionFilter === 'passadas' && !status.isPastDeadline) return false;
      if (suggestionFilter === 'no-acervo' && !isPresentInInventory) return false;
      if (suggestionFilter === 'falta-acervo' && isPresentInInventory) return false;

      if (suggestionSearch.trim()) {
        const query = suggestionSearch.toLowerCase();
        const codeMatches = sug.code.toLowerCase().includes(query);
        const periodMatches = sug.displayPeriod.toLowerCase().includes(query);
        const deadlineMatches = sug.deadlineDate?.toLowerCase().includes(query) ?? false;
        const nameMatches = resolved.name?.toLowerCase().includes(query) ?? false;
        const refMatches = resolved.publicationReference?.toLowerCase().includes(query) ?? false;
        const insertedMatches = sug.insertedBy?.toLowerCase().includes(query) ?? false;

        return codeMatches || periodMatches || deadlineMatches || nameMatches || refMatches || insertedMatches;
      }

      return true;
    });
  }, [posters, suggestionFilter, suggestionSearch]);

  const suggestionStats = useMemo(() => {
    const seen = new Set<string>();
    const uniqueList: PosterDisplaySuggestion[] = [];

    for (const s of POSTER_DISPLAY_SUGGESTIONS) {
      const clean = cleanPosterCode(s.code);
      const key = `${clean}_${s.displayPeriod}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueList.push(s);
      }
    }

    const total = uniqueList.length;
    const statusList = uniqueList.map((s) => getPosterSuggestionStatus(s));
    const futuras = statusList.filter((s) => s.isFuture).length;
    const passadas = statusList.filter((s) => s.isPastDeadline).length;
    const noAcervo = uniqueList.filter((s) => {
      return posters.some((p) => {
        return p.code.toLowerCase() === s.code.toLowerCase() || cleanPosterCode(p.code) === cleanPosterCode(s.code);
      });
    }).length;
    const faltam = total - noAcervo;

    return { total, futuras, passadas, noAcervo, faltam };
  }, [posters]);

  const handlePrint = () => {
    window.print();
  };

  const hasQueryError = Boolean(profileError || postersError);
  const isCatalogMissing =
    !isResolvingSlug &&
    isValidUserId &&
    !hasQueryError &&
    !isProfileLoading &&
    !isPostersLoading &&
    !userProfile &&
    posters.length === 0;

  const canPrintList =
    !isResolvingSlug &&
    isValidUserId &&
    !hasQueryError &&
    !isCatalogMissing &&
    !isPostersLoading &&
    posters.length > 0 &&
    (activeMainTab === 'sugestoes' || filteredPosters.length > 0);

  if (isResolvingSlug) {
    return (
      <div className="bg-neutral-50/70 min-h-screen font-body w-full py-20 px-4 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
          Carregando catálogo público...
        </p>
      </div>
    );
  }

  if (!isValidUserId || hasQueryError || isCatalogMissing) {
    const title = !isValidUserId
      ? 'Código de Catálogo Inválido'
      : hasQueryError
        ? 'Não Foi Possível Carregar o Catálogo'
        : 'Catálogo Não Encontrado';

    const description = !isValidUserId
      ? 'O código informado no link público não é válido. Peça ao responsável da congregação um link ou QR Code atualizado.'
      : hasQueryError
        ? 'Ocorreu uma falha de conexão ou permissão ao consultar os cartazes públicos. Tente novamente em instantes.'
        : 'Nenhum catálogo público de cartazes foi localizado para este código. Verifique se o link foi digitado corretamente ou peça um novo QR Code.';

    return (
      <div className="bg-neutral-50/70 min-h-screen font-body w-full py-12 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl border border-neutral-200/90 shadow-sm p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center mx-auto">
            <AlertCircle className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-lg font-black uppercase tracking-tight text-foreground font-headline">
              {title}
            </h1>
            <p className="text-xs font-medium text-muted-foreground leading-relaxed">
              {description}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            {hasQueryError && (
              <Button
                type="button"
                variant="outline"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto h-10 px-4 rounded-xl font-black uppercase text-xs tracking-wider"
              >
                Tentar Novamente
              </Button>
            )}
            <Link href="/login" className="w-full sm:w-auto">
              <Button
                type="button"
                className="w-full h-10 px-5 rounded-xl font-black uppercase text-xs tracking-wider bg-primary text-primary-foreground"
              >
                Ir para o S-28 Digital
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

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

          {canPrintList && (
            <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-start md:self-center shrink-0 print:hidden">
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
          )}
        </div>

        {/* Abas Principais de Navegação: Acervo da Congregação vs Sugestão para Exibição */}
        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-3 print:hidden">
          <button
            onClick={() => setActiveMainTab('acervo')}
            className={cn(
              "flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-150 cursor-pointer",
              activeMainTab === 'acervo'
                ? "bg-primary text-primary-foreground shadow-sm ring-1 ring-primary/20"
                : "bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 border border-neutral-200/80"
            )}
          >
            <Layers className="h-4 w-4" />
            <span>Acervo da Congregação</span>
            <span className={cn(
              "text-[10px] px-2 py-0.5 rounded-full font-bold ml-1",
              activeMainTab === 'acervo' ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-700"
            )}>
              {stats.total}
            </span>
          </button>

          <button
            onClick={() => setActiveMainTab('sugestoes')}
            className={cn(
              "flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-150 cursor-pointer",
              activeMainTab === 'sugestoes'
                ? "bg-primary text-primary-foreground shadow-sm ring-1 ring-primary/20"
                : "bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 border border-neutral-200/80"
            )}
          >
            <Calendar className="h-4 w-4" />
            <span>Sugestão para Exibição</span>
            <span className={cn(
              "text-[10px] px-2 py-0.5 rounded-full font-bold ml-1",
              activeMainTab === 'sugestoes' ? "bg-white/20 text-white" : "bg-amber-100 text-amber-900 font-extrabold"
            )}>
              {POSTER_DISPLAY_SUGGESTIONS.length}
            </span>
          </button>
        </div>

        {activeMainTab === 'acervo' ? (
          <>
            {/* Resumo de Estoque / Estatísticas */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 print:hidden">
          <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex flex-wrap items-center gap-2.5 sm:gap-3.5">
            <div className="bg-blue-50 text-blue-600 p-2 sm:p-2.5 rounded-lg sm:rounded-xl border border-blue-100 shrink-0">
              <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-muted-foreground break-words">Modelos</p>
              <p className="text-lg sm:text-xl font-black text-foreground">{stats.total}</p>
            </div>
          </div>

          <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex flex-wrap items-center gap-2.5 sm:gap-3.5">
            <div className="bg-amber-50 text-amber-600 p-2 sm:p-2.5 rounded-lg sm:rounded-xl border border-amber-100 shrink-0">
              <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-700 break-words">Carrinho</p>
              <p className="text-lg sm:text-xl font-black text-foreground">{stats.carrinho}</p>
            </div>
          </div>

          <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex flex-wrap items-center gap-2.5 sm:gap-3.5">
            <div className="bg-purple-50 text-purple-600 p-2 sm:p-2.5 rounded-lg sm:rounded-xl border border-purple-100 shrink-0">
              <Tv className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-purple-700 break-words">Display</p>
              <p className="text-lg sm:text-xl font-black text-foreground">{stats.display}</p>
            </div>
          </div>
        </div>

        {/* Barra de Filtros, Busca e Alternância de Visualização */}
        <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 print:hidden">
          
          {/* Abas de Filtro por Tipo e Idioma */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro por Destino */}
            <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl border border-neutral-200/80">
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
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-normal break-words",
                      isActive
                        ? "bg-white text-primary shadow-xs"
                        : "text-neutral-600 hover:text-neutral-900"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{filter.label}</span>
                    <span className={cn(
                      "text-[9px] px-1.5 py-0.2 rounded-full font-black",
                      isActive ? "bg-primary/10 text-primary" : "bg-neutral-200/80 text-neutral-600"
                    )}>
                      {filter.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Filtro por Idioma */}
            <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl border border-neutral-200/80">
              <button
                onClick={() => setSelectedLanguageFilter('todos')}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all whitespace-normal break-words",
                  selectedLanguageFilter === 'todos'
                    ? "bg-white text-neutral-900 shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900"
                )}
              >
                <Globe className="h-3 w-3" />
                <span>Todos</span>
              </button>

              <button
                onClick={() => setSelectedLanguageFilter('pt')}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all whitespace-normal break-words",
                  selectedLanguageFilter === 'pt'
                    ? "bg-sky-600 text-white shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900"
                )}
              >
                <span>Português (T)</span>
                <span className={cn(
                  "text-[9px] px-1.5 py-0.2 rounded-full font-black",
                  selectedLanguageFilter === 'pt' ? "bg-white/20 text-white" : "bg-neutral-200/80 text-neutral-600"
                )}>
                  {stats.portugues}
                </span>
              </button>

              <button
                onClick={() => setSelectedLanguageFilter('outros')}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all whitespace-normal break-words",
                  selectedLanguageFilter === 'outros'
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900"
                )}
              >
                <span>Outros</span>
                {stats.outrosIdiomas > 0 && (
                  <span className={cn(
                    "text-[9px] px-1.5 py-0.2 rounded-full font-black",
                    selectedLanguageFilter === 'outros' ? "bg-white/20 text-white" : "bg-amber-200 text-amber-900 font-bold"
                  )}>
                    {stats.outrosIdiomas}
                  </span>
                )}
              </button>
            </div>

            {/* Filtro por Estado de Conservação */}
            <div className="w-full shrink-0 sm:w-40">
              <Select value={selectedConditionFilter} onValueChange={(val: any) => setSelectedConditionFilter(val)}>
                <SelectTrigger className="h-9 text-[11px] font-black uppercase tracking-wider rounded-xl bg-neutral-100 border-neutral-200">
                  <div className="flex items-center gap-1.5 break-words">
                    <ShieldCheck className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                    <SelectValue placeholder="Estado" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos" className="text-xs font-bold uppercase">Todos Estados</SelectItem>
                  <SelectItem value="novo" className="text-xs font-bold uppercase">✨ Novo</SelectItem>
                  <SelectItem value="bom" className="text-xs font-bold uppercase">👍 Bom Estado</SelectItem>
                  <SelectItem value="desgastado" className="text-xs font-bold uppercase">😐 Desgastado</SelectItem>
                  <SelectItem value="substituir" className="text-xs font-bold uppercase">⚠️ Substituir</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
                  <div className="flex items-center gap-1.5 break-words">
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
              const imgUrl = getPosterImageUrl(poster.code, poster.type, poster.imageUrl);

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
                        className="fallback-container flex-col items-center justify-center p-3 sm:p-6 text-center text-neutral-400 gap-1.5 sm:gap-2"
                        style={{ display: !imgUrl ? 'flex' : 'none' }}
                      >
                        <ImageOff className="h-8 w-8 sm:h-10 sm:w-10 stroke-[1.5]" />
                        <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest text-neutral-500 line-clamp-1">
                          Imagem indisponível
                        </span>
                        <span className="text-[8px] sm:text-[9px] font-mono text-neutral-400 break-words max-w-[80px]">{poster.code}</span>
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

                      {/* Badge de Quantidade em Estoque */}
                      {poster.quantity > 1 && (
                        <div className="absolute top-2 right-2">
                          <span className="bg-neutral-900/80 backdrop-blur-xs text-white text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2 py-0.5 rounded shadow-xs font-mono">
                            {poster.quantity} un
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Informações Textuais abaixo da imagem */}
                    <div className="p-2.5 sm:p-4 space-y-1.5 sm:space-y-2 text-left">
                      {/* Linha 1: Código, Formato / Tipo, Idioma e Condição */}
                      <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                        <span className="text-[9px] sm:text-[10px] font-mono font-black uppercase text-primary tracking-wider bg-primary/10 px-1.5 sm:px-2 py-0.5 rounded border border-primary/20 break-words">
                          {poster.code}
                        </span>

                        {/* Formato / Destino */}
                        <Badge 
                          className={cn(
                            "text-[8px] sm:text-[9px] uppercase font-black tracking-wider px-1.5 sm:px-2 py-0.5 rounded border shadow-none",
                            poster.type === 'carrinho' 
                              ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600" 
                              : "bg-purple-600 hover:bg-purple-700 text-white border-purple-700"
                          )}
                        >
                          {resolved.formatInfo?.shortLabel || (poster.type === 'carrinho' ? 'Carrinho' : 'Display')}
                        </Badge>

                        {/* Idioma */}
                        {resolved.languageInfo && (
                          <span className={cn(
                            "text-[7.5px] sm:text-[8px] font-black uppercase px-1.5 py-0.5 rounded flex items-center gap-0.5 border",
                            resolved.languageInfo.isPortuguese
                              ? "bg-sky-50 text-sky-800 border-sky-200 font-bold"
                              : "bg-amber-100 text-amber-900 border-amber-300 font-extrabold"
                          )}>
                            <Globe className="h-2 w-2 shrink-0" />
                            <span>{resolved.languageInfo.name}</span>
                          </span>
                        )}

                        {/* Condição */}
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

                      {/* Linha 2: Publicação em que se baseia o cartaz */}
                      {resolved.publicationReference ? (
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomPoster({
                              ...poster,
                              name: `Capa: ${resolved.publicationReference}`,
                              imageUrl: resolved.publicationCoverUrl || getBasePublicationCoverUrl(poster.code) || resolved.imageUrl || undefined
                            });
                          }}
                          className="flex items-center gap-1 text-[9px] sm:text-[10px] font-black text-amber-950 bg-amber-50 border border-amber-200/90 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md max-w-full cursor-pointer hover:bg-amber-100/90 hover:border-amber-300 transition-all active:scale-98"
                          title="Clique para ver a capa oficial da publicação"
                        >
                          <BookOpen className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-amber-700 shrink-0" />
                          <span className="break-words">Publicação: <strong>{resolved.publicationReference}</strong></span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-neutral-600 bg-neutral-100 border border-neutral-200/80 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md max-w-full break-words">
                          <BookOpen className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-neutral-500 shrink-0" />
                          <span className="break-words">Testemunho Público</span>
                        </div>
                      )}

                      <h3 className="text-[11px] sm:text-xs font-black uppercase text-foreground break-words leading-tight min-h-[1.75rem] sm:min-h-[2rem]">
                        {poster.name}
                      </h3>

                      {poster.notes && (
                        <p className="text-[9px] sm:text-[10px] text-muted-foreground font-medium break-words bg-neutral-50 p-1.5 sm:p-2 rounded-lg border border-neutral-100 hidden sm:block">
                          {poster.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Rodapé do Card */}
                  <div className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-neutral-50/70 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-[9px] sm:text-[10px] text-muted-foreground font-bold uppercase">
                    <span className="break-words">No armário</span>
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
                  className="p-3 sm:p-4 hover:bg-neutral-50/80 active:bg-neutral-100 transition-colors flex flex-wrap items-center justify-between gap-2 gap-2.5 sm:gap-4 text-left cursor-pointer group"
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
                    <p className="text-xs sm:text-sm font-black uppercase text-foreground break-words group-hover:text-primary transition-colors">
                      {poster.name}
                    </p>
                    {resolved.publicationReference && (
                      <div className="flex items-center gap-1 text-[9px] font-black text-amber-800">
                        <BookOpen className="h-2.5 w-2.5 text-amber-600 shrink-0" />
                        <span>{resolved.publicationReference}</span>
                      </div>
                    )}
                    {poster.notes && (
                      <p className="text-[9px] sm:text-[10px] text-muted-foreground break-words max-w-xl">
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
        </>
      ) : (
          /* ABA PÚBLICA: SUGESTÃO PARA EXIBIÇÃO */
          <div className="space-y-6">
            
            {/* Banner Informativo do Cronograma */}
            <div className="bg-gradient-to-r from-amber-500/10 via-primary/5 to-purple-500/10 p-4 sm:p-6 rounded-2xl border border-amber-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="bg-amber-500 text-white p-2 rounded-xl">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-foreground">
                      Cronograma de Sugestões de Exibição
                    </h2>
                    <p className="text-xs text-muted-foreground font-bold">
                      Períodos recomendados pela Filial para uso dos cartazes no testemunho público.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
                <span className="text-xs font-black uppercase px-3 py-1 rounded-xl bg-white border border-neutral-200 text-neutral-700 shadow-xs">
                  {suggestionStats.total} Programações
                </span>
              </div>
            </div>

            {/* Cards Estatísticos da Sugestão */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 print:hidden">
              <div 
                onClick={() => setSuggestionFilter('todas')}
                className={cn(
                  "bg-white p-3.5 sm:p-4 rounded-xl border shadow-xs flex items-center gap-3 cursor-pointer transition-all hover:border-blue-300",
                  suggestionFilter === 'todas' ? "border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/20" : "border-neutral-200/80"
                )}
              >
                <div className="bg-blue-50 text-blue-600 p-2 sm:p-2.5 rounded-lg border border-blue-100 shrink-0">
                  <Calendar className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-muted-foreground break-words">Total Sugerido</p>
                  <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{suggestionStats.total}</p>
                </div>
              </div>

              <div 
                onClick={() => setSuggestionFilter(suggestionFilter === 'futuras' ? 'todas' : 'futuras')}
                className={cn(
                  "bg-white p-3.5 sm:p-4 rounded-xl border shadow-xs flex items-center gap-3 cursor-pointer transition-all hover:border-purple-300",
                  suggestionFilter === 'futuras' ? "border-purple-500 ring-2 ring-purple-500/20 bg-purple-50/20" : "border-neutral-200/80"
                )}
              >
                <div className="bg-purple-50 text-purple-600 p-2 sm:p-2.5 rounded-lg border border-purple-100 shrink-0">
                  <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-purple-700 break-words">Próximas</p>
                  <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{suggestionStats.futuras}</p>
                </div>
              </div>

              <div 
                onClick={() => setSuggestionFilter(suggestionFilter === 'no-acervo' ? 'todas' : 'no-acervo')}
                className={cn(
                  "bg-white p-3.5 sm:p-4 rounded-xl border shadow-xs flex items-center gap-3 cursor-pointer transition-all hover:border-emerald-300",
                  suggestionFilter === 'no-acervo' ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/20" : "border-neutral-200/80"
                )}
              >
                <div className="bg-emerald-50 text-emerald-600 p-2 sm:p-2.5 rounded-lg border border-emerald-100 shrink-0">
                  <Check className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-emerald-700 break-words">No Acervo</p>
                  <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{suggestionStats.noAcervo} / {suggestionStats.total}</p>
                </div>
              </div>

              <div 
                onClick={() => setSuggestionFilter(suggestionFilter === 'falta-acervo' ? 'todas' : 'falta-acervo')}
                className={cn(
                  "bg-white p-3.5 sm:p-4 rounded-xl border shadow-xs flex items-center gap-3 cursor-pointer transition-all hover:border-amber-300",
                  suggestionFilter === 'falta-acervo' ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/20" : "border-neutral-200/80"
                )}
              >
                <div className="bg-amber-50 text-amber-600 p-2 sm:p-2.5 rounded-lg border border-amber-100 shrink-0">
                  <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-700 break-words">Falta no Acervo</p>
                  <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{suggestionStats.faltam}</p>
                </div>
              </div>
            </div>

            {/* Barra de Filtros e Busca de Sugestões */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3.5 print:hidden">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'todas', label: 'Todas as Sugestões', count: suggestionStats.total },
                    { id: 'futuras', label: 'Próximas', count: suggestionStats.futuras },
                    { id: 'passadas', label: 'Anteriores', count: suggestionStats.passadas },
                    { id: 'no-acervo', label: 'Já no Acervo', count: suggestionStats.noAcervo },
                    { id: 'falta-acervo', label: 'Falta no Acervo', count: suggestionStats.faltam },
                  ] as const
                ).map((f) => {
                  const isActive = suggestionFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setSuggestionFilter(f.id)}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-normal break-words cursor-pointer",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "bg-neutral-100 text-neutral-600 hover:text-neutral-900"
                      )}
                    >
                      <span>{f.label}</span>
                      <span className={cn(
                        "text-[9px] px-1.5 py-0.2 rounded-full font-black",
                        isActive ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"
                      )}>
                        {f.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative min-w-0 w-full sm:min-w-[240px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Buscar por código, tema ou data..."
                  value={suggestionSearch}
                  onChange={(e) => setSuggestionSearch(e.target.value)}
                  className="pl-9 pr-8 h-10 text-xs font-bold rounded-xl border-neutral-200 bg-neutral-50/50 focus:bg-white"
                />
                {suggestionSearch && (
                  <button
                    onClick={() => setSuggestionSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Grade de Sugestões de Exibição */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSuggestions.map((sug) => {
                const status = getPosterSuggestionStatus(sug);
                const resolved = resolvePosterPublication(sug.code);
                const sugType = resolved.formatInfo?.suggestedType || (sug.code.toLowerCase().startsWith('hp') ? 'display' : 'carrinho');
                const imgUrl = getPosterImageUrl(sug.code, sugType);
                
                const matchingInInventory = posters.filter((p) => {
                  const cleanP = cleanPosterCode(p.code);
                  const cleanSug = cleanPosterCode(sug.code);
                  return (
                    p.code.toLowerCase() === sug.code.toLowerCase() ||
                    (Boolean(cleanP) && Boolean(cleanSug) && cleanP === cleanSug)
                  );
                });

                let carrinhoQty = 0;
                let displayQty = 0;

                matchingInInventory.forEach((p) => {
                  const pType = p.type || 'carrinho';
                  const qty = Number(p.quantity) || 1;
                  if (pType === 'carrinho') {
                    carrinhoQty += qty;
                  } else if (pType === 'display') {
                    displayQty += qty;
                  } else if (pType === 'ambos') {
                    carrinhoQty += qty;
                    displayQty += qty;
                  }
                });

                const hasCarrinho = carrinhoQty > 0;
                const hasDisplay = displayQty > 0;
                const isAnyInInventory = hasCarrinho || hasDisplay;

                return (
                  <Card 
                    key={sug.id}
                    className="overflow-hidden border border-neutral-200/90 rounded-2xl shadow-xs flex flex-col justify-between bg-white group"
                  >
                    <div>
                      {/* Topo: Período de Exibição */}
                      <div className={cn(
                        "p-3.5 border-b flex flex-wrap items-center justify-between gap-2 gap-2",
                        status.isCurrent
                          ? "bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border-emerald-200 text-emerald-950"
                          : status.isStrictlyFuture
                            ? "bg-gradient-to-r from-purple-500/15 to-indigo-500/10 border-purple-200 text-purple-950"
                            : "bg-gradient-to-r from-neutral-500/10 to-stone-500/10 border-neutral-200 text-neutral-800"
                      )}>
                        <div className="flex flex-wrap items-center gap-2 text-left min-w-0">
                          <Calendar className="h-4 w-4 shrink-0 text-primary" />
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-wider block opacity-75">
                              Período de Exibição
                            </span>
                            <span className="font-black text-xs uppercase tracking-tight block break-words">
                              {sug.displayPeriod}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {status.isCurrent && (
                            <Badge className="bg-emerald-600 text-white font-black text-[9px] uppercase tracking-wider border-emerald-700">
                              Em Exibição
                            </Badge>
                          )}
                          {status.isStrictlyFuture && (
                            <Badge className="bg-purple-600 text-white font-black text-[9px] uppercase tracking-wider border-purple-700">
                              Próxima
                            </Badge>
                          )}
                          {status.isPastDeadline && (
                            <Badge className="bg-neutral-500 text-white font-black text-[9px] uppercase tracking-wider border-neutral-600">
                              Anterior
                            </Badge>
                          )}
                          <Badge className={cn(
                            "text-white font-black text-[9px] uppercase tracking-wider shrink-0",
                            status.period.startYear >= 2027 ? "bg-purple-700 border-purple-800" : "bg-neutral-700 border-neutral-800"
                          )}>
                            {status.period.startYear}
                          </Badge>
                        </div>
                      </div>

                      {/* Imagem do Cartaz */}
                      <div className="relative w-full aspect-[4/5] bg-neutral-100 border-b border-neutral-100 overflow-hidden flex items-center justify-center group/img">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={resolved.name || sug.code}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain p-2.5 transition-transform duration-300 group-hover/img:scale-105"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center p-6 text-center text-neutral-400 gap-2">
                            <ImageOff className="h-10 w-10 stroke-[1.5]" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500">
                              Imagem indisponível
                            </span>
                            <span className="text-[9px] font-mono text-neutral-400">{sug.code}</span>
                          </div>
                        )}

                        {imgUrl && (
                          <button
                            onClick={() => setZoomPoster({
                              id: sug.id,
                              code: sug.code,
                              name: resolved.name || sug.code,
                              type: resolved.formatInfo?.suggestedType || 'carrinho',
                              quantity: sug.quantity || 1,
                              condition: 'novo',
                              imageUrl: imgUrl,
                              createdAt: new Date().toISOString(),
                            })}
                            className="absolute bottom-2.5 right-2.5 bg-black/70 hover:bg-black text-white p-2 rounded-xl backdrop-blur-xs opacity-0 group-hover/img:opacity-100 transition-all duration-200 shadow-sm cursor-pointer"
                            title="Ampliar capa do cartaz"
                          >
                            <ZoomIn className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {/* Informações Textuais */}
                      <div className="p-4 space-y-2.5 text-left">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                            {sug.code}
                          </span>



                          {resolved.languageInfo && !resolved.languageInfo.isPortuguese && (
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md flex items-center gap-1 border bg-sky-50 text-sky-800 border-sky-200">
                              <Globe className="h-2.5 w-2.5 shrink-0" />
                              <span>{resolved.languageInfo.name}</span>
                            </span>
                          )}
                        </div>

                        {resolved.publicationReference && (
                          <div 
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomPoster({
                                id: sug.id,
                                code: sug.code,
                                name: `Capa: ${resolved.publicationReference}`,
                                type: (resolved.formatInfo?.suggestedType === 'display' ? 'display' : 'carrinho') as 'carrinho' | 'display' | 'ambos',
                                quantity: sug.quantity || 1,
                                imageUrl: resolved.publicationCoverUrl || getBasePublicationCoverUrl(sug.code) || resolved.imageUrl || undefined,
                                createdAt: sug.insertedAt || new Date().toISOString()
                              });
                            }}
                            className="flex items-center gap-1.5 text-[11px] font-black text-amber-950 bg-amber-50/90 border border-amber-200 px-2.5 py-1 rounded-lg w-full cursor-pointer hover:bg-amber-100 hover:border-amber-300 transition-all active:scale-98"
                            title="Clique para ver a capa oficial da publicação"
                          >
                            <BookOpen className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                            <span className="break-words">Publicação: <strong className="text-amber-900">{resolved.publicationReference}</strong></span>
                          </div>
                        )}

                        <h4 className="font-black text-sm text-foreground uppercase break-words leading-tight">
                          {resolved.name || `Cartaz ${sug.code}`}
                        </h4>
                      </div>
                    </div>

                    {/* Rodapé: Situação no Acervo com Discriminação de Tipo */}
                    <div className="p-3 bg-neutral-50 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      {isAnyInInventory ? (
                        <div className="space-y-1 text-left min-w-0">
                          <div className="flex items-center gap-1.5 text-emerald-800 font-black text-xs">
                            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>Disponível no Acervo:</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pl-5.5">
                            {hasCarrinho && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                                <ShoppingBag className="h-2.5 w-2.5 text-amber-700" />
                                Carrinho ({carrinhoQty} un)
                              </span>
                            )}
                            {hasDisplay && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-300 shadow-2xs">
                                <Tv className="h-2.5 w-2.5 text-purple-700" />
                                Display ({displayQty} un)
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-amber-700 font-black text-xs">
                          <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          <span>Não cadastrado no acervo</span>
                        </div>
                      )}

                      {isAnyInInventory && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setActiveMainTab('acervo');
                            setSearchTerm(cleanPosterCode(sug.code) || sug.code);
                          }}
                          className="text-[11px] font-black uppercase h-8 px-3 rounded-lg border-neutral-300 hover:bg-neutral-100 text-neutral-700 self-end sm:self-center shrink-0 cursor-pointer"
                        >
                          Ver no Acervo
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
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
            <div className="p-3.5 sm:p-4 bg-neutral-100 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2 text-left">
              <div>
                <DialogTitle className="text-xs sm:text-sm font-black uppercase text-foreground break-words max-w-full sm:max-w-xs">
                  {zoomPoster.name}
                </DialogTitle>
                <DialogDescription className="text-[9px] sm:text-[10px] font-mono font-bold text-muted-foreground uppercase flex items-center gap-1.5 flex-wrap">
                  <span>{zoomPoster.code} • Destino: {zoomPoster.type}</span>
                  {resolvePosterPublication(zoomPoster.code).publicationReference && (
                    <span className="text-amber-800 font-bold bg-amber-100 px-1.5 py-0.2 rounded">
                      📖 {resolvePosterPublication(zoomPoster.code).publicationReference}
                    </span>
                  )}
                </DialogDescription>
              </div>
            </div>

            <div className="p-4 sm:p-6 bg-neutral-900 flex items-center justify-center min-h-[260px] max-h-[50vh] sm:min-h-[340px] sm:max-h-[500px]">
              {(() => {
                const resolved = resolvePosterPublication(zoomPoster.code, zoomPoster.imageUrl);
                const img = getPosterImageUrl(zoomPoster.code, zoomPoster.type, zoomPoster.imageUrl);
                return img ? (
                  <img
                    src={img}
                    alt={zoomPoster.name}
                    referrerPolicy="no-referrer"
                    className="max-h-[44vh] sm:max-h-[460px] w-auto max-w-full object-contain rounded-lg shadow-lg"
                  />
                ) : (
                  <div className="text-center text-neutral-400 p-6 sm:p-8">
                    <ImageOff className="h-12 w-12 sm:h-14 sm:w-14 mx-auto mb-2 opacity-50 stroke-[1.5]" />
                    <p className="text-xs font-black uppercase">Imagem indisponível</p>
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
