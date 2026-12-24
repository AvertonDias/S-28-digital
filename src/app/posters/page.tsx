'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  useUser, 
  useFirestore, 
  useCollection, 
  useMemoFirebase, 
  setDocumentNonBlocking, setDocumentBestEffort, 
  deleteDocumentNonBlocking,
  useDoc
} from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Plus, 
  Trash2, 
  Loader2, 
  Image as ImageIcon, 
  ImageOff, 
  Search, 
  Pencil, 
  ShoppingBag, 
  Tv, 
  Layers, 
  Check, 
  Copy, 
  ZoomIn, 
  ExternalLink, 
  Sparkles, 
  AlertCircle,
  ShieldCheck,
  LayoutGrid,
  List as ListIcon,
  BookOpen,
  QrCode,
  Share2,
  X,
  ArrowUpDown,
  Calendar,
  ArrowDownAZ,
  ArrowUpAZ,
  Globe
} from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { 
  PosterItem, 
  PosterSortOption,
  PosterDisplaySuggestion,
  POSTER_DISPLAY_SUGGESTIONS,
  sortPosters,
  resolvePosterPublication,
  getBasePublicationCoverUrl,
  detectPosterFormat,
  detectPosterLanguage,
  getCloudinaryPosterUrl,
  getVerticalPosterUrl,
  getPosterImageUrl,
  cleanPosterCode,
  getPosterSuggestionStatus,
  parseSuggestionPeriod,
  OFFICIAL_MY_JW_POSTERS 
} from '@/lib/poster-utils';
import { PosterShareModal } from '@/components/posters/PosterShareModal';
import { generateSecureInviteToken } from '@/lib/invite-token';

export default function PostersPage() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const { toast } = useToast();

  // Estados de Interface
  const [activeMainTab, setActiveMainTab] = useState<'acervo' | 'sugestoes'>('acervo');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'todos' | 'carrinho' | 'display'>('todos');
  const [selectedLanguageFilter, setSelectedLanguageFilter] = useState<'todos' | 'pt' | 'outros'>('todos');
  const [selectedConditionFilter, setSelectedConditionFilter] = useState<'todos' | 'novo' | 'bom' | 'desgastado' | 'substituir'>('todos');
  const [sortBy, setSortBy] = useState<PosterSortOption>('alpha-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Estados da Aba de Sugestões de Exibição
  const [suggestionFilter, setSuggestionFilter] = useState<'todas' | 'futuras' | 'passadas' | 'no-acervo' | 'falta-acervo'>('todas');
  const [suggestionSearch, setSuggestionSearch] = useState('');

  // Modais
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [editingPoster, setEditingPoster] = useState<PosterItem | null>(null);
  const [deleteConfirmPoster, setDeleteConfirmPoster] = useState<PosterItem | null>(null);
  const [zoomPoster, setZoomPoster] = useState<PosterItem | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showOfficialCatalog, setShowOfficialCatalog] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');

  // Formulário de Criação / Edição
  const [formData, setFormData] = useState<{
    name: string;
    code: string;
    type: 'carrinho' | 'display';
    quantity: string;
    condition: 'novo' | 'bom' | 'desgastado' | 'substituir';
    notes: string;
    customImageUrl: string;
  }>({
    name: '',
    code: '',
    type: 'carrinho',
    quantity: '1',
    condition: 'bom',
    notes: '',
    customImageUrl: '',
  });

  // Acesso para Ajudantes / Proprietário
  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, 'invites', user.uid);
  }, [db, user]);

  const { data: helperInvite, isLoading: isCheckingHelper } = useDoc(helperInviteRef);
  const activeUserId = helperInvite ? helperInvite.ownerId : user?.uid;

  const ownerProfileRef = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return doc(db, 'users', activeUserId);
  }, [db, activeUserId]);

  const { data: ownerProfile } = useDoc(ownerProfileRef);

  const publicMetaRef = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return doc(db, 'users', activeUserId, 'public_meta', 'posters');
  }, [db, activeUserId]);

  const { data: publicMeta, isLoading: isPublicMetaLoading, error: publicMetaError } = useDoc(publicMetaRef);
  const syncedPublicMetaKeyRef = useRef<string | null>(null); const pendingPublicSlugRef = useRef<string | null>(null);

  const ensurePublicMeta = async (force = false) => {
    if (!db || !user || user.isAnonymous || !activeUserId || isCheckingHelper) return false;
    const desiredCongregation = (ownerProfile?.congregation || '').trim();
    const currentCongregation = (publicMeta?.congregation || '').trim();
    const currentSlug = publicMeta?.slug;
    const slug = currentSlug || pendingPublicSlugRef.current || (() => { try { const key = 's28:public-slug:' + activeUserId; const saved = window.localStorage.getItem(key); if (saved) { pendingPublicSlugRef.current = saved; return saved; } const created = 'p_' + generateSecureInviteToken().toLowerCase().slice(0, 20); window.localStorage.setItem(key, created); pendingPublicSlugRef.current = created; return created; } catch { const created = 'p_' + generateSecureInviteToken().toLowerCase().slice(0, 20); pendingPublicSlugRef.current = created; return created; } })();
    const syncKey = `${activeUserId}:${desiredCongregation}:${slug}`;

    if (!force && publicMeta && desiredCongregation === currentCongregation && currentSlug) {
      syncedPublicMetaKeyRef.current = syncKey;
      return true;
    }

    if (!force && syncedPublicMetaKeyRef.current === syncKey) {
      return false;
    }

    syncedPublicMetaKeyRef.current = syncKey;
    /* Sincronizacao opcional e silenciosa: as regras publicadas podem ainda nao permitir public_posters/slug. Nesse caso nao mostrar toast, nao gravar slug e manter o link legado por userId. */ const lookupOk = await setDocumentBestEffort(doc(db, 'public_posters', slug), { ownerId: activeUserId, congregation: desiredCongregation, updatedAt: new Date().toISOString() }, { merge: true }); const metaPromise = setDocumentBestEffort(
      doc(db, 'users', activeUserId, 'public_meta', 'posters'),
      {
        congregation: desiredCongregation,
        ...(lookupOk ? { slug } : {}),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    const metaOk = await metaPromise;
    return metaOk && lookupOk;
  };

  useEffect(() => {
    if (
      !db ||
      !user ||
      user.isAnonymous ||
      isCheckingHelper ||
      !activeUserId ||
      !ownerProfile ||
      isPublicMetaLoading ||
      publicMetaError
    ) {
      return;
    }
    const desiredCongregation = (ownerProfile.congregation || '').trim();
    const currentCongregation = (publicMeta?.congregation || '').trim();
    const currentSlug = publicMeta?.slug;
    const slug = currentSlug || pendingPublicSlugRef.current || (() => { try { const key = 's28:public-slug:' + activeUserId; const saved = window.localStorage.getItem(key); if (saved) { pendingPublicSlugRef.current = saved; return saved; } const created = 'p_' + generateSecureInviteToken().toLowerCase().slice(0, 20); window.localStorage.setItem(key, created); pendingPublicSlugRef.current = created; return created; } catch { const created = 'p_' + generateSecureInviteToken().toLowerCase().slice(0, 20); pendingPublicSlugRef.current = created; return created; } })();
    const syncKey = `${activeUserId}:${desiredCongregation}:${slug}`;

    if ((!publicMeta || desiredCongregation !== currentCongregation || !currentSlug) && syncedPublicMetaKeyRef.current !== syncKey) {
      syncedPublicMetaKeyRef.current = syncKey;
      void ensurePublicMeta(true);
    }
  }, [db, user, isCheckingHelper, activeUserId, ownerProfile, publicMeta, isPublicMetaLoading, publicMetaError]);

  // Consulta de cartazes no Firestore
  const postersQuery = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return collection(db, 'users', activeUserId, 'posters');
  }, [db, activeUserId]);

  const { data: postersData, isLoading: isPostersLoading } = useCollection(postersQuery);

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

  // Contadores
  const stats = useMemo(() => {
    const total = posters.length;
    const carrinho = posters.filter(p => p.type === 'carrinho').length;
    const display = posters.filter(p => p.type === 'display').length;
    const portugues = posters.filter(p => detectPosterLanguage(p.code).isPortuguese).length;
    const outrosIdiomas = posters.filter(p => !detectPosterLanguage(p.code).isPortuguese).length;
    const totalExemplares = posters.reduce((acc, p) => acc + (Number(p.quantity) || 1), 0);
    return { total, carrinho, display, portugues, outrosIdiomas, totalExemplares };
  }, [posters]);

  // Resolução em tempo real da publicação digitada no formulário
  const livePreviewPub = useMemo(() => {
    return resolvePosterPublication(formData.code, formData.customImageUrl);
  }, [formData.code, formData.customImageUrl]);

  // Verificação de cartaz duplicado (discriminando rigorosamente por código, idioma E tipo de destino: Carrinho vs Display)
  const existingDuplicate = useMemo(() => {
    const rawCode = formData.code.trim().toLowerCase();
    const rawName = formData.name.trim().toLowerCase();
    if (!rawCode && !rawName) return null;

    const inputLang = detectPosterLanguage(formData.code);
    const cleanInputCode = cleanPosterCode(rawCode);
    const targetType = formData.type || 'carrinho';

    return posters.find(p => {
      if (editingPoster && p.id === editingPoster.id) return false;
      const pType = p.type || 'carrinho';

      // Separação entre Carrinho e Display: se os destinos forem diferentes, NÃO é duplicado!
      const isSameType = (targetType === pType) || (pType === 'ambos');
      if (!isSameType) return false;

      const pRawCode = p.code.trim().toLowerCase();
      const pCleanCode = cleanPosterCode(p.code);
      const pName = p.name.trim().toLowerCase();
      const pLang = detectPosterLanguage(p.code);

      // Cartazes em idiomas diferentes (ex: Mvpg19.3-T vs Mvpg19.3-X) NUNCA são considerados duplicados!
      const sameLanguage = inputLang.code.toLowerCase() === pLang.code.toLowerCase();
      if (!sameLanguage) return false;

      // Só é duplicado se tiver o EXATO mesmo código completo para o mesmo tipo de destino
      const matchesExactCode = Boolean(rawCode && pRawCode === rawCode);

      // OU se tiver o mesmo código base E o mesmo nome cadastrado para o mesmo tipo de destino
      const matchesBaseAndName = Boolean(cleanInputCode && pCleanCode === cleanInputCode && rawName && pName === rawName);

      return matchesExactCode || matchesBaseAndName;
    });
  }, [formData.code, formData.name, formData.type, posters, editingPoster]);

  // Preenchimento automático do nome, formato e destino ao digitar o código (ex: mvpg19.3-t, mvpg19.3-x, hpwp21.3, etc.)
  const handleCodeChange = (newCode: string) => {
    const resolved = resolvePosterPublication(newCode, formData.customImageUrl);
    setFormData(prev => {
      let newName = prev.name;
      // Preenche automaticamente o nome se a publicação for reconhecida no catálogo oficial
      if (resolved.foundInDatabase && resolved.name) {
        // Se for em outro idioma além do português (ex: Alemão -X, Inglês -E, Espanhol -S), discrimina no nome
        if (resolved.languageInfo && !resolved.languageInfo.isPortuguese) {
          newName = `${resolved.name} [${resolved.languageInfo.name}]`;
        } else {
          newName = resolved.name;
        }
      }

      // Auto-seleciona o destino (Carrinho ou Display) com base no formato se reconhecido
      let autoType = prev.type;
      if (resolved.foundInDatabase && resolved.formatInfo?.suggestedType) {
        autoType = resolved.formatInfo.suggestedType;
      }

      return {
        ...prev,
        code: newCode,
        name: newName,
        type: autoType,
      };
    });
  };

  // Abertura do Modal de Adicionar
  const handleOpenAddModal = () => {
    setEditingPoster(null);
    setFormData({
      name: '',
      code: '',
      type: 'carrinho',
      quantity: '1',
      condition: 'bom',
      notes: '',
      customImageUrl: '',
    });
    setIsAddModalOpen(true);
  };

  // Adicionar cartaz a partir de uma Sugestão de Exibição
  const handleAddFromSuggestion = (sug: PosterDisplaySuggestion) => {
    const resolved = resolvePosterPublication(sug.code);
    setEditingPoster(null);
    setFormData({
      name: resolved.name || `Cartaz ${sug.code}`,
      code: sug.code,
      type: resolved.formatInfo?.suggestedType || 'carrinho',
      quantity: String(sug.quantity > 0 ? sug.quantity : 1),
      condition: 'bom',
      notes: `Sugestão de exibição: ${sug.displayPeriod}`,
      customImageUrl: '',
    });
    setIsAddModalOpen(true);
  };

  // Sugestões filtradas e estatísticas (agrupadas sem duplicar imagem, unificando Carrinho e Display)
  const filteredSuggestions = useMemo(() => {
    // Deduplica sugestões para o mesmo tema/código limpo no mesmo período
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

  // Abertura do Modal de Editar
  const handleOpenEditModal = (poster: PosterItem) => {
    setEditingPoster(poster);
    setFormData({
      name: poster.name,
      code: poster.code,
      type: (poster.type === 'display' ? 'display' : 'carrinho'),
      quantity: String(poster.quantity || 1),
      condition: poster.condition || 'bom',
      notes: poster.notes || '',
      customImageUrl: poster.imageUrl || '',
    });
    setIsAddModalOpen(true);
  };

  // Copiar código para área de transferência
  const handleCopyCode = (code: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast({
      title: "Código copiado!",
      description: `Código "${code}" copiado para a área de transferência.`,
    });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Abertura do Modal de Compartilhamento Público garantindo public_meta atualizado
  const handleOpenShareModal = () => {
    void ensurePublicMeta(true);
    setIsShareModalOpen(true);
  };

  // Salvar Cartaz (Criar ou Atualizar)
  const handleSavePoster = async () => {
    if (!activeUserId || !db) return;

    const trimmedName = formData.name.trim();
    const trimmedCode = formData.code.trim();

    if (!trimmedName || !trimmedCode) {
      toast({
        variant: "destructive",
        title: "Campos obrigatórios",
        description: "Por favor, preencha o nome e o código do cartaz.",
      });
      return;
    }

    // Validação estrita: não permitir cartaz repetido do MESMO TIPO/DESTINO (carrinho ou display)
    // Permite que a congregação tenha registros separados para Carrinho e para Display
    const cleanNewCode = cleanPosterCode(trimmedCode);
    const targetType = formData.type || 'carrinho';
    const inputLang = detectPosterLanguage(trimmedCode);

    const duplicate = posters.find(p => {
      if (editingPoster && p.id === editingPoster.id) return false;
      const pType = p.type || 'carrinho';

      // Separação entre Carrinho e Display: se os destinos forem diferentes, NÃO é duplicado!
      const isSameType = (targetType === pType) || (pType === 'ambos');
      if (!isSameType) return false;

      const pRawCode = p.code.trim().toLowerCase();
      const pCleanCode = cleanPosterCode(p.code);
      const pName = p.name.trim().toLowerCase();
      const pLang = detectPosterLanguage(p.code);

      const sameLanguage = inputLang.code.toLowerCase() === pLang.code.toLowerCase();
      if (!sameLanguage) return false;

      const matchesExactCode = Boolean(trimmedCode && pRawCode === trimmedCode.toLowerCase());
      const matchesBaseAndName = Boolean(cleanNewCode && pCleanCode === cleanNewCode && trimmedName && pName === trimmedName.toLowerCase());

      return matchesExactCode || matchesBaseAndName;
    });

    if (duplicate) {
      const typeLabel = duplicate.type === 'display' ? 'Display' : duplicate.type === 'carrinho' ? 'Carrinho' : 'Carrinho e Display';
      toast({
        variant: "destructive",
        title: `Cartaz já cadastrado para ${typeLabel}!`,
        description: `Este cartaz já existe no acervo para ${typeLabel}: "${duplicate.name}" (código ${duplicate.code}). Para registrar mais unidades de ${typeLabel}, edite o cartaz existente e aumente a quantidade.`,
      });
      return;
    }

    const resolved = resolvePosterPublication(trimmedCode, formData.customImageUrl.trim());

    // Validação estrita: Não permitir adicionar cartazes não encontrados / inexistentes no catálogo oficial
    if (!resolved.foundInDatabase && !formData.customImageUrl.trim()) {
      toast({
        variant: "destructive",
        title: "Cartaz não encontrado no catálogo",
        description: `O código "${trimmedCode}" não corresponde a nenhum cartaz oficial reconhecido. Não é permitido adicionar cartazes não catalogados. Por favor, utilize o catálogo oficial.`,
      });
      return;
    }

    const id = editingPoster ? editingPoster.id : `poster_${Date.now()}`;
    const docRef = doc(db, 'users', activeUserId, 'posters', id);

    const payload: PosterItem = {
      id,
      name: trimmedName,
      code: trimmedCode,
      type: formData.type,
      quantity: parseInt(formData.quantity) || 1,
      condition: formData.condition,
      notes: formData.notes.trim(),
      imageUrl: formData.customImageUrl.trim() || resolved.imageUrl,
      createdAt: editingPoster?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const writePromise = setDocumentNonBlocking(docRef, payload, { merge: true });
    if (!publicMeta) {
      void ensurePublicMeta(false);
    }

    if (typeof navigator === 'undefined' || navigator.onLine) {
      const ok = await writePromise;
      if (!ok) return;
    }

    toast({
      title: editingPoster ? "Cartaz atualizado!" : "Cartaz adicionado!",
      description: `O cartaz "${trimmedName}" foi salvo com sucesso.`,
    });

    setIsAddModalOpen(false);
    setEditingPoster(null);
  };

  // Exclusão de Cartaz
  const handleDeletePoster = async () => {
    if (!activeUserId || !db || !deleteConfirmPoster) return;

    const posterName = deleteConfirmPoster.name;
    const docRef = doc(db, 'users', activeUserId, 'posters', deleteConfirmPoster.id);
    const deletePromise = deleteDocumentNonBlocking(docRef);

    if (typeof navigator === 'undefined' || navigator.onLine) {
      const ok = await deletePromise;
      if (!ok) {
        setDeleteConfirmPoster(null);
        return;
      }
    }

    toast({
      title: "Cartaz removido",
      description: `O cartaz "${posterName}" foi excluído.`,
    });

    setDeleteConfirmPoster(null);
  };

  if (isUserLoading || isCheckingHelper) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
          Carregando cartazes...
        </p>
      </div>
    );
  }

  return (
    <div className="bg-neutral-50/50 pt-20 pb-16 px-3 sm:px-6 font-body w-full min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Notificação de Acesso Ajudante */}
        {helperInvite && (
          <div className="bg-accent/10 border border-accent/20 p-3.5 rounded-xl flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-accent-foreground shrink-0" />
            <div className="text-left">
              <p className="text-xs font-black uppercase text-accent-foreground leading-none">
                Modo Ajudante
              </p>
              <p className="text-[10px] font-bold text-muted-foreground uppercase mt-1">
                Visualizando e gerenciando cartazes de {ownerProfile?.congregation ? `Congregação ${ownerProfile.congregation}` : helperInvite.ownerName}
              </p>
            </div>
          </div>
        )}

        {/* Cabeçalho Principal */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs">
          <div className="space-y-1 text-left">
            <div className="flex items-center gap-2.5">
              <div className="bg-primary/10 p-2.5 rounded-xl text-primary border border-primary/20">
                <ImageIcon className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground font-headline">
                  Cartazes da Congregação
                </h1>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Controle de cartazes para Carrinho e Displays de testemunho público
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <Button
              id="share-posters-public-button"
              type="button"
              variant="outline"
              onClick={handleOpenShareModal}
              className="font-black uppercase text-xs tracking-wider h-11 px-4 rounded-xl border-neutral-300 hover:bg-neutral-100 text-neutral-700 shadow-xs transition-all active:scale-[0.98]"
            >
              <QrCode className="h-4 w-4 mr-1.5 text-primary stroke-[2.5]" />
              Link Público & QR Code
            </Button>

            <Button
              id="add-new-poster-button"
              onClick={handleOpenAddModal}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-black uppercase text-xs tracking-wider h-11 px-5 rounded-xl shadow-sm transition-all active:scale-[0.98]"
            >
              <Plus className="h-4 w-4 mr-1.5 stroke-[3]" />
              Add Novo Cartaz
            </Button>
          </div>
        </div>

        {/* Abas Principais de Navegação: Acervo da Congregação vs Sugestão para Exibição */}
        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-3">
          <button
            id="tab-acervo-button"
            onClick={() => setActiveMainTab('acervo')}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-150 cursor-pointer",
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
            id="tab-sugestoes-button"
            onClick={() => setActiveMainTab('sugestoes')}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-150 cursor-pointer",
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
            {/* Resumo / Cards Estatísticos */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-neutral-200/80 shadow-xs flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="bg-blue-50 text-blue-600 p-2 sm:p-2.5 rounded-lg border border-blue-100 shrink-0">
              <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-muted-foreground truncate">Total de Modelos</p>
              <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{stats.total}</p>
            </div>
          </div>

          <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-neutral-200/80 shadow-xs flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="bg-amber-50 text-amber-600 p-2 sm:p-2.5 rounded-lg border border-amber-100 shrink-0">
              <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-amber-700 truncate">Para Carrinho</p>
              <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{stats.carrinho}</p>
            </div>
          </div>

          <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-neutral-200/80 shadow-xs flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="bg-purple-50 text-purple-600 p-2 sm:p-2.5 rounded-lg border border-purple-100 shrink-0">
              <Tv className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-purple-700 truncate">Para Display</p>
              <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{stats.display}</p>
            </div>
          </div>
        </div>

        {/* Barra de Filtros, Busca e Alternância de Visualização */}
        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
          
          {/* Abas de Filtro por Tipo e Idioma */}
          <div className="flex flex-wrap items-center gap-2 w-full min-w-0">
            {/* Filtro por Destino (Todos / Carrinho / Display) */}
            <div className="flex flex-wrap items-center gap-1 bg-neutral-100 p-1 rounded-xl border border-neutral-200/80 max-w-full">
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
                      "flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wide sm:tracking-wider transition-all whitespace-nowrap",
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

            {/* Filtro por Idioma (Todos / Português / Outros Idiomas) */}
            <div className="flex flex-wrap items-center gap-1 bg-neutral-100 p-1 rounded-xl border border-neutral-200/80 max-w-full">
              <button
                onClick={() => setSelectedLanguageFilter('todos')}
                className={cn(
                  "flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                  selectedLanguageFilter === 'todos'
                    ? "bg-white text-neutral-900 shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900"
                )}
              >
                <Globe className="h-3 w-3" />
                <span>Todos Idiomas</span>
              </button>

              <button
                onClick={() => setSelectedLanguageFilter('pt')}
                className={cn(
                  "flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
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
                  "flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                  selectedLanguageFilter === 'outros'
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900"
                )}
              >
                <span>Outros Idiomas</span>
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
            <div className="w-40 shrink-0">
              <Select value={selectedConditionFilter} onValueChange={(val: any) => setSelectedConditionFilter(val)}>
                <SelectTrigger className="h-9 text-[11px] font-black uppercase tracking-wider rounded-xl bg-neutral-100 border-neutral-200">
                  <div className="flex items-center gap-1.5 truncate">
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
                placeholder="Buscar por nome ou código..."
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

            {/* Alternar Grade / Tabela */}
            <div className="flex items-center bg-neutral-100 p-1 rounded-xl border border-neutral-200 shrink-0 self-end sm:self-auto">
              <button
                onClick={() => setViewMode('grid')}
                className={cn(
                  "p-1.5 rounded-lg transition-colors",
                  viewMode === 'grid' ? "bg-white shadow-xs text-primary" : "text-neutral-500 hover:text-neutral-800"
                )}
                title="Visualização em grade de cards"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={cn(
                  "p-1.5 rounded-lg transition-colors",
                  viewMode === 'table' ? "bg-white shadow-xs text-primary" : "text-neutral-500 hover:text-neutral-800"
                )}
                title="Visualização em lista"
              >
                <ListIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Conteúdo Principal: Grade de Cards ou Tabela */}
        {isPostersLoading ? (
          <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Carregando cartazes...
            </p>
          </div>
        ) : filteredPosters.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-neutral-300 p-10 sm:p-14 text-center space-y-4 shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto border border-primary/20">
              <ImageIcon className="h-8 w-8" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-black uppercase text-foreground">
                {searchTerm || selectedTypeFilter !== 'todos' ? 'Nenhum cartaz encontrado' : 'Nenhum cartaz cadastrado ainda'}
              </h3>
              <p className="text-xs text-muted-foreground font-medium">
                {searchTerm || selectedTypeFilter !== 'todos'
                  ? 'Tente ajustar os filtros ou os termos da busca acima.'
                  : 'Cadastre os cartazes de testemunho público da congregação para ter controle das imagens, códigos e quantidades.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button 
                onClick={handleOpenAddModal}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-black uppercase text-xs tracking-wider h-11 px-5 rounded-xl"
              >
                <Plus className="h-4 w-4 mr-1.5 stroke-[3]" />
                Adicionar Primeiro Cartaz
              </Button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          /* Grade de Cards Visuais */
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filteredPosters.map((poster) => {
              const resolved = resolvePosterPublication(poster.code, poster.imageUrl);
              const imgUrl = getPosterImageUrl(poster.code, poster.type, poster.imageUrl);

              return (
                <Card 
                  key={poster.id}
                  className="overflow-hidden border border-neutral-200/90 rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between bg-white group"
                >
                  <div>
                    {/* Imagem do Cartaz com Aspect Ratio e Moldura de Exibição */}
                    <div className="relative w-full aspect-[4/5] bg-neutral-100 border-b border-neutral-100 overflow-hidden flex items-center justify-center group/img">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={poster.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain p-2.5 transition-transform duration-300 group-hover/img:scale-105"
                          onError={(e) => {
                            // Fallback se a imagem não carregar
                            (e.target as HTMLElement).style.display = 'none';
                            const parent = (e.target as HTMLElement).parentElement;
                            if (parent) {
                              const fallback = parent.querySelector('.fallback-container') as HTMLElement;
                              if (fallback) fallback.style.display = 'flex';
                            }
                          }}
                        />
                      ) : null}

                      {/* Container de Fallback em caso de erro na imagem */}
                      <div 
                        className="fallback-container flex-col items-center justify-center p-6 text-center text-neutral-400 gap-2"
                        style={{ display: !imgUrl ? 'flex' : 'none' }}
                      >
                        <ImageOff className="h-10 w-10 stroke-[1.5] text-neutral-400" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500">
                          Imagem indisponível
                        </span>
                        <span className="text-[9px] font-mono text-neutral-400">{poster.code}</span>
                      </div>

                      {/* Botão de Zoom / Lupa sobre a imagem */}
                      {imgUrl && (
                        <button
                          onClick={() => setZoomPoster(poster)}
                          className="absolute bottom-2.5 right-2.5 bg-black/70 hover:bg-black text-white p-2 rounded-xl backdrop-blur-xs opacity-0 group-hover/img:opacity-100 transition-all duration-200 shadow-sm"
                          title="Ampliar capa do cartaz"
                        >
                          <ZoomIn className="h-4 w-4" />
                        </button>
                      )}

                      {/* Badge de Quantidade Disponível no Canto Superior */}
                      {poster.quantity > 1 && (
                        <div className="absolute top-2.5 right-2.5">
                          <span className="bg-neutral-900/80 text-white font-black text-[10px] px-2 py-0.5 rounded-md backdrop-blur-xs">
                            {poster.quantity} un.
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Informações Textuais abaixo da imagem */}
                    <div className="p-3.5 sm:p-4 space-y-2.5 text-left">
                      
                      {/* Linha 1: Código, Formato / Tipo do Cartaz, Idioma e Condição */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* Código do Cartaz com botão de cópia rápida */}
                        <span 
                          onClick={(e) => handleCopyCode(poster.code, e)}
                          className="inline-flex items-center gap-1 text-[11px] font-mono font-black uppercase text-primary bg-primary/10 hover:bg-primary/20 px-2 py-0.5 rounded-md transition-colors cursor-pointer border border-primary/20"
                          title="Clique para copiar código"
                        >
                          <span>{poster.code}</span>
                          {copiedCode === poster.code ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3 opacity-60" />
                          )}
                        </span>

                        {/* Tipo / Formato do Cartaz (Magnético Vertical, Vertical, Display) */}
                        <Badge 
                          className={cn(
                            "font-black uppercase text-[9px] tracking-wider px-2 py-0.5 rounded-md border shadow-none flex items-center gap-1",
                            poster.type === 'carrinho' 
                              ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600" 
                              : "bg-purple-600 hover:bg-purple-700 text-white border-purple-700"
                          )}
                        >
                          {poster.type === 'carrinho' ? <ShoppingBag className="h-2.5 w-2.5" /> : <Tv className="h-2.5 w-2.5" />}
                          <span>
                            {resolved.formatInfo?.shortLabel || (poster.type === 'carrinho' ? 'Carrinho' : 'Display')}
                          </span>
                        </Badge>

                        {/* Idioma do Cartaz */}
                        {resolved.languageInfo && (
                          <span className={cn(
                            "text-[9px] font-black uppercase px-2 py-0.5 rounded-md flex items-center gap-1 border",
                            resolved.languageInfo.isPortuguese
                              ? "bg-sky-50 text-sky-800 border-sky-200 font-bold"
                              : "bg-amber-100 text-amber-900 border-amber-300 font-extrabold"
                          )}>
                            <Globe className="h-2.5 w-2.5 shrink-0" />
                            <span>{resolved.languageInfo.name}</span>
                          </span>
                        )}

                        {/* Estado / Condição */}
                        {poster.condition && (
                          <span className={cn(
                            "text-[9px] font-black uppercase px-2 py-0.5 rounded-md border",
                            poster.condition === 'novo' && "bg-emerald-50 text-emerald-800 border-emerald-200",
                            poster.condition === 'bom' && "bg-blue-50 text-blue-800 border-blue-200",
                            poster.condition === 'desgastado' && "bg-amber-50 text-amber-800 border-amber-200",
                            poster.condition === 'substituir' && "bg-rose-50 text-rose-800 border-rose-200"
                          )}>
                            {poster.condition}
                          </span>
                        )}
                      </div>

                      {/* Linha 2: Publicação em que se baseia o cartaz (Destaque visual) */}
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
                          className="flex items-center gap-1.5 text-[11px] font-black text-amber-950 bg-amber-50/90 border border-amber-200 px-2.5 py-1 rounded-lg w-full cursor-pointer hover:bg-amber-100 hover:border-amber-300 transition-all active:scale-98"
                          title="Clique para ver a capa oficial da publicação"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                          <span className="truncate">Publicação: <strong className="text-amber-900">{resolved.publicationReference}</strong></span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-600 bg-neutral-100/80 border border-neutral-200/80 px-2.5 py-1 rounded-lg w-full">
                          <BookOpen className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                          <span className="truncate">Testemunho Público</span>
                        </div>
                      )}

                      {/* Linha 3: Nome / Tema do Cartaz */}
                      <h4 className="font-black text-sm text-foreground uppercase line-clamp-2 leading-tight min-h-[2.5rem]">
                        {poster.name}
                      </h4>

                      {/* Linha 4: Observações, se houver */}
                      {poster.notes && (
                        <p className="text-[11px] text-muted-foreground font-medium line-clamp-2 italic bg-neutral-50 p-1.5 rounded-md border border-neutral-100">
                          {poster.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Rodapé do Card com Ações */}
                  <div className="p-3 bg-neutral-50/80 border-t border-neutral-100 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                      {poster.quantity} {poster.quantity === 1 ? 'Exemplar' : 'Exemplares'}
                    </span>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenEditModal(poster)}
                        className="h-8 w-8 text-neutral-600 hover:text-primary hover:bg-primary/10 rounded-lg"
                        title="Editar cartaz"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteConfirmPoster(poster)}
                        className="h-8 w-8 text-neutral-600 hover:text-destructive hover:bg-destructive/10 rounded-lg"
                        title="Excluir cartaz"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          /* Tabela / Lista Detalhada */
          <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-900 text-white text-[10px] font-black uppercase tracking-wider">
                    <th className="py-3 px-4 w-16 text-center">Capa</th>
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Nome do Cartaz</th>
                    <th className="py-3 px-4">Destino</th>
                    <th className="py-3 px-4 text-center">Qtd</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-xs font-bold uppercase">
                  {filteredPosters.map((poster) => {
                    const resolved = resolvePosterPublication(poster.code, poster.imageUrl);
                    const imgUrl = poster.imageUrl || resolved.imageUrl;

                    return (
                      <tr key={poster.id} className="hover:bg-neutral-50/80 transition-colors">
                        <td className="py-2.5 px-4 text-center">
                          <div 
                            onClick={() => setZoomPoster(poster)}
                            className="w-10 h-14 bg-neutral-100 rounded-md overflow-hidden border border-neutral-200 flex items-center justify-center cursor-pointer mx-auto group/thumb"
                            title="Clique para ampliar"
                          >
                            {imgUrl ? (
                              <img 
                                src={imgUrl} 
                                alt={poster.name} 
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain p-0.5 group-hover/thumb:scale-110 transition-transform" 
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                  const parent = (e.target as HTMLElement).parentElement;
                                  if (parent) {
                                    const fallback = parent.querySelector('.list-fallback') as HTMLElement;
                                    if (fallback) fallback.style.display = 'flex';
                                  }
                                }}
                              />
                            ) : null}
                            <div 
                              className="list-fallback flex-col items-center justify-center p-0.5 text-center text-neutral-400 gap-0.5 w-full h-full"
                              style={{ display: !imgUrl ? 'flex' : 'none' }}
                              title="Imagem indisponível"
                            >
                              <ImageOff className="h-4 w-4 text-neutral-400" />
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-4 font-mono font-black text-primary">
                          <button
                            onClick={(e) => handleCopyCode(poster.code, e)}
                            className="flex items-center gap-1.5 hover:underline text-[11px]"
                            title="Copiar código"
                          >
                            <span>{poster.code}</span>
                            {copiedCode === poster.code ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3 opacity-50" />
                            )}
                          </button>
                        </td>

                        <td className="py-2.5 px-4 text-foreground font-black">
                          <div>{poster.name}</div>
                           {resolved.publicationReference && (
                             <div 
                               onClick={(e) => {
                                 e.stopPropagation();
                                 setZoomPoster({
                                   ...poster,
                                   name: `Capa: ${resolved.publicationReference}`,
                                   imageUrl: resolved.publicationCoverUrl || getBasePublicationCoverUrl(poster.code) || resolved.imageUrl || undefined
                                 });
                               }}
                               className="inline-flex items-center gap-1 text-[10px] text-amber-700 hover:text-amber-900 font-bold uppercase tracking-wider mt-0.5 cursor-pointer hover:underline"
                               title="Clique para ver a capa oficial da publicação"
                             >
                               <BookOpen className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                               <span>{resolved.publicationReference}</span>
                             </div>
                           )}
                          {poster.notes && (
                            <div className="text-[10px] text-muted-foreground font-normal normal-case italic">
                              {poster.notes}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <Badge 
                              variant="secondary"
                              className={cn(
                                "font-black text-[9px] uppercase px-2 py-0.5 rounded-md",
                                poster.type === 'carrinho' 
                                  ? "bg-amber-100 text-amber-900 border border-amber-200" 
                                  : "bg-purple-100 text-purple-900 border border-purple-200"
                              )}
                            >
                              {resolved.formatInfo?.shortLabel || (poster.type === 'carrinho' ? 'Carrinho' : 'Display')}
                            </Badge>

                            {resolved.languageInfo && (
                              <span className={cn(
                                "text-[8.5px] font-bold uppercase px-1.5 py-0.2 rounded border",
                                resolved.languageInfo.isPortuguese
                                  ? "bg-neutral-100 text-neutral-700 border-neutral-200"
                                  : "bg-amber-100 text-amber-900 border-amber-300 font-extrabold"
                              )}>
                                {resolved.languageInfo.name}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-4 text-center font-black">
                          {poster.quantity}
                        </td>

                        <td className="py-2.5 px-4 text-center">
                          <span className={cn(
                            "text-[9px] font-black uppercase px-2 py-0.5 rounded-full",
                            poster.condition === 'novo' && "bg-emerald-100 text-emerald-800",
                            poster.condition === 'bom' && "bg-blue-100 text-blue-800",
                            poster.condition === 'desgastado' && "bg-amber-100 text-amber-800",
                            poster.condition === 'substituir' && "bg-red-100 text-red-800"
                          )}>
                            {poster.condition || 'bom'}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenEditModal(poster)}
                              className="h-8 w-8 text-neutral-600 hover:text-primary rounded-lg"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteConfirmPoster(poster)}
                              className="h-8 w-8 text-neutral-600 hover:text-destructive rounded-lg"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </>
      ) : (
          /* ABA: SUGESTÃO PARA EXIBIÇÃO */
          <div className="space-y-6">
            
            {/* Banner Informativo do Cronograma */}
            <div className="bg-gradient-to-r from-amber-500/10 via-primary/5 to-purple-500/10 p-5 rounded-2xl border border-amber-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1 text-left">
                <div className="flex items-center gap-2">
                  <div className="bg-amber-500 text-white p-2 rounded-xl">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-foreground">
                      Cronograma de Sugestões de Exibição
                    </h2>
                    <p className="text-xs text-muted-foreground font-bold">
                      Períodos recomendados para exibição em carrinhos e displays.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start md:self-center">
                <span className="text-xs font-black uppercase px-3 py-1 rounded-xl bg-white border border-neutral-200 text-neutral-700 shadow-xs">
                  {suggestionStats.total} Programações
                </span>
              </div>
            </div>

            {/* Cards Estatísticos da Sugestão */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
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
                  <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-muted-foreground truncate">Total Sugerido</p>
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
                  <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-purple-700 truncate">Próximas</p>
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
                  <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-emerald-700 truncate">No Seu Acervo</p>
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
                  <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-amber-700 truncate">Faltam Cadastrar</p>
                  <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{suggestionStats.faltam}</p>
                </div>
              </div>
            </div>

            {/* Barra de Filtros e Busca de Sugestões */}
            <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3.5">
              
              {/* Filtro por Status */}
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
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer",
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

              {/* Busca em Sugestões */}
              <div className="relative min-w-[240px]">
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

            {/* Grade de Cards de Sugestão de Exibição */}
            {filteredSuggestions.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-2xl p-12 text-center space-y-3">
                <Calendar className="h-10 w-10 text-neutral-400 mx-auto" />
                <h3 className="text-base font-black uppercase text-foreground">
                  Nenhuma sugestão encontrada
                </h3>
                <p className="text-xs text-muted-foreground font-bold">
                  Nenhuma sugestão de exibição corresponde ao filtro selecionado.
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSuggestionFilter('todas');
                    setSuggestionSearch('');
                  }}
                  className="text-xs font-black uppercase rounded-xl"
                >
                  Limpar Filtros
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredSuggestions.map((sug) => {
                  const status = getPosterSuggestionStatus(sug);
                  const resolved = resolvePosterPublication(sug.code);
                  const sugType = resolved.formatInfo?.suggestedType || (sug.code.toLowerCase().startsWith('hp') ? 'display' : 'carrinho');
                  const imgUrl = getPosterImageUrl(sug.code, sugType);
                  
                  // Localiza todos os cartazes correspondentes no acervo para discriminar Carrinho vs Display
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
                      className="overflow-hidden border border-neutral-200/90 rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between bg-white group"
                    >
                      <div>
                        {/* Topo do Card: Período de Exibição em Destaque */}
                        <div className={cn(
                          "p-3.5 border-b flex items-center justify-between gap-2",
                          status.isCurrent
                            ? "bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border-emerald-200 text-emerald-950"
                            : status.isStrictlyFuture
                              ? "bg-gradient-to-r from-purple-500/15 to-indigo-500/10 border-purple-200 text-purple-950"
                              : "bg-gradient-to-r from-neutral-500/10 to-stone-500/10 border-neutral-200 text-neutral-800"
                        )}>
                          <div className="flex items-center gap-2 text-left min-w-0">
                            <Calendar className="h-4 w-4 shrink-0 text-primary" />
                            <div>
                              <span className="text-[10px] font-black uppercase tracking-wider block opacity-75">
                                Período de Exibição
                              </span>
                              <span className="font-black text-xs uppercase tracking-tight block truncate">
                                {sug.displayPeriod}
                              </span>
                            </div>
                          </div>

                          {/* Tag de Status / Ano */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {status.isCurrent && (
                              <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[9px] uppercase tracking-wider border-emerald-700">
                                Em Exibição
                              </Badge>
                            )}
                            {status.isStrictlyFuture && (
                              <Badge className="bg-purple-600 hover:bg-purple-700 text-white font-black text-[9px] uppercase tracking-wider border-purple-700">
                                Próxima
                              </Badge>
                            )}
                            {status.isPastDeadline && (
                              <Badge className="bg-neutral-500 hover:bg-neutral-600 text-white font-black text-[9px] uppercase tracking-wider border-neutral-600">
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

                          {/* Container de Fallback */}
                          <div 
                            className="fallback-container flex-col items-center justify-center p-6 text-center text-neutral-400 gap-2"
                            style={{ display: !imgUrl ? 'flex' : 'none' }}
                          >
                            <ImageOff className="h-10 w-10 stroke-[1.5] text-neutral-400" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500">
                              Imagem indisponível
                            </span>
                            <span className="text-[9px] font-mono text-neutral-400">{sug.code}</span>
                          </div>

                          {/* Botão de Zoom */}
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

                        {/* Informações Textuais da Sugestão */}
                        <div className="p-4 space-y-2.5 text-left">
                          
                          {/* Linha 1: Código, Formato e Idioma */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span 
                              onClick={(e) => handleCopyCode(sug.code, e)}
                              className="inline-flex items-center gap-1 text-[11px] font-mono font-black uppercase text-primary bg-primary/10 hover:bg-primary/20 px-2 py-0.5 rounded-md transition-colors cursor-pointer border border-primary/20"
                              title="Clique para copiar código"
                            >
                              <span>{sug.code}</span>
                              {copiedCode === sug.code ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3 opacity-60" />
                              )}
                            </span>



                            {resolved.languageInfo && !resolved.languageInfo.isPortuguese && (
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md flex items-center gap-1 border bg-sky-50 text-sky-800 border-sky-200">
                                <Globe className="h-2.5 w-2.5 shrink-0" />
                                <span>{resolved.languageInfo.name}</span>
                              </span>
                            )}
                          </div>

                          {/* Linha 2: Publicação em Destaque */}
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
                              <span className="truncate">Publicação: <strong className="text-amber-900">{resolved.publicationReference}</strong></span>
                            </div>
                          )}

                          {/* Linha 3: Nome / Tema do Cartaz */}
                          <h4 className="font-black text-sm text-foreground uppercase line-clamp-2 leading-tight">
                            {resolved.name || `Cartaz ${sug.code}`}
                          </h4>
                        </div>
                      </div>

                      {/* Rodapé: Situação no Acervo Local e Ação Rápida com Discriminação de Tipo */}
                      <div className="p-3 bg-neutral-50 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        {isAnyInInventory ? (
                          <div className="space-y-1 text-left min-w-0">
                            <div className="flex items-center gap-1.5 text-emerald-800 font-black text-xs">
                              <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                              <span>No Acervo:</span>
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
                            <span>Falta no Acervo</span>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                          {isAnyInInventory ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setActiveMainTab('acervo');
                                setSearchTerm(cleanPosterCode(sug.code) || sug.code);
                              }}
                              className="text-[11px] font-black uppercase h-8 px-3 rounded-lg border-neutral-300 hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                            >
                              Ver no Acervo
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => handleAddFromSuggestion(sug)}
                              className="bg-primary text-primary-foreground hover:bg-primary/90 text-[11px] font-black uppercase h-8 px-3 rounded-lg shadow-xs cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5 mr-1" />
                              Cadastrar
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Modal para Adicionar / Editar Cartaz */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent 
          className="sm:max-w-[540px] p-0 overflow-hidden border-none shadow-2xl [&>button:last-child]:hidden"
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogHeader className="p-6 bg-primary/5 border-b border-primary/10 text-left">
            <div className="flex items-center gap-3 mb-1">
              <div className="bg-primary/20 p-2.5 rounded-xl text-primary">
                {editingPoster ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="uppercase font-black text-lg">
                  {editingPoster ? 'Editar Cartaz' : 'Novo Cartaz'}
                </DialogTitle>
                <DialogDescription className="text-xs font-bold uppercase text-muted-foreground mt-0.5">
                  Informe o código, nome e se o cartaz é para Carrinho ou Display
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            
            {/* Campo 1: Código do Cartaz */}
            <div className="space-y-1.5 text-left">
              <div className="flex items-center justify-between">
                <Label htmlFor="poster-code" className="text-[10px] font-black uppercase tracking-widest text-foreground">
                  Código do Cartaz *
                </Label>
                <span className="text-[10px] text-muted-foreground font-medium">
                  Ex: Mvpwp19.1, Mvpg20.2, MvpT-sfr-T
                </span>
              </div>
              <Input
                id="poster-code"
                list="poster-codes-list"
                placeholder="Ex: Mvpwp19.1 ou MvpT-sfr-T"
                value={formData.code}
                onChange={(e) => handleCodeChange(e.target.value)}
                className="font-mono font-black uppercase text-sm h-11 rounded-xl bg-neutral-50"
              />
              <datalist id="poster-codes-list">
                {OFFICIAL_MY_JW_POSTERS.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </datalist>

              {/* Botão de Atalho para o Catálogo do my.jw.org */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowOfficialCatalog(prev => !prev)}
                  className="text-[11px] font-black uppercase text-primary hover:text-primary/80 flex items-center gap-1.5 transition-colors"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{showOfficialCatalog ? 'Fechar catálogo oficial' : `Escolher do catálogo oficial (${OFFICIAL_MY_JW_POSTERS.length} modelos)`}</span>
                </button>
              </div>

              {/* Painel do Catálogo Oficial Expandido */}
              {showOfficialCatalog && (
                <div className="mt-2 p-3 bg-neutral-100/90 rounded-xl border border-neutral-200 text-left space-y-2.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                      Cartazes Oficiais de Testemunho Público
                    </p>
                    <span className="text-[9px] font-bold text-neutral-400">Clique para selecionar</span>
                  </div>

                  <Input
                    placeholder="Filtrar cartazes por tema ou código..."
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    className="h-8 text-xs font-bold uppercase bg-white rounded-lg border-neutral-300"
                  />

                  <div className="max-h-48 overflow-y-auto space-y-1 pr-1 divide-y divide-neutral-200/60">
                    {OFFICIAL_MY_JW_POSTERS
                      .filter(item => 
                        !catalogSearch.trim() || 
                        item.code.toLowerCase().includes(catalogSearch.toLowerCase()) || 
                        item.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
                        (item.publicationReference && item.publicationReference.toLowerCase().includes(catalogSearch.toLowerCase()))
                      )
                      .map((item) => {
                        const isAlreadyAdded = posters.some(p => 
                          (editingPoster && p.id === editingPoster.id ? false : (
                            (p.type === item.type || p.type === 'ambos') && (
                              p.code.toLowerCase() === item.code.toLowerCase() ||
                              (cleanPosterCode(p.code) === cleanPosterCode(item.code) && p.name.toLowerCase() === item.name.toLowerCase())
                            )
                          ))
                        );

                        return (
                          <button
                            key={item.code}
                            type="button"
                            onClick={() => {
                              handleCodeChange(item.code);
                              setFormData(prev => ({
                                ...prev,
                                code: item.code,
                                name: item.name,
                                type: item.type,
                              }));
                              setShowOfficialCatalog(false);
                            }}
                            className={cn(
                              "w-full text-left py-2 px-2 hover:bg-white rounded-lg transition-colors flex items-center justify-between gap-2 group",
                              isAlreadyAdded && "opacity-75 bg-amber-50/50 hover:bg-amber-50"
                            )}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-black uppercase text-foreground group-hover:text-primary transition-colors truncate">
                                {item.name}
                              </p>
                              <p className="text-[10px] font-mono font-bold text-muted-foreground">
                                {item.code} {item.publicationReference ? `• ${item.publicationReference}` : `• ${item.category}`}
                              </p>
                            </div>
                            {isAlreadyAdded ? (
                              <Badge variant="outline" className="text-[9px] uppercase font-bold shrink-0 bg-amber-50 text-amber-800 border-amber-300">
                                Já Cadastrado
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[9px] uppercase font-bold shrink-0">
                                Selecionar
                              </Badge>
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* Caixa de Detecção Automática do Formato, Idioma e Publicação */}
            {formData.code.trim() && (
              livePreviewPub.foundInDatabase ? (
                <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 flex flex-col sm:flex-row items-start sm:items-center gap-3.5 text-left animate-in fade-in duration-200">
                  <div className="w-16 h-20 bg-white rounded-lg border border-primary/20 overflow-hidden shrink-0 flex items-center justify-center shadow-xs mx-auto sm:mx-0 relative">
                    {livePreviewPub.imageUrl ? (
                      <img 
                        src={livePreviewPub.imageUrl} 
                        alt="Preview" 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain p-0.5"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                          const parent = (e.target as HTMLElement).parentElement;
                          if (parent) {
                            const fallback = parent.querySelector('.preview-fallback') as HTMLElement;
                            if (fallback) fallback.style.display = 'flex';
                          }
                        }}
                      />
                    ) : null}
                    <div 
                      className="preview-fallback flex-col items-center justify-center p-1 text-center text-neutral-400 gap-1 w-full h-full"
                      style={{ display: !livePreviewPub.imageUrl ? 'flex' : 'none' }}
                    >
                      <ImageOff className="h-5 w-5 text-neutral-400 stroke-[1.5]" />
                      <span className="text-[8px] font-black uppercase tracking-tight text-neutral-500 leading-tight">
                        Imagem indisponível
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-1.5 w-full overflow-hidden">
                    
                    {/* Badges de Formato e Idioma Detectados */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Formato: mvp, vp ou hp */}
                      {livePreviewPub.formatInfo && (
                        <span className={cn(
                          "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border",
                          livePreviewPub.formatInfo.format === 'mvp' && "bg-emerald-100 text-emerald-900 border-emerald-300",
                          livePreviewPub.formatInfo.format === 'vp' && "bg-blue-100 text-blue-900 border-blue-300",
                          livePreviewPub.formatInfo.format === 'hp' && "bg-purple-100 text-purple-900 border-purple-300",
                          livePreviewPub.formatInfo.format === 'outro' && "bg-neutral-100 text-neutral-800 border-neutral-300"
                        )}>
                          {livePreviewPub.formatInfo.format === 'hp' ? <Tv className="h-2.5 w-2.5 shrink-0" /> : <ShoppingBag className="h-2.5 w-2.5 shrink-0" />}
                          <span>{livePreviewPub.formatInfo.label}</span>
                        </span>
                      )}

                      {/* Idioma: T, E, S, etc. */}
                      {livePreviewPub.languageInfo && (
                        <span className={cn(
                          "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border",
                          livePreviewPub.languageInfo.isPortuguese 
                            ? "bg-sky-50 text-sky-900 border-sky-300" 
                            : "bg-amber-100 text-amber-900 border-amber-300 font-extrabold"
                        )}>
                          <Globe className="h-2.5 w-2.5 shrink-0" />
                          <span>{livePreviewPub.languageInfo.name} ({livePreviewPub.languageInfo.code})</span>
                        </span>
                      )}

                      {/* Referência da Publicação em si */}
                      {livePreviewPub.publicationReference && (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider truncate">
                          <BookOpen className="h-2.5 w-2.5 shrink-0 text-amber-700" />
                          <span>{livePreviewPub.publicationReference}</span>
                        </span>
                      )}
                    </div>

                    {/* Nome do Tema do Cartaz */}
                    <p className="text-xs font-black uppercase text-foreground truncate">
                      {livePreviewPub.name || livePreviewPub.cleanCode.toUpperCase()}
                    </p>

                    <p className="text-[9px] font-mono text-muted-foreground truncate">
                      Código base: {livePreviewPub.cleanCode || formData.code}
                    </p>

                    {/* Feedback de auto-preenchimento e opção de restaurar */}
                    {livePreviewPub.name && (
                      formData.name === livePreviewPub.name ? (
                        <p className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 mt-0.5">
                          <Check className="h-3 w-3" />
                          <span>Nome e destino preenchidos automaticamente</span>
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, name: livePreviewPub.name }))}
                          className="text-[10px] font-black uppercase text-primary hover:underline flex items-center gap-1 mt-1 cursor-pointer"
                        >
                          <span>Restaurar tema oficial</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : (
                /* Alerta quando o código NÃO é encontrado no catálogo oficial */
                <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/90 flex flex-col sm:flex-row items-start gap-3 text-left animate-in fade-in duration-200">
                  <div className="bg-amber-100 text-amber-800 p-2 rounded-lg shrink-0 mt-0.5">
                    <AlertCircle className="h-4 w-4" />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-black uppercase text-amber-950">
                        Cartaz não encontrado no catálogo oficial
                      </p>
                      <Badge variant="outline" className="text-[9px] font-black uppercase bg-amber-100 text-amber-900 border-amber-300">
                        Não Catalogado
                      </Badge>
                    </div>
                    <p className="text-[11px] font-medium text-amber-900 leading-snug">
                      O código <span className="font-mono font-bold bg-amber-100 px-1.5 py-0.5 rounded text-amber-950">&quot;{formData.code}&quot;</span> não foi encontrado no catálogo oficial de cartazes. Não é permitido adicionar cartazes inexistentes.
                    </p>
                    <div className="pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setShowOfficialCatalog(true);
                          setCatalogSearch('');
                        }}
                        className="h-7 text-[10px] font-black uppercase bg-white border-amber-300 text-amber-900 hover:bg-amber-100 shadow-xs cursor-pointer"
                      >
                        <BookOpen className="h-3 w-3 mr-1 text-amber-700" />
                        Escolher do Catálogo Oficial ({OFFICIAL_MY_JW_POSTERS.length} modelos)
                      </Button>
                    </div>
                  </div>
                </div>
              )
            )}

            {/* Campo 2: Nome do Cartaz */}
            <div className="space-y-1.5 text-left">
              <div className="flex items-center justify-between">
                <Label htmlFor="poster-name" className="text-[10px] font-black uppercase tracking-widest text-foreground">
                  Nome do Cartaz *
                </Label>
                {formData.code.trim() && livePreviewPub.name && formData.name === livePreviewPub.name && (
                  <span className="text-[9px] font-bold uppercase text-primary flex items-center gap-1 bg-primary/10 px-2 py-0.5 rounded-md">
                    <Sparkles className="h-2.5 w-2.5" />
                    Preenchido automaticamente
                  </span>
                )}
              </div>
              <Input
                id="poster-name"
                placeholder="Ex: O que você sabe sobre Deus?"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="font-black uppercase text-sm h-11 rounded-xl bg-neutral-50"
              />
            </div>

            {/* Campo 3: Destino (Carrinho ou Display) */}
            <div className="space-y-2 text-left">
              <Label className="text-[10px] font-black uppercase tracking-widest text-foreground">
                Destino do Cartaz (Se é para Carrinho ou Display) *
              </Label>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'carrinho', label: 'Carrinho', desc: 'Carrinho móvel', icon: ShoppingBag },
                  { id: 'display', label: 'Display', desc: 'Mesa ou balcão', icon: Tv },
                ].map((item) => {
                  const isSelected = formData.type === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, type: item.id as any }))}
                      className={cn(
                        "flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all",
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-neutral-50 hover:bg-neutral-100 text-neutral-700 border-neutral-200"
                      )}
                    >
                      <Icon className="h-5 w-5 mb-1.5" />
                      <span className="text-xs font-black uppercase tracking-wider">{item.label}</span>
                      <span className={cn(
                        "text-[9px] font-medium mt-0.5",
                        isSelected ? "text-white/80" : "text-muted-foreground"
                      )}>
                        {item.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Campos Secundários: Quantidade e Estado de Conservação */}
            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="space-y-1.5">
                <Label htmlFor="poster-qty" className="text-[10px] font-black uppercase tracking-widest text-foreground">
                  Quantidade Disponível
                </Label>
                <Input
                  id="poster-qty"
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
                  className="font-black text-center text-sm h-11 rounded-xl bg-neutral-50"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-foreground">
                  Estado de Conservação
                </Label>
                <Select
                  value={formData.condition}
                  onValueChange={(val: any) => setFormData(prev => ({ ...prev, condition: val }))}
                >
                  <SelectTrigger className="font-black uppercase text-xs h-11 rounded-xl bg-neutral-50">
                    <SelectValue placeholder="Selecione o estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="novo">Novo</SelectItem>
                    <SelectItem value="bom">Bom estado</SelectItem>
                    <SelectItem value="desgastado">Desgastado</SelectItem>
                    <SelectItem value="substituir">Precisa Substituir</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Observações Opcionais */}
            <div className="space-y-1.5 text-left">
              <Label htmlFor="poster-notes" className="text-[10px] font-black uppercase tracking-widest text-foreground">
                Observações / Localização (Opcional)
              </Label>
              <Input
                id="poster-notes"
                placeholder="Ex: Gaveta 2 do balcão, pasta azul..."
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                className="text-xs font-bold uppercase h-10 rounded-xl bg-neutral-50"
              />
            </div>

            {/* Alerta Visual de Cartaz Duplicado */}
            {existingDuplicate && (
              <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-50 text-amber-900 text-left space-y-2 animate-in fade-in duration-200 shadow-xs">
                <div className="flex items-center gap-2 text-amber-800 font-black text-xs uppercase tracking-wider">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>Cartaz já cadastrado para {existingDuplicate.type === 'display' ? 'Display' : 'Carrinho'}</span>
                </div>
                <p className="text-[11px] font-bold text-amber-900/90 leading-relaxed uppercase">
                  O cartaz <strong className="text-amber-950 font-black">"{existingDuplicate.name}"</strong> (código <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">{existingDuplicate.code}</code>) já está cadastrado como <strong className="text-amber-950 font-black">{existingDuplicate.type === 'display' ? 'Display' : 'Carrinho'}</strong> com {existingDuplicate.quantity} exemplar(es).
                </p>
                <div className="pt-0.5 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenEditModal(existingDuplicate)}
                    className="h-8 text-[10px] font-black uppercase tracking-wider bg-white border-amber-300 text-amber-900 hover:bg-amber-100 shadow-xs"
                  >
                    <Pencil className="h-3 w-3 mr-1.5 text-amber-700" />
                    Editar e aumentar quantidade
                  </Button>
                </div>
              </div>
            )}

          </div>

          <DialogFooter className="p-6 bg-neutral-50 border-t flex flex-col gap-2.5">
            <Button
              onClick={handleSavePoster}
              disabled={
                !formData.name.trim() || 
                !formData.code.trim() || 
                Boolean(existingDuplicate) ||
                (!livePreviewPub.foundInDatabase && !formData.customImageUrl.trim() && Boolean(formData.code.trim()))
              }
              className="w-full h-12 bg-primary font-black uppercase tracking-widest text-xs rounded-xl shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {existingDuplicate 
                ? 'Cartaz Já Cadastrado' 
                : (!livePreviewPub.foundInDatabase && !formData.customImageUrl.trim() && formData.code.trim()
                    ? 'Cartaz Não Reconhecido no Catálogo'
                    : (editingPoster ? 'Salvar Alterações' : 'Adicionar Cartaz')
                  )
              }
            </Button>
            <Button
              variant="ghost"
              onClick={() => setIsAddModalOpen(false)}
              className="w-full font-bold uppercase text-[10px] tracking-widest text-neutral-500"
            >
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação de Exclusão */}
      <AlertDialog open={!!deleteConfirmPoster} onOpenChange={(open) => !open && setDeleteConfirmPoster(null)}>
        <AlertDialogContent className="rounded-2xl max-w-[420px]">
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle className="uppercase font-black text-destructive flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Excluir Cartaz?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs font-bold uppercase text-muted-foreground pt-1">
              Tem certeza de que deseja remover o cartaz <strong className="text-foreground">{deleteConfirmPoster?.name}</strong> ({deleteConfirmPoster?.code})? Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
            <AlertDialogCancel className="font-bold uppercase text-xs">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeletePoster}
              className="bg-destructive hover:bg-destructive/90 font-black uppercase text-xs"
            >
              Sim, Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Lightbox / Visualização Ampliada do Cartaz */}
      <Dialog open={!!zoomPoster} onOpenChange={(open) => !open && setZoomPoster(null)}>
        <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden border-none shadow-2xl rounded-2xl bg-neutral-900 text-white">
          <div className="relative p-6 flex flex-col items-center justify-center">
            <button
              onClick={() => setZoomPoster(null)}
              className="absolute top-4 right-4 bg-white/20 hover:bg-white/30 text-white p-1.5 rounded-full transition-colors z-10"
            >
              <X className="h-5 w-5" />
            </button>

            {zoomPoster && (
              <div className="space-y-4 w-full text-center">
                <div className="w-full max-h-[65vh] flex items-center justify-center overflow-hidden rounded-xl bg-black/40 p-4 relative min-h-[220px]">
                  {getPosterImageUrl(zoomPoster.code, zoomPoster.type, zoomPoster.imageUrl) ? (
                    <img
                      src={getPosterImageUrl(zoomPoster.code, zoomPoster.type, zoomPoster.imageUrl)}
                      alt={zoomPoster.name}
                      referrerPolicy="no-referrer"
                      className="max-h-[60vh] object-contain rounded-lg shadow-2xl"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                        const parent = (e.target as HTMLElement).parentElement;
                        if (parent) {
                          const fb = parent.querySelector('.zoom-fallback') as HTMLElement;
                          if (fb) fb.style.display = 'flex';
                        }
                      }}
                    />
                  ) : null}
                  <div 
                    className="zoom-fallback flex-col items-center justify-center text-white/70 gap-2 p-6 text-center"
                    style={{ display: !getPosterImageUrl(zoomPoster.code, zoomPoster.type, zoomPoster.imageUrl) ? 'flex' : 'none' }}
                  >
                    <ImageOff className="h-12 w-12 text-white/50 stroke-[1.5]" />
                    <span className="text-xs font-black uppercase tracking-wider text-white/90">
                      Imagem indisponível
                    </span>
                    <span className="text-[10px] font-mono text-white/60">{zoomPoster.code}</span>
                  </div>
                </div>

                <div className="space-y-2 text-left px-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-xs text-primary-foreground bg-white/10 px-2.5 py-0.5 rounded-md">
                        {zoomPoster.code}
                      </span>

                      {/* Formato */}
                      {resolvePosterPublication(zoomPoster.code).formatInfo && (
                        <Badge className="font-black uppercase text-[9px] bg-primary/20 text-white border-white/20">
                          {resolvePosterPublication(zoomPoster.code).formatInfo?.label}
                        </Badge>
                      )}

                      {/* Idioma */}
                      {resolvePosterPublication(zoomPoster.code).languageInfo && (
                        <span className="inline-flex items-center gap-1 font-black uppercase text-[9px] bg-white/10 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-md">
                          <Globe className="h-3 w-3" />
                          <span>{resolvePosterPublication(zoomPoster.code).languageInfo?.name}</span>
                        </span>
                      )}
                    </div>

                    <Badge className="font-black uppercase text-[9px]">
                      {zoomPoster.type === 'carrinho' ? 'Carrinho' : 'Display'}
                    </Badge>
                  </div>
                  {resolvePosterPublication(zoomPoster.code).publicationReference && (
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-300 bg-amber-950/60 border border-amber-500/30 px-2.5 py-1 rounded-md w-fit">
                      <BookOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      <span>{resolvePosterPublication(zoomPoster.code).publicationReference}</span>
                    </div>
                  )}
                  <h3 className="font-black text-base uppercase leading-tight text-white">
                    {zoomPoster.name}
                  </h3>
                  {zoomPoster.notes && (
                    <p className="text-xs text-white/70 italic">
                      {zoomPoster.notes}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Compartilhamento Público e QR Code */}
      {activeUserId && (
        <PosterShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          userId={activeUserId}
          slug={publicMeta?.slug}
          congregationName={ownerProfile?.congregation}
          totalPosters={posters.length}
        />
      )}

    </div>
  );
}
