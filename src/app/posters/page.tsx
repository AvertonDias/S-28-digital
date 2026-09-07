'use client';

import React, { useState, useMemo } from 'react';
import { 
  useUser, 
  useFirestore, 
  useCollection, 
  useMemoFirebase, 
  setDocumentNonBlocking, 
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
  ArrowUpAZ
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
  sortPosters,
  resolvePosterPublication,
  cleanPosterCode,
  OFFICIAL_MY_JW_POSTERS 
} from '@/lib/poster-utils';
import { PosterShareModal } from '@/components/posters/PosterShareModal';

export default function PostersPage() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const { toast } = useToast();

  // Estados de Interface
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'todos' | 'carrinho' | 'display'>('todos');
  const [sortBy, setSortBy] = useState<PosterSortOption>('alpha-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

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

  // Contadores
  const stats = useMemo(() => {
    const total = posters.length;
    const carrinho = posters.filter(p => p.type === 'carrinho').length;
    const display = posters.filter(p => p.type === 'display').length;
    const totalExemplares = posters.reduce((acc, p) => acc + (Number(p.quantity) || 1), 0);
    return { total, carrinho, display, totalExemplares };
  }, [posters]);

  // Resolução em tempo real da publicação digitada no formulário
  const livePreviewPub = useMemo(() => {
    return resolvePosterPublication(formData.code, formData.customImageUrl);
  }, [formData.code, formData.customImageUrl]);

  // Verificação de cartaz duplicado (por código ou nome)
  const existingDuplicate = useMemo(() => {
    const rawCode = formData.code.trim().toLowerCase();
    const rawName = formData.name.trim().toLowerCase();
    if (!rawCode && !rawName) return null;

    const cleanInputCode = cleanPosterCode(rawCode);

    return posters.find(p => {
      if (editingPoster && p.id === editingPoster.id) return false;
      const pRawCode = p.code.trim().toLowerCase();
      const pCleanCode = cleanPosterCode(p.code);
      const pName = p.name.trim().toLowerCase();

      const matchesCode = (rawCode && pRawCode === rawCode) || (cleanInputCode && pCleanCode === cleanInputCode);
      const matchesName = Boolean(rawName && pName === rawName);

      return matchesCode || matchesName;
    });
  }, [formData.code, formData.name, posters, editingPoster]);

  // Preenchimento automático do nome ao digitar o código (ex: wp19.1 -> O que você sabe sobre Deus?)
  const handleCodeChange = (newCode: string) => {
    const resolved = resolvePosterPublication(newCode, formData.customImageUrl);
    setFormData(prev => {
      let newName = prev.name;
      // Preenche automaticamente o nome se a publicação for reconhecida com nome válido
      if (resolved.name && !resolved.name.startsWith('Publicação ')) {
        newName = resolved.name;
      }
      return {
        ...prev,
        code: newCode,
        name: newName,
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

  // Salvar Cartaz (Criar ou Atualizar)
  const handleSavePoster = () => {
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

    // Validação estrita: não permitir cartaz repetido (por código ou nome)
    const cleanNewCode = cleanPosterCode(trimmedCode);
    const duplicate = posters.find(p => {
      if (editingPoster && p.id === editingPoster.id) return false;
      const pRawCode = p.code.trim().toLowerCase();
      const pCleanCode = cleanPosterCode(p.code);
      const pName = p.name.trim().toLowerCase();

      const matchesCode = (trimmedCode && pRawCode === trimmedCode.toLowerCase()) || 
                          (cleanNewCode && pCleanCode === cleanNewCode);
      const matchesName = (trimmedName && pName === trimmedName.toLowerCase());

      return matchesCode || matchesName;
    });

    if (duplicate) {
      toast({
        variant: "destructive",
        title: "Cartaz já cadastrado!",
        description: `Este cartaz já existe no acervo: "${duplicate.name}" (código ${duplicate.code}). Para registrar mais unidades, edite o cartaz existente e aumente a quantidade.`,
      });
      return;
    }

    const resolved = resolvePosterPublication(trimmedCode, formData.customImageUrl.trim());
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

    setDocumentNonBlocking(docRef, payload, { merge: true });

    toast({
      title: editingPoster ? "Cartaz atualizado!" : "Cartaz adicionado!",
      description: `O cartaz "${trimmedName}" foi salvo com sucesso.`,
    });

    setIsAddModalOpen(false);
    setEditingPoster(null);
  };

  // Exclusão de Cartaz
  const handleDeletePoster = () => {
    if (!activeUserId || !db || !deleteConfirmPoster) return;

    const docRef = doc(db, 'users', activeUserId, 'posters', deleteConfirmPoster.id);
    deleteDocumentNonBlocking(docRef);

    toast({
      title: "Cartaz removido",
      description: `O cartaz "${deleteConfirmPoster.name}" foi excluído.`,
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
              onClick={() => setIsShareModalOpen(true)}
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

        {/* Resumo / Cards Estatísticos */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-neutral-200/80 shadow-xs flex items-center gap-3">
            <div className="bg-blue-50 text-blue-600 p-2 sm:p-2.5 rounded-lg border border-blue-100 shrink-0">
              <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-muted-foreground truncate">Total de Modelos</p>
              <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{stats.total}</p>
            </div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-neutral-200/80 shadow-xs flex items-center gap-3">
            <div className="bg-amber-50 text-amber-600 p-2 sm:p-2.5 rounded-lg border border-amber-100 shrink-0">
              <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-700 truncate">Para Carrinho</p>
              <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{stats.carrinho}</p>
            </div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-neutral-200/80 shadow-xs flex items-center gap-3">
            <div className="bg-purple-50 text-purple-600 p-2 sm:p-2.5 rounded-lg border border-purple-100 shrink-0">
              <Tv className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-purple-700 truncate">Para Display</p>
              <p className="text-lg sm:text-xl font-black text-foreground mt-0.5">{stats.display}</p>
            </div>
          </div>
        </div>

        {/* Barra de Filtros, Busca e Alternância de Visualização */}
        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
          
          {/* Abas de Filtro por Tipo */}
          <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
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
                    "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-neutral-100 hover:bg-neutral-200/70 text-neutral-600"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{filter.label}</span>
                  <span className={cn(
                    "ml-1 text-[10px] px-1.5 py-0.5 rounded-full",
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
              const imgUrl = poster.imageUrl || resolved.imageUrl;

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
                        className="fallback-container hidden flex-col items-center justify-center p-6 text-center text-neutral-400 gap-2"
                        style={{ display: !imgUrl ? 'flex' : 'none' }}
                      >
                        <ImageIcon className="h-12 w-12 stroke-[1.5]" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500">
                          Imagem não disponível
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

                      {/* Badge Flutuante de Destino (Carrinho / Display) */}
                      <div className="absolute top-2.5 left-2.5">
                        <Badge 
                          className={cn(
                            "font-black uppercase text-[9px] tracking-wider px-2.5 py-1 rounded-lg border shadow-xs flex items-center gap-1",
                            poster.type === 'carrinho' 
                              ? "bg-amber-500/90 hover:bg-amber-500 text-white border-amber-600" 
                              : "bg-purple-600/90 hover:bg-purple-600 text-white border-purple-700"
                          )}
                        >
                          {poster.type === 'carrinho' ? <ShoppingBag className="h-3 w-3" /> : <Tv className="h-3 w-3" />}
                          <span>
                            {poster.type === 'carrinho' ? 'Carrinho' : 'Display'}
                          </span>
                        </Badge>
                      </div>

                      {/* Badge de Quantidade Disponível */}
                      {poster.quantity > 1 && (
                        <div className="absolute top-2.5 right-2.5">
                          <span className="bg-neutral-900/80 text-white font-black text-[10px] px-2 py-0.5 rounded-md backdrop-blur-xs">
                            {poster.quantity} un.
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Informações Textuais */}
                    <div className="p-4 space-y-2 text-left">
                      
                      {/* Código do Cartaz com botão de cópia */}
                      <div className="flex items-center justify-between gap-2">
                        <span 
                          onClick={(e) => handleCopyCode(poster.code, e)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-mono font-black uppercase text-primary bg-primary/10 hover:bg-primary/20 px-2 py-0.5 rounded-md transition-colors cursor-pointer border border-primary/20"
                          title="Clique para copiar código"
                        >
                          <span>{poster.code}</span>
                          {copiedCode === poster.code ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3 opacity-60" />
                          )}
                        </span>

                        {poster.condition && (
                          <span className={cn(
                            "text-[9px] font-black uppercase px-2 py-0.5 rounded-full",
                            poster.condition === 'novo' && "bg-emerald-100 text-emerald-800",
                            poster.condition === 'bom' && "bg-blue-100 text-blue-800",
                            poster.condition === 'desgastado' && "bg-amber-100 text-amber-800",
                            poster.condition === 'substituir' && "bg-red-100 text-red-800"
                          )}>
                            {poster.condition}
                          </span>
                        )}
                      </div>

                      {/* Nome do Cartaz */}
                      <h4 className="font-black text-sm text-foreground uppercase line-clamp-2 leading-tight min-h-[2.5rem]">
                        {poster.name}
                      </h4>

                      {/* Observações, se houver */}
                      {poster.notes && (
                        <p className="text-[11px] text-muted-foreground font-medium line-clamp-2 italic">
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
                              />
                            ) : (
                              <ImageIcon className="h-4 w-4 text-neutral-400" />
                            )}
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
                          {poster.notes && (
                            <div className="text-[10px] text-muted-foreground font-normal normal-case italic">
                              {poster.notes}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-4">
                          <Badge 
                            variant="secondary"
                            className={cn(
                              "font-black text-[9px] uppercase px-2 py-0.5 rounded-md",
                              poster.type === 'carrinho' 
                                ? "bg-amber-100 text-amber-900 border border-amber-200" 
                                : "bg-purple-100 text-purple-900 border border-purple-200"
                            )}
                          >
                            {poster.type === 'carrinho' ? 'Carrinho' : 'Display'}
                          </Badge>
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
                  <span>{showOfficialCatalog ? 'Fechar catálogo do my.jw.org' : 'Escolher do catálogo do my.jw.org (38 cartazes)'}</span>
                </button>
              </div>

              {/* Painel do Catálogo Oficial Expandido */}
              {showOfficialCatalog && (
                <div className="mt-2 p-3 bg-neutral-100/90 rounded-xl border border-neutral-200 text-left space-y-2.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                      38 Cartazes Oficiais do Equipamento de Testemunho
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
                            p.code.toLowerCase() === item.code.toLowerCase() ||
                            cleanPosterCode(p.code) === cleanPosterCode(item.code) ||
                            p.name.toLowerCase() === item.name.toLowerCase()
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

            {/* Caixa de Detecção Automática da Publicação & Preview da Imagem */}
            {formData.code.trim() && (
              <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-3.5 text-left animate-in fade-in duration-200">
                <div className="w-14 h-18 bg-white rounded-lg border border-primary/20 overflow-hidden shrink-0 flex items-center justify-center shadow-xs">
                  {livePreviewPub.imageUrl ? (
                    <img 
                      src={livePreviewPub.imageUrl} 
                      alt="Preview" 
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain p-0.5"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-primary/40" />
                  )}
                </div>

                <div className="flex-1 space-y-1 overflow-hidden">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="text-[10px] font-black uppercase tracking-wider text-primary truncate">
                        Publicação Detectada
                      </span>
                    </div>

                    {/* Referência da Publicação em cima */}
                    {livePreviewPub.publicationReference && (
                      <span className="inline-flex items-center gap-1 bg-primary/10 text-primary px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider truncate border border-primary/20">
                        <BookOpen className="h-2.5 w-2.5 shrink-0" />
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
                        <span>Nome preenchido automaticamente</span>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, name: livePreviewPub.name }))}
                        className="text-[10px] font-black uppercase text-primary hover:underline flex items-center gap-1 mt-1"
                      >
                        <span>Restaurar tema oficial</span>
                      </button>
                    )
                  )}
                </div>
              </div>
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
                  <span>Cartaz já existente no acervo</span>
                </div>
                <p className="text-[11px] font-bold text-amber-900/90 leading-relaxed uppercase">
                  O cartaz <strong className="text-amber-950 font-black">"{existingDuplicate.name}"</strong> (código <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">{existingDuplicate.code}</code>) já está cadastrado com {existingDuplicate.quantity} exemplar(es).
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
              disabled={!formData.name.trim() || !formData.code.trim() || Boolean(existingDuplicate)}
              className="w-full h-12 bg-primary font-black uppercase tracking-widest text-xs rounded-xl shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {existingDuplicate ? 'Cartaz Já Cadastrado' : (editingPoster ? 'Salvar Alterações' : 'Adicionar Cartaz')}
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
                <div className="w-full max-h-[65vh] flex items-center justify-center overflow-hidden rounded-xl bg-black/40 p-2">
                  <img
                    src={zoomPoster.imageUrl || resolvePosterPublication(zoomPoster.code).imageUrl}
                    alt={zoomPoster.name}
                    referrerPolicy="no-referrer"
                    className="max-h-[60vh] object-contain rounded-lg shadow-2xl"
                  />
                </div>

                <div className="space-y-1.5 text-left px-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-xs text-primary-foreground bg-white/10 px-2.5 py-0.5 rounded-md">
                      {zoomPoster.code}
                    </span>
                    <Badge className="font-black uppercase text-[9px]">
                      {zoomPoster.type === 'carrinho' ? 'Carrinho' : 'Display'}
                    </Badge>
                  </div>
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
          congregationName={ownerProfile?.congregation}
          totalPosters={posters.length}
        />
      )}

    </div>
  );
}
