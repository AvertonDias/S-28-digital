'use client';
import { savePdf } from '@/lib/save-pdf';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  useUser, 
  useFirestore, 
  useCollection, 
  useDoc, 
  useMemoFirebase, 
  setDocumentNonBlocking 
} from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import { format, subMonths, addMonths, startOfMonth, setMonth, addYears, subYears } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from "@/components/ui/button";
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Trash2, 
  User, 
  CheckSquare2,
  Search,
  X,
  Loader2,
  AlertTriangle,
  Calendar as CalendarIcon,
  Filter,
  ShieldCheck,
  Hash,
  Save,
  History,
  ListChecks,
  CheckCircle2 as CheckIcon,
  RotateCcw,
  XCircle,
  Copy,
  LayoutGrid,
  Pencil,
  FileDown,
  Printer
} from "lucide-react";
import { useRouter } from 'next/navigation';
import { cn, cleanOklabForHtml2Canvas } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";

interface Publisher {
  id: string;
  name: string;
  apostilaQty: number;
  apostilaGQty: number;
  sentinelaQty: number;
  sentinelaGQty: number;
}

interface MonthlyChecks {
  apostila: boolean;
  apostilaG: boolean;
  sentinela: boolean;
  sentinelaG: boolean;
}

type FilterStatus = 'all' | 'pending' | 'completed';

export default function OrderFormPage() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'delivery' | 'totals' | 'history'>('delivery');
  const [historyMonth, setHistoryMonth] = useState<Date>(startOfMonth(subMonths(new Date(), 1)));
  const [pickerDate, setPickerDate] = useState<Date>(new Date());
  
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [isMounted, setIsMounted] = useState(false);
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [newPubForm, setNewPubForm] = useState({
    name: '',
    apostilaQty: '0',
    apostilaGQty: '0',
    sentinelaQty: '0',
    sentinelaGQty: '0',
  });

  const [editingPublisher, setEditingPublisher] = useState<Publisher | null>(null);
  const [editPubForm, setEditPubForm] = useState({
    name: '',
    apostilaQty: '0',
    apostilaGQty: '0',
    sentinelaQty: '0',
    sentinelaGQty: '0',
  });
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  const [selectedPubForDelivery, setSelectedPubForDelivery] = useState<Publisher | null>(null);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [deleteConfig, setDeleteConfig] = useState<{ id: string, name: string } | null>(null);
  
  const [toggleConfig, setToggleConfig] = useState<{ 
    publisherId: string, 
    field: keyof MonthlyChecks, 
    pubName: string, 
    itemLabel: string
  } | null>(null);

  const [confirmQtyConfig, setConfirmQtyConfig] = useState<{
    id: string,
    field: keyof Publisher,
    newValue: number,
    oldValue: number,
    pubName: string,
    label: string
  } | null>(null);

  const [localQtyValues, setLocalQtyValues] = useState<Record<string, string>>({});
  const [localNameValues, setLocalNameValues] = useState<Record<string, string>>({});

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const unlockBody = useCallback(() => {
    if (typeof document !== 'undefined') {
      document.body.style.pointerEvents = 'auto';
      document.body.style.overflow = 'auto';
    }
  }, []);

  useEffect(() => {
    if (!selectedPubForDelivery && !isAddModalOpen && !editingPublisher && !deleteConfig && !isClearConfirmOpen && !toggleConfig && !confirmQtyConfig) {
      unlockBody();
      const t = setTimeout(unlockBody, 400);
      return () => clearTimeout(t);
    }
  }, [selectedPubForDelivery, isAddModalOpen, editingPublisher, deleteConfig, isClearConfirmOpen, toggleConfig, confirmQtyConfig, unlockBody]);

  const apostilaPeriodHistory = useMemo(() => {
    const month = historyMonth.getMonth();
    const year = historyMonth.getFullYear();
    const startMonth = Math.floor(month / 2) * 2;
    const d1 = new Date(year, startMonth, 1);
    return format(d1, 'yyyy-MM');
  }, [historyMonth]);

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

  const orderFormCollectionRef = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return collection(db, 'users', activeUserId, 'order_form');
  }, [db, activeUserId]);

  const { data: orderFormData, isLoading: isFetchingOrderData } = useCollection(orderFormCollectionRef);

  const publishers: Publisher[] = orderFormData?.find(d => d.id === 'publishers')?.list || [];

  const allChecksDocs = useMemo(() => {
    if (!orderFormData) return {};
    const result: Record<string, any> = {};
    orderFormData.forEach(doc => {
      if (doc.id.startsWith('checks_')) {
        result[doc.id.replace('checks_', '')] = doc.checks || {};
      }
    });
    return result;
  }, [orderFormData]);

  const sessionChecks = useMemo(() => {
    return orderFormData?.find(d => d.id === 'session')?.checks || {};
  }, [orderFormData]);

  const checks = useMemo(() => {
    const combined: Record<string, MonthlyChecks> = {};
    
    if (activeTab === 'delivery') {
      publishers.forEach(p => {
        combined[p.id] = {
          sentinela: sessionChecks[p.id]?.sentinela || false,
          sentinelaG: sessionChecks[p.id]?.sentinelaG || false,
          apostila: sessionChecks[p.id]?.apostila || false,
          apostilaG: sessionChecks[p.id]?.apostilaG || false,
        };
      });
    } else {
      const monthKey = format(historyMonth, 'yyyy-MM');
      const sentinela = allChecksDocs[monthKey] || {};
      const apostila = allChecksDocs[apostilaPeriodHistory] || {};
      
      publishers.forEach(p => {
        combined[p.id] = {
          sentinela: sentinela[p.id]?.sentinela || false,
          sentinelaG: sentinela[p.id]?.sentinelaG || false,
          apostila: apostila[p.id]?.apostila || false,
          apostilaG: apostila[p.id]?.apostilaG || false,
        };
      });
    }
    return combined;
  }, [activeTab, sessionChecks, allChecksDocs, historyMonth, apostilaPeriodHistory, publishers]);

  const totals = useMemo(() => {
    return publishers.reduce((acc, pub) => {
      acc.apostila += (Number(pub.apostilaQty) || 0);
      acc.apostilaG += (Number(pub.apostilaGQty) || 0);
      acc.sentinela += (Number(pub.sentinelaQty) || 0);
      acc.sentinelaG += (Number(pub.sentinelaGQty) || 0);
      return acc;
    }, { apostila: 0, apostilaG: 0, sentinela: 0, sentinelaG: 0 });
  }, [publishers]);

  useEffect(() => {
    if (publishers.length > 0) {
      const currentIds = publishers.map(p => p.id);
      const isSync = orderedIds.length === currentIds.length && 
                     orderedIds.every(id => currentIds.includes(id));
      
      if (!isSync) {
        const sorted = [...publishers].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        setOrderedIds(sorted.map(p => p.id));
      }
    }
  }, [publishers.length, orderFormData, orderedIds.length]);

  useEffect(() => {
    if (isMounted && !isUserLoading && !user) {
      router.push('/login');
    }
  }, [user, isUserLoading, router, isMounted]);

  const handleSaveNewPublisher = () => {
    if (!newPubForm.name.trim() || !activeUserId || !db) return;

    const trimmedName = newPubForm.name.trim();
    const isDuplicate = publishers.some(p => p.name.trim().toLowerCase() === trimmedName.toLowerCase());

    if (isDuplicate) {
      toast({ variant: "destructive", title: "Nome Duplicado", description: `O publicador "${trimmedName}" já existe.`, });
      return;
    }

    const pubId = `pub_${Date.now()}`;
    const newPub: Publisher = {
      id: pubId,
      name: trimmedName,
      apostilaQty: parseInt(newPubForm.apostilaQty) || 0,
      apostilaGQty: parseInt(newPubForm.apostilaGQty) || 0,
      sentinelaQty: parseInt(newPubForm.sentinelaQty) || 0,
      sentinelaGQty: parseInt(newPubForm.sentinelaGQty) || 0,
    };

    const newList = [...publishers, newPub];
    const publishersRef = doc(db, 'users', activeUserId, 'order_form', 'publishers');
    setDocumentNonBlocking(publishersRef, { list: newList }, { merge: true });

    toast({ title: "Salvo com sucesso!", description: `"${newPub.name}" foi adicionado.`, });
    setNewPubForm({ name: '', apostilaQty: '0', apostilaGQty: '0', sentinelaQty: '0', sentinelaGQty: '0' });
    setIsAddModalOpen(false);
  };

  const confirmDelete = () => {
    if (!deleteConfig || !db || !activeUserId) return;
    const newList = publishers.filter(p => p.id !== deleteConfig.id);
    const publishersRef = doc(db, 'users', activeUserId, 'order_form', 'publishers');
    setDocumentNonBlocking(publishersRef, { list: newList }, { merge: true });
    setDeleteConfig(null);
    if (selectedPubForDelivery?.id === deleteConfig.id) setSelectedPubForDelivery(null);
  };

  const handleClearAllDeliveries = () => {
    if (!db || !activeUserId) return;

    const sessionRef = doc(db, 'users', activeUserId, 'order_form', 'session');
    setDocumentNonBlocking(sessionRef, { checks: {} }, { merge: false });

    toast({
      title: "Lista de Entrega Limpa",
      description: `Todos os itens da aba Lista voltaram para pendente. O histórico de meses permanece salvo.`,
    });
    setIsClearConfirmOpen(false);
  };

  const getApostilaPeriod = (baseDate: Date) => {
    const month = baseDate.getMonth();
    const year = baseDate.getFullYear();
    const startMonth = Math.floor(month / 2) * 2;
    const d1 = new Date(year, startMonth, 1);
    const d2 = new Date(year, startMonth + 1, 1);
    return {
      key: format(d1, 'yyyy-MM'),
      label: `${format(d1, 'MMM', { locale: ptBR })}/${format(d2, 'MMM', { locale: ptBR })}`.toUpperCase()
    };
  };

  const handleConfirmToggle = async (monthToUse: Date, forceValue: boolean) => {
    if (!toggleConfig || !activeUserId || !db) return;
    const { publisherId, field } = toggleConfig;
    
    setToggleConfig(null);

    const isApostilaField = field === 'apostila' || field === 'apostilaG';
    const periodData = isApostilaField ? getApostilaPeriod(monthToUse) : { key: format(monthToUse, 'yyyy-MM') };
    
    const historyRef = doc(db, 'users', activeUserId, 'order_form', `checks_${periodData.key}`);
    setDocumentNonBlocking(historyRef, {
      checks: {
        [publisherId]: {
          [field]: forceValue
        }
      }
    }, { merge: true });

    const sessionRef = doc(db, 'users', activeUserId, 'order_form', 'session');
    setDocumentNonBlocking(sessionRef, {
      checks: {
        [publisherId]: {
          [field]: forceValue
        }
      }
    }, { merge: true });

    toast({
      title: forceValue ? "Entrega registrada!" : "Entrega removida!",
      description: `Atualizado para ${isApostilaField ? getApostilaPeriod(monthToUse).label : format(monthToUse, 'MMMM/yy', { locale: ptBR }).toUpperCase()}.`,
    });
  };

  const handleOpenEditModal = (pub: Publisher) => {
    setEditingPublisher(pub);
    setEditPubForm({
      name: pub.name || '',
      apostilaQty: String(pub.apostilaQty ?? 0),
      apostilaGQty: String(pub.apostilaGQty ?? 0),
      sentinelaQty: String(pub.sentinelaQty ?? 0),
      sentinelaGQty: String(pub.sentinelaGQty ?? 0),
    });
  };

  const handleSaveEditPublisher = () => {
    if (!editingPublisher || !activeUserId || !db) return;
    const trimmedName = editPubForm.name.trim();
    if (!trimmedName) {
      toast({ variant: "destructive", title: "Nome Obrigatório", description: "Informe o nome do publicador." });
      return;
    }

    const isDuplicate = publishers.some(
      p => p.id !== editingPublisher.id && p.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      toast({ variant: "destructive", title: "Nome Duplicado", description: `Já existe outro publicador cadastrado com o nome "${trimmedName}".` });
      return;
    }

    const updatedPublisher: Publisher = {
      ...editingPublisher,
      name: trimmedName,
      apostilaQty: Math.max(0, parseInt(editPubForm.apostilaQty) || 0),
      apostilaGQty: Math.max(0, parseInt(editPubForm.apostilaGQty) || 0),
      sentinelaQty: Math.max(0, parseInt(editPubForm.sentinelaQty) || 0),
      sentinelaGQty: Math.max(0, parseInt(editPubForm.sentinelaGQty) || 0),
    };

    const newList = publishers.map(p => p.id === editingPublisher.id ? updatedPublisher : p);
    const publishersRef = doc(db, 'users', activeUserId, 'order_form', 'publishers');
    setDocumentNonBlocking(publishersRef, { list: newList }, { merge: true });

    if (selectedPubForDelivery?.id === editingPublisher.id) {
      setSelectedPubForDelivery(updatedPublisher);
    }

    toast({
      title: "Alterações Salvas!",
      description: `As quantidades de "${updatedPublisher.name}" foram atualizadas com sucesso.`,
    });

    setEditingPublisher(null);
  };

  const handleDownloadPDF = async () => {
    if (isDownloadingPDF) return;
    setIsDownloadingPDF(true);

    toast({
      title: "Gerando PDF da Lista...",
      description: "Formatando publicadores e pedidos para impressão...",
    });

    try {
      const jspdfModule = await import('jspdf');
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;
      const html2canvas = (await import('html2canvas')).default;

      const element = document.getElementById('periodicals-delivery-pdf-content');
      if (!element) throw new Error('Elemento de impressão não encontrado');

      const scale = 2.5;
      const canvas = await html2canvas(element, {
        scale: scale,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 1000,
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
          pdf.text(`Lista de Entrega de Periódicos`, sideMarginMm, pdfHeight - 4);
          pdf.text(`Página ${pageNum}`, pdfWidth / 2, pdfHeight - 4, { align: 'center' });
          pdf.text(`Impresso por S-28 Digital em ${timestamp}`, pdfWidth - sideMarginMm, pdfHeight - 4, { align: 'right' });
        }

        currentYPx += sliceHeightPx;
        pageNum++;
      }

      const fileDate = format(new Date(), 'yyyy-MM-dd');
      await savePdf(pdf, `Lista_Entrega_Periodicos_${fileDate}.pdf`);

      toast({
        title: "PDF gerado com sucesso!",
        description: "A lista de entrega de publicações foi baixada.",
      });
    } catch (error) {
      console.error('Erro ao gerar PDF da lista de entrega:', error);
      toast({
        variant: "destructive",
        title: "Erro ao gerar PDF",
        description: "Não foi possível gerar o documento em PDF.",
      });
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  const saveQtyChange = (id: string, field: keyof Publisher, value: number) => {
    if (!db || !activeUserId) return;
    const newList = publishers.map(p => p.id === id ? { ...p, [field]: value } : p);
    const publishersRef = doc(db, 'users', activeUserId, 'order_form', 'publishers');
    setDocumentNonBlocking(publishersRef, { list: newList }, { merge: true });
  };

  const handleFieldChange = (id: string, field: keyof Publisher, value: string | number) => {
    if (!db || !activeUserId) return;
    const newList = publishers.map(p => p.id === id ? { ...p, [field]: value } : p);
    const publishersRef = doc(db, 'users', activeUserId, 'order_form', 'publishers');
    setDocumentNonBlocking(publishersRef, { list: newList }, { merge: true });
  };

  const handleCopyTotals = () => {
    const text = `RESUMO DE PERIÓDICOS\n\n` +
      `APOSTILA (N): ${totals.apostila}\n` +
      `APOSTILA (G): ${totals.apostilaG}\n` +
      `SENTINELA (N): ${totals.sentinela}\n` +
      `SENTINELA (G): ${totals.sentinelaG}`;
    
    navigator.clipboard.writeText(text);
    toast({
      title: "Resumo copiado!",
      description: "As quantidades totais foram copiadas para a área de transferência.",
    });
  };

  const filteredPublishers = useMemo(() => {
    const baseList = orderedIds.map(id => publishers.find(p => p.id === id)).filter((p): p is Publisher => !!p);
    return baseList.filter(pub => {
      const matchesSearch = (pub.name || "").toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;

      const state = checks[pub.id] || { apostila: false, apostilaG: false, sentinela: false, sentinelaG: false };
      const itemsWithQty = [
        { qty: pub.apostilaQty, checked: state.apostila },
        { qty: pub.apostilaGQty, checked: state.apostilaG },
        { qty: pub.sentinelaQty, checked: state.sentinela },
        { qty: pub.sentinelaGQty, checked: state.sentinelaG },
      ].filter(i => i.qty > 0);

      switch (filterStatus) {
        case 'pending': return itemsWithQty.some(i => !i.checked);
        case 'completed': return itemsWithQty.length > 0 && itemsWithQty.every(i => i.checked);
        default: return true;
      }
    });
  }, [publishers, searchTerm, orderedIds, filterStatus, checks]);

  const renderItemCell = (pub: Publisher, checkField: keyof MonthlyChecks, qtyField: 'apostilaQty' | 'apostilaGQty' | 'sentinelaQty' | 'sentinelaGQty', label: string) => {
    const state = checks[pub.id] || { apostila: false, apostilaG: false, sentinela: false, sentinelaG: false };
    const currentQty = Number(pub[qtyField]) || 0;
    const hasQty = currentQty > 0;
    const isChecked = hasQty ? (state[checkField] || false) : false;

    return (
      <div 
        onClick={(e) => {
          e.stopPropagation();
          if (!hasQty) return;
          setToggleConfig({ 
            publisherId: pub.id, 
            field: checkField, 
            pubName: pub.name, 
            itemLabel: label
          });
        }}
        className={cn(
          "flex flex-col items-center justify-center p-3 rounded-xl border transition-all select-none h-full", 
          hasQty 
            ? (isChecked 
                ? "bg-accent/15 border-accent/40 cursor-pointer hover:bg-accent/20" 
                : "bg-white border-neutral-200 cursor-pointer hover:border-primary/50 hover:bg-primary/5 shadow-xs") 
            : "bg-neutral-50 border-neutral-100 opacity-40 cursor-not-allowed"
        )}
      >
        <span className="text-[10px] font-black uppercase tracking-widest text-foreground mb-2 text-center leading-tight">{label}</span>
        <div className="flex items-center gap-3">
          <div 
            className={cn(
              "w-10 h-9 flex items-center justify-center rounded-lg font-black text-sm transition-colors border",
              hasQty 
                ? (isChecked 
                    ? "bg-accent/20 border-accent/30 text-accent-foreground" 
                    : "bg-neutral-100/90 border-neutral-200 text-neutral-800") 
                : "bg-neutral-100/40 border-neutral-100 text-neutral-400"
            )}
            title="Quantidade fixa cadastrada (edite pelo botão de editar)"
          >
            {currentQty}
          </div>
          <div className={cn(
            "h-6 w-6 border-2 rounded-md flex items-center justify-center transition-colors shrink-0",
            isChecked ? "bg-primary border-primary text-primary-foreground" : "border-neutral-300 bg-white text-transparent"
          )}>
            <CheckIcon className="h-4 w-4 stroke-[3]" />
          </div>
        </div>
      </div>
    );
  };

  if (!isMounted) return null;
  if (isUserLoading || isCheckingHelper || !user) return <div className="p-20 text-center"><Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" /></div>;

  return (
    <div className="bg-neutral-50 pt-20 pb-12 px-2 sm:px-4 font-body w-full">
      <div className="max-w-6xl mx-auto space-y-4">
        
        {helperInvite && (
          <div className="bg-accent/10 border border-accent/20 p-3 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
            <ShieldCheck className="h-5 w-5 text-accent-foreground shrink-0" />
            <div className="text-left">
              <p className="text-xs font-black uppercase text-accent-foreground">Acesso Ajudante</p>
              <p className="text-[10px] font-bold text-muted-foreground uppercase">
                {ownerProfile?.congregation ? `Congregação ${ownerProfile.congregation}` : `Conta de ${helperInvite.ownerName}`}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border shadow-sm">
          <div className="flex items-center gap-2 flex-1">
            <div className="bg-primary/10 p-2 rounded-lg shrink-0">
              <CheckSquare2 className="h-5 w-5 text-primary" />
            </div>
            <div className="text-left overflow-hidden">
              <h1 className="text-base font-black uppercase tracking-tight truncate leading-none">Controle de Periódicos</h1>
              <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Gestão de entregas mensais</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5">
            <Button 
              variant="outline" 
              onClick={handleDownloadPDF}
              disabled={isDownloadingPDF || publishers.length === 0}
              className="bg-white border-neutral-200 hover:bg-primary/5 hover:border-primary/40 font-black uppercase text-[10px] tracking-widest h-9 px-4 w-full sm:w-auto shadow-sm gap-2 text-foreground"
            >
              {isDownloadingPDF ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <FileDown className="h-4 w-4 text-primary" />}
              <span>Gerar PDF da Lista</span>
            </Button>

            {activeTab === 'delivery' && (
              <Button 
                variant="outline" 
                onClick={() => setIsClearConfirmOpen(true)}
                className="text-destructive hover:bg-destructive/10 border-destructive/20 font-black uppercase text-[10px] tracking-widest h-9 px-4 w-full sm:w-auto"
              >
                <RotateCcw className="h-4 w-4 mr-2" /> Limpar Lista Visual
              </Button>
            )}
            <Button onClick={() => setIsAddModalOpen(true)} className="bg-primary hover:bg-primary/90 font-black uppercase text-[10px] tracking-widest h-9 px-5 w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" /> Novo Registro
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)} className="w-full">
          <TabsList className="bg-white border p-1 h-12 w-full grid grid-cols-3 rounded-xl mb-4">
            <TabsTrigger value="delivery" className="font-black uppercase text-[10px] tracking-[0.1em] gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <ListChecks className="h-4 w-4" /> Entrega
            </TabsTrigger>
            <TabsTrigger value="totals" className="font-black uppercase text-[10px] tracking-[0.1em] gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <LayoutGrid className="h-4 w-4" /> Totais
            </TabsTrigger>
            <TabsTrigger value="history" className="font-black uppercase text-[10px] tracking-[0.1em] gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <History className="h-4 w-4" /> Histórico
            </TabsTrigger>
          </TabsList>

          <TabsContent value="delivery" className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative group flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Pesquisar por nome..." 
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-10 h-12 bg-white border-neutral-200 font-bold uppercase text-xs"
                />
                {searchTerm && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 text-muted-foreground hover:text-foreground"
                    onClick={() => setSearchTerm('')}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <Select value={filterStatus} onValueChange={(v: FilterStatus) => setFilterStatus(v)}>
                <SelectTrigger className="h-12 bg-white font-bold uppercase text-[10px] tracking-widest min-w-[180px] sm:w-[200px]">
                  <Filter className="h-4 w-4 mr-2 text-primary" />
                  <SelectValue placeholder="Filtrar Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[10px] font-black uppercase">Todos</SelectItem>
                  <SelectItem value="pending" className="text-[10px] font-black uppercase text-destructive">Pendentes</SelectItem>
                  <SelectItem value="completed" className="text-[10px] font-black uppercase text-emerald-600">Entregues</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {filteredPublishers.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed p-20 text-center opacity-40">
                <User className="h-12 w-12 mx-auto mb-2" />
                <p className="font-black uppercase text-[10px] tracking-widest">Nenhum publicador encontrado</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPublishers.map((pub) => {
                  const state = checks[pub.id] || { apostila: false, apostilaG: false, sentinela: false, sentinelaG: false };
                  const pendingCount = [
                    pub.apostilaQty > 0 && !state.apostila,
                    pub.apostilaGQty > 0 && !state.apostilaG,
                    pub.sentinelaQty > 0 && !state.sentinela,
                    pub.sentinelaGQty > 0 && !state.sentinelaG,
                  ].filter(Boolean).length;

                  const totalItems = [pub.apostilaQty, pub.apostilaGQty, pub.sentinelaQty, pub.sentinelaGQty].filter(q => q > 0).length;

                  return (
                    <Card 
                      key={pub.id} 
                      onClick={() => setSelectedPubForDelivery(pub)}
                      className="cursor-pointer hover:shadow-md transition-all active:scale-[0.98] border-none shadow-sm overflow-hidden group bg-white"
                    >
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 overflow-hidden flex-1 min-w-0">
                          <div className={cn(
                            "h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-colors",
                            totalItems === 0 ? "bg-neutral-100 text-neutral-400" : (pendingCount === 0 ? "bg-accent/20 text-accent-foreground" : "bg-primary/10 text-primary")
                          )}>
                            {pendingCount === 0 && totalItems > 0 ? <CheckIcon className="h-5 w-5" /> : <User className="h-5 w-5" />}
                          </div>
                          <div className="text-left overflow-hidden min-w-0">
                            <p className="font-black uppercase text-sm truncate leading-none">{pub.name}</p>
                            <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-tight mt-1 truncate">
                              {totalItems === 0 ? 'Sem pedidos fixos' : `${totalItems} Itens • ${pendingCount === 0 ? 'Tudo entregue' : `${pendingCount} pendente(s)`}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditModal(pub);
                            }}
                            title="Editar quantidades do publicador"
                            className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>

                          <Badge variant={pendingCount === 0 ? "secondary" : "default"} className={cn(
                            "shrink-0 font-black uppercase text-[8px] tracking-widest",
                            pendingCount === 0 && totalItems > 0 ? "bg-accent/20 text-accent-foreground" : ""
                          )}>
                            {pendingCount === 0 && totalItems > 0 ? "OK" : (pendingCount > 0 ? `${pendingCount} PEND.` : "Vazio")}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="totals" className="space-y-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center">
              <h2 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground px-1">
                Resumo Geral de Pedidos Fixos
              </h2>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleCopyTotals}
                className="h-8 text-[9px] font-black uppercase tracking-widest gap-2 bg-white"
              >
                <Copy className="h-3 w-3" /> Copiar Resumo
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Apostila (N)", value: totals.apostila, color: "bg-blue-50 text-blue-700 border-blue-100" },
                { label: "Apostila (G)", value: totals.apostilaG, color: "bg-indigo-50 text-indigo-700 border-indigo-100" },
                { label: "Sentinela (N)", value: totals.sentinela, color: "bg-emerald-50 text-emerald-700 border-emerald-100" },
                { label: "Sentinela (G)", value: totals.sentinelaG, color: "bg-teal-50 text-teal-700 border-teal-100" },
              ].map((item, idx) => (
                <Card key={idx} className={cn("border shadow-sm overflow-hidden", item.color)}>
                  <CardContent className="p-6 flex flex-col items-center justify-center text-center space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-70">{item.label}</p>
                    <p className="text-4xl font-black tabular-nums">{item.value}</p>
                    <p className="text-[9px] font-bold uppercase opacity-60">Exemplares Fixos</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="history" className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex items-center bg-white p-0.5 rounded-lg border justify-between overflow-hidden sm:min-w-[200px]">
                <Button variant="ghost" size="icon" onClick={() => setHistoryMonth(prev => subMonths(prev, 1))} className="h-8 w-8"><ChevronLeft className="h-4 w-4" /></Button>
                <Popover>
                  <PopoverTrigger asChild>
                    <div className="flex-1 px-2 font-black text-[10px] uppercase tracking-widest text-center flex items-center justify-center gap-1 cursor-pointer h-8">
                      <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                      <span className="truncate">{format(historyMonth, 'MMMM yyyy', { locale: ptBR })}</span>
                    </div>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-3" align="center">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between pb-2 border-b">
                        <Button variant="ghost" size="icon" onClick={() => setHistoryMonth(prev => subYears(prev, 1))}><ChevronLeft className="h-4 w-4" /></Button>
                        <span className="text-[10px] font-black uppercase">{format(historyMonth, 'yyyy')}</span>
                        <Button variant="ghost" size="icon" onClick={() => setHistoryMonth(prev => addYears(prev, 1))}><ChevronRight className="h-4 w-4" /></Button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {Array.from({ length: 12 }).map((_, i) => (
                          <Button key={i} variant={historyMonth.getMonth() === i ? "default" : "ghost"} className="h-9 text-[10px] font-bold uppercase" onClick={() => { setHistoryMonth(setMonth(historyMonth, i)); }}>{format(setMonth(historyMonth, i), 'MMM', { locale: ptBR })}</Button>
                        ))}
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
                <Button variant="ghost" size="icon" onClick={() => setHistoryMonth(prev => addMonths(prev, 1))} className="h-8 w-8"><ChevronRight className="h-4 w-4" /></Button>
              </div>

              <div className="relative group flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Pesquisar..." 
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)} 
                  className="pl-10 pr-10 h-10 bg-white font-bold uppercase text-xs" 
                />
                {searchTerm && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => setSearchTerm('')}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <Select value={filterStatus} onValueChange={(v: FilterStatus) => setFilterStatus(v)}>
                <SelectTrigger className="h-10 bg-white font-bold uppercase text-[9px] min-w-[160px]">
                  <Filter className="h-3 w-3 mr-2 text-primary" /> <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[9px] font-black uppercase">Todos</SelectItem>
                  <SelectItem value="pending" className="text-[9px] font-black uppercase text-destructive">Pendentes</SelectItem>
                  <SelectItem value="completed" className="text-[9px] font-black uppercase text-emerald-600">Entregues</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {filteredPublishers.map((pub) => (
                <Card key={pub.id} className="border-none shadow-md overflow-hidden bg-white">
                  <div className="p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-3">
                      <div className="flex items-center gap-2 flex-1">
                        <div className="bg-primary/10 p-1.5 rounded-full"><User className="h-4 w-4 text-primary" /></div>
                        <Input 
                          value={localNameValues[pub.id] ?? pub.name ?? ''}
                          onChange={(e) => setLocalNameValues(prev => ({ ...prev, [pub.id]: e.target.value }))}
                          onBlur={() => {
                            const val = localNameValues[pub.id]?.trim();
                            if (val && val !== pub.name) handleFieldChange(pub.id, 'name', val);
                            setLocalNameValues(prev => { const n = { ...prev }; delete n[pub.id]; return n; });
                          }}
                          className="border-none shadow-none focus-visible:ring-0 font-black uppercase text-sm h-8 bg-transparent p-0"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleOpenEditModal(pub)} 
                          title="Editar quantidades do publicador"
                          className="h-8 w-8 text-primary hover:bg-primary/10 rounded-lg"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => setDeleteConfig({ id: pub.id, name: pub.name })} 
                          className="h-8 w-8 text-destructive hover:bg-destructive/10 rounded-lg"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {renderItemCell(pub, 'apostila', 'apostilaQty', 'Apostila (N)')}
                      {renderItemCell(pub, 'apostilaG', 'apostilaGQty', 'Apostila (G)')}
                      {renderItemCell(pub, 'sentinela', 'sentinelaQty', 'Sentinela (N)')}
                      {renderItemCell(pub, 'sentinelaG', 'sentinelaGQty', 'Sentinela (G)')}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        <div className="p-4 bg-primary/5 rounded-xl border border-primary/10 flex items-start gap-3 text-left">
          <div className="bg-primary p-1.5 rounded-full mt-0.5 shrink-0"><CheckSquare2 className="h-3 w-3 text-primary-foreground" /></div>
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase text-foreground">Gestão Digital</p>
            <p className="text-[10px] font-bold text-muted-foreground uppercase leading-relaxed">Clique no nome para registrar entregas. A aba Totais ajuda a planejar o pedido mensal da congregação.</p>
          </div>
        </div>
      </div>

      <Dialog 
        open={!!selectedPubForDelivery} 
        onOpenChange={(open) => !open && setSelectedPubForDelivery(null)}
      >
        <DialogContent 
          className="sm:max-w-[450px] p-0 overflow-hidden border-none shadow-2xl [&>button:last-child]:hidden"
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogHeader className="p-6 bg-primary/5 border-b border-primary/10 text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-primary/20 p-2 rounded-lg"><User className="h-5 w-5 text-primary" /></div>
                <DialogTitle className="uppercase font-black text-lg tracking-tight">{selectedPubForDelivery?.name}</DialogTitle>
              </div>
              <div className="flex items-center gap-1">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => { 
                    if (selectedPubForDelivery) {
                      handleOpenEditModal(selectedPubForDelivery);
                    }
                  }} 
                  title="Editar quantidades"
                  className="h-8 w-8 text-primary hover:bg-primary/10 rounded-lg"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => { 
                    selectedPubForDelivery && setDeleteConfig({ id: selectedPubForDelivery.id, name: selectedPubForDelivery.name }); 
                  }} 
                  className="h-8 w-8 text-destructive hover:bg-destructive/10 rounded-lg"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <DialogDescription className="text-[10px] font-bold uppercase text-muted-foreground mt-2">Escolha a publicação para marcar a entrega</DialogDescription>
          </DialogHeader>

          <div className="p-6 grid grid-cols-2 gap-4 auto-rows-fr">
            {selectedPubForDelivery && (
              <>
                {renderItemCell(selectedPubForDelivery, 'apostila', 'apostilaQty', 'Apostila (N)')}
                {renderItemCell(selectedPubForDelivery, 'apostilaG', 'apostilaGQty', 'Apostila (G)')}
                {renderItemCell(selectedPubForDelivery, 'sentinela', 'sentinelaQty', 'Sentinela (N)')}
                {renderItemCell(selectedPubForDelivery, 'sentinelaG', 'sentinelaGQty', 'Sentinela (G)')}
              </>
            )}
          </div>

          <DialogFooter className="p-6 bg-neutral-50 border-t border-neutral-100 flex flex-col sm:flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                const p = selectedPubForDelivery;
                if (p) handleOpenEditModal(p);
              }}
              className="w-full font-black uppercase text-[10px] tracking-widest h-11 border-primary/30 text-primary hover:bg-primary/10 gap-2"
            >
              <Pencil className="h-3.5 w-3.5" /> Editar Quantidades
            </Button>
            <Button variant="ghost" onClick={() => setSelectedPubForDelivery(null)} className="w-full font-black uppercase text-[10px] tracking-widest h-11">Fechar Detalhes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog 
        open={!!toggleConfig} 
        onOpenChange={(open) => !open && setToggleConfig(null)}
      >
        <DialogContent 
          className="bg-white border-none shadow-2xl rounded-2xl sm:max-w-[420px] p-0 overflow-hidden [&>button:last-child]:hidden"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="bg-primary/20 p-2.5 rounded-xl">
                <CalendarIcon className="h-6 w-6 text-primary" />
              </div>
              <DialogHeader className="text-left">
                <DialogTitle className="uppercase font-black text-lg tracking-tight">Registrar Entrega</DialogTitle>
                <DialogDescription className="text-[10px] font-bold uppercase text-muted-foreground">Selecione o período de entrega</DialogDescription>
              </DialogHeader>
            </div>

            <div className="text-left space-y-4">
              <p className="text-xs font-bold text-foreground uppercase leading-relaxed">
                Atualizando <strong className="text-primary">"{toggleConfig?.itemLabel}"</strong> para <strong className="text-primary">{toggleConfig?.pubName}</strong>.
              </p>
              
              <div className="space-y-4 p-4 border rounded-xl bg-neutral-50/50">
                <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPickerDate(prev => subYears(prev, 1))}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs font-black uppercase tracking-widest text-foreground">{format(pickerDate, 'yyyy')}</span>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPickerDate(prev => addYears(prev, 1))}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 12 }).map((_, i) => {
                    const date = setMonth(pickerDate, i);
                    if (!toggleConfig) return null;
                    
                    const pubId = toggleConfig.publisherId;
                    const field = toggleConfig.field;
                    const isApostila = field === 'apostila' || field === 'apostilaG';
                    const period = isApostila ? getApostilaPeriod(date) : { label: format(date, 'MMMM yyyy', { locale: ptBR }).toUpperCase(), key: format(date, 'yyyy-MM') };
                    
                    const isChecked = (allChecksDocs[period.key]?.[pubId]?.[field]) || false;

                    return (
                      <Button 
                        key={i}
                        variant={isChecked ? "default" : "outline"}
                        className={cn(
                          "h-10 p-0 font-black uppercase text-[9px] tracking-widest transition-all relative overflow-hidden group/month",
                          isChecked && "bg-primary text-primary-foreground border-primary shadow-sm"
                        )}
                        onClick={() => handleConfirmToggle(date, !isChecked)}
                      >
                        <span className="relative z-10">{isApostila ? period.label : format(date, 'MMM', { locale: ptBR })}</span>
                        {isChecked && (
                          <div className="absolute inset-0 bg-primary flex items-center justify-center opacity-0 group-hover/month:opacity-100 transition-opacity">
                            <XCircle className="h-4 w-4 text-white" />
                          </div>
                        )}
                        {isChecked && <CheckIcon className="absolute bottom-1 right-1 h-2.5 w-2.5 opacity-50" />}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          <div className="p-4 bg-neutral-50 border-t border-neutral-100">
            <Button variant="ghost" onClick={() => setToggleConfig(null)} className="w-full font-black uppercase text-[10px] tracking-widest h-10">
              Cancelar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isAddModalOpen} onOpenChange={(open) => !open && setIsAddModalOpen(false)}>
        <DialogContent 
          className="sm:max-w-[450px] p-0 overflow-hidden border-none shadow-2xl [&>button:last-child]:hidden"
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogHeader className="p-6 bg-primary/5 border-b border-primary/10 text-left">
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-primary/20 p-2 rounded-lg"><Plus className="h-5 w-5 text-primary" /></div>
              <DialogTitle className="uppercase font-black text-lg">Novo Periódico</DialogTitle>
            </div>
            <DialogDescription className="text-xs font-bold uppercase text-muted-foreground">Cadastre as quantidades fixas de um publicador.</DialogDescription>
          </DialogHeader>
          <div className="p-6 space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest ml-1">Nome do Publicador</Label>
              <Input placeholder="Ex: João Silva" value={newPubForm.name} onChange={(e) => setNewPubForm(prev => ({ ...prev, name: e.target.value }))} className="font-bold uppercase h-11" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label className="text-[10px] font-black uppercase tracking-widest">Apostila (N)</Label><Input type="number" value={newPubForm.apostilaQty} onChange={(e) => setNewPubForm(prev => ({ ...prev, apostilaQty: e.target.value }))} className="font-black text-center h-11" /></div>
              <div className="space-y-2"><Label className="text-[10px] font-black uppercase tracking-widest">Apostila (G)</Label><Input type="number" value={newPubForm.apostilaGQty} onChange={(e) => setNewPubForm(prev => ({ ...prev, apostilaGQty: e.target.value }))} className="font-black text-center h-11" /></div>
              <div className="space-y-2"><Label className="text-[10px] font-black uppercase tracking-widest">Sentinela (N)</Label><Input type="number" value={newPubForm.sentinelaQty} onChange={(e) => setNewPubForm(prev => ({ ...prev, sentinelaQty: e.target.value }))} className="font-black text-center h-11" /></div>
              <div className="space-y-2"><Label className="text-[10px] font-black uppercase tracking-widest">Sentinela (G)</Label><Input type="number" value={newPubForm.sentinelaGQty} onChange={(e) => setNewPubForm(prev => ({ ...prev, sentinelaGQty: e.target.value }))} className="font-black text-center h-11" /></div>
            </div>
          </div>
          <DialogFooter className="p-6 bg-neutral-50 border-t flex flex-col gap-3">
            <Button onClick={handleSaveNewPublisher} disabled={!newPubForm.name.trim()} className="w-full h-12 bg-primary font-black uppercase tracking-widest"><Save className="h-4 w-4 mr-2" /> Salvar</Button>
            <Button variant="ghost" onClick={() => setIsAddModalOpen(false)} className="w-full font-bold uppercase text-[10px] tracking-widest">Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteConfig} onOpenChange={(open) => !open && setDeleteConfig(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 uppercase font-black text-destructive"><AlertTriangle className="h-5 w-5" /> Remover Registro?</AlertDialogTitle>
            <AlertDialogDescription className="font-bold uppercase text-xs">Deseja realmente remover <span className="text-foreground">"{deleteConfig?.name}"</span>? As quantidades fixas serão perdidas.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-black uppercase text-[10px]">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive font-black uppercase text-[10px]">Sim, Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isClearConfirmOpen} onOpenChange={(open) => !open && setIsClearConfirmOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 uppercase font-black text-destructive">
              <RotateCcw className="h-5 w-5" /> Limpar Lista Visual?
            </AlertDialogTitle>
            <AlertDialogDescription className="font-bold uppercase text-xs leading-relaxed text-left">
              Esta ação desmarcará todos os checks da aba Lista. 
              <strong> O histórico oficial de meses e anos permanecerá intacto.</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-black uppercase text-[10px]">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearAllDeliveries} className="bg-destructive font-black uppercase text-[10px]">Sim, Limpar Lista</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!confirmQtyConfig} onOpenChange={(open) => !open && setConfirmQtyConfig(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black">Confirmar Alteração?</AlertDialogTitle>
            <AlertDialogDescription className="font-bold uppercase text-xs">Alterando quantidade fixa de "{confirmQtyConfig?.label}" para {confirmQtyConfig?.pubName}. De: {confirmQtyConfig?.oldValue} para: {confirmQtyConfig?.newValue}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-black uppercase text-[10px]">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (confirmQtyConfig) saveQtyChange(confirmQtyConfig.id, confirmQtyConfig.field, confirmQtyConfig.newValue); setConfirmQtyConfig(null); }} className="font-black uppercase text-[10px] bg-primary">Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal para Editar Publicador e Quantidades */}
      <Dialog open={!!editingPublisher} onOpenChange={(open) => !open && setEditingPublisher(null)}>
        <DialogContent 
          className="sm:max-w-[450px] p-0 overflow-hidden border-none shadow-2xl [&>button:last-child]:hidden"
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogHeader className="p-6 bg-primary/5 border-b border-primary/10 text-left">
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-primary/20 p-2 rounded-lg"><Pencil className="h-5 w-5 text-primary" /></div>
              <DialogTitle className="uppercase font-black text-lg">Editar Quantidades</DialogTitle>
            </div>
            <DialogDescription className="text-xs font-bold uppercase text-muted-foreground">
              Atualize o nome ou os pedidos fixos de periódicos do publicador.
            </DialogDescription>
          </DialogHeader>
          <div className="p-6 space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest ml-1">Nome do Publicador</Label>
              <Input 
                placeholder="Ex: João Silva" 
                value={editPubForm.name} 
                onChange={(e) => setEditPubForm(prev => ({ ...prev, name: e.target.value }))} 
                className="font-bold uppercase h-11" 
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest">Apostila (N)</Label>
                <Input 
                  type="number" 
                  min="0"
                  value={editPubForm.apostilaQty} 
                  onChange={(e) => setEditPubForm(prev => ({ ...prev, apostilaQty: e.target.value }))} 
                  className="font-black text-center h-11 text-base" 
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest">Apostila (G)</Label>
                <Input 
                  type="number" 
                  min="0"
                  value={editPubForm.apostilaGQty} 
                  onChange={(e) => setEditPubForm(prev => ({ ...prev, apostilaGQty: e.target.value }))} 
                  className="font-black text-center h-11 text-base" 
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest">Sentinela (N)</Label>
                <Input 
                  type="number" 
                  min="0"
                  value={editPubForm.sentinelaQty} 
                  onChange={(e) => setEditPubForm(prev => ({ ...prev, sentinelaQty: e.target.value }))} 
                  className="font-black text-center h-11 text-base" 
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest">Sentinela (G)</Label>
                <Input 
                  type="number" 
                  min="0"
                  value={editPubForm.sentinelaGQty} 
                  onChange={(e) => setEditPubForm(prev => ({ ...prev, sentinelaGQty: e.target.value }))} 
                  className="font-black text-center h-11 text-base" 
                />
              </div>
            </div>
          </div>
          <DialogFooter className="p-6 bg-neutral-50 border-t flex flex-col gap-3">
            <Button 
              onClick={handleSaveEditPublisher} 
              disabled={!editPubForm.name.trim()} 
              className="w-full h-12 bg-primary font-black uppercase tracking-widest"
            >
              <Save className="h-4 w-4 mr-2" /> Salvar Alterações
            </Button>
            <Button 
              variant="ghost" 
              onClick={() => setEditingPublisher(null)} 
              className="w-full font-bold uppercase text-[10px] tracking-widest"
            >
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hidden container for PDF Export */}
      <div 
        id="periodicals-delivery-pdf-content" 
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          transform: 'translateX(-200vw)',
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -9999,
          width: '1000px',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          fontFamily: 'Arial, Helvetica, sans-serif',
          padding: '36px 40px',
          boxSizing: 'border-box'
        }}
      >
        {/* PDF Header */}
        <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '16px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0, color: '#0f172a' }}>
                Lista de Entrega de Publicações & Periódicos
              </h1>
              <p style={{ fontSize: '13px', fontWeight: 800, textTransform: 'uppercase', color: '#475569', marginTop: '4px', marginBottom: 0 }}>
                {ownerProfile?.congregation ? `Congregação: ${ownerProfile.congregation.toUpperCase()}` : 'Controle de Distribuição de Periódicos'}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ display: 'inline-block', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: '#334155' }}>
                Emissão: {format(new Date(), "dd/MM/yyyy 'às' HH:mm")}
              </span>
            </div>
          </div>

          {/* Totals Summary */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', marginTop: '16px' }}>
            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', color: '#64748b' }}>Publicadores</div>
              <div style={{ fontSize: '16px', fontWeight: 900, color: '#0f172a', marginTop: '2px' }}>{publishers.length}</div>
            </div>
            <div style={{ backgroundColor: '#eff6ff', border: '1px solid #dbeafe', borderRadius: '8px', padding: '8px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', color: '#2563eb' }}>Apostila (N)</div>
              <div style={{ fontSize: '16px', fontWeight: 900, color: '#1d4ed8', marginTop: '2px' }}>{totals.apostila}</div>
            </div>
            <div style={{ backgroundColor: '#eef2ff', border: '1px solid #e0e7ff', borderRadius: '8px', padding: '8px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', color: '#4f46e5' }}>Apostila (G)</div>
              <div style={{ fontSize: '16px', fontWeight: 900, color: '#4338ca', marginTop: '2px' }}>{totals.apostilaG}</div>
            </div>
            <div style={{ backgroundColor: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: '8px', padding: '8px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', color: '#059669' }}>Sentinela (N)</div>
              <div style={{ fontSize: '16px', fontWeight: 900, color: '#047857', marginTop: '2px' }}>{totals.sentinela}</div>
            </div>
            <div style={{ backgroundColor: '#f0fdfa', border: '1px solid #ccfbf1', borderRadius: '8px', padding: '8px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', color: '#0d9488' }}>Sentinela (G)</div>
              <div style={{ fontSize: '16px', fontWeight: 900, color: '#0f766e', marginTop: '2px' }}>{totals.sentinelaG}</div>
            </div>
          </div>
        </div>

        {/* PDF Table */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
          <thead>
            <tr style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
              <th style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, textTransform: 'uppercase', width: '5%', border: '1px solid #0f172a' }}>Nº</th>
              <th style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 900, textTransform: 'uppercase', width: '28%', border: '1px solid #0f172a' }}>Nome do Publicador</th>
              <th style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 900, textTransform: 'uppercase', width: '37%', border: '1px solid #0f172a' }}>Publicações Fixas (O que recebe)</th>
              <th style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, textTransform: 'uppercase', width: '8%', border: '1px solid #0f172a' }}>Total</th>
              <th style={{ padding: '8px 10px', textAlign: 'center', fontWeight: 900, textTransform: 'uppercase', width: '22%', border: '1px solid #0f172a' }}>Já Recebeu?</th>
            </tr>
          </thead>
          <tbody>
            {publishers
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
              .map((pub, index) => {
                const items: string[] = [];
                if (pub.apostilaQty > 0) items.push(`Apostila (N): ${pub.apostilaQty}`);
                if (pub.apostilaGQty > 0) items.push(`Apostila (G): ${pub.apostilaGQty}`);
                if (pub.sentinelaQty > 0) items.push(`Sentinela (N): ${pub.sentinelaQty}`);
                if (pub.sentinelaGQty > 0) items.push(`Sentinela (G): ${pub.sentinelaGQty}`);

                const totalPubQty = (pub.apostilaQty || 0) + (pub.apostilaGQty || 0) + (pub.sentinelaQty || 0) + (pub.sentinelaGQty || 0);
                const isEven = index % 2 === 0;

                return (
                  <tr key={pub.id} style={{ backgroundColor: isEven ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 800, border: '1px solid #cbd5e1', color: '#64748b' }}>
                      {index + 1}
                    </td>
                    <td style={{ padding: '8px 10px', fontWeight: 900, textTransform: 'uppercase', border: '1px solid #cbd5e1', color: '#0f172a' }}>
                      {pub.name}
                    </td>
                    <td style={{ padding: '8px 10px', fontWeight: 700, border: '1px solid #cbd5e1', color: '#334155' }}>
                      {items.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {items.map((it, itIdx) => (
                            <span 
                              key={itIdx} 
                              style={{ 
                                display: 'inline-block',
                                backgroundColor: it.includes('Apostila') ? '#eff6ff' : '#ecfdf5',
                                border: `1px solid ${it.includes('Apostila') ? '#bfdbfe' : '#a7f3d0'}`,
                                color: it.includes('Apostila') ? '#1e40af' : '#065f46',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '10px',
                                fontWeight: 800
                              }}
                            >
                              {it}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '10px' }}>Sem pedidos fixos</span>
                      )}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, border: '1px solid #cbd5e1', color: '#0f172a' }}>
                      {totalPubQty > 0 ? `${totalPubQty} ex.` : '-'}
                    </td>
                    <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                        <div style={{ width: '16px', height: '16px', border: '1.5px solid #334155', borderRadius: '3px', display: 'inline-block' }}></div>
                        <span style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                          [ &nbsp; ] Entregue
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>

        {/* Footer */}
        <div style={{ marginTop: '20px', paddingTop: '12px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
          <span>Controle de Entrega de Publicações &bull; S-28 Digital</span>
          <span>Total Geral de Exemplares: {totals.apostila + totals.apostilaG + totals.sentinela + totals.sentinelaG} un.</span>
        </div>
      </div>
    </div>
  );
}
