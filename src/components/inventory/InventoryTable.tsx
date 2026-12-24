"use client"

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHeader, 
  TableRow,
  TableHead
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Search,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Info,
  Edit2,
  X,
  AlertTriangle,
  BellOff,
  PackageSearch,
  Truck,
  Filter,
  AlertOctagon,
  Bell,
  TrendingUp,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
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
  SelectValue 
} from "@/components/ui/select";
import { 
  InventoryItem, 
  DEFAULT_COLUMNS
} from "@/app/types/inventory";
import { OFFICIAL_PUBLICATIONS } from "@/app/lib/publications";
import { cn, formatNumber } from "@/lib/utils";
import { 
  useFirestore, 
  useUser, 
  useCollection,
  useDoc,
  useMemoFirebase,
  setDocumentNonBlocking
} from '@/firebase';
import { 
  fetchMonthItemsCached, 
  calculateSmartStockCached, 
  invalidateMonthCache 
} from '@/lib/monthly-records-cache';
import { collection, doc } from 'firebase/firestore';
import { format, subMonths, addMonths, startOfMonth, setMonth, addYears, subYears, isAfter } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { EditCustomItemDialog } from "./EditCustomItemDialog";
import { RequestItemDialog } from "./RequestItemDialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Image from "next/image";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

interface InventoryTableProps {
  targetUserId?: string;
}

export function InventoryTable({ targetUserId }: InventoryTableProps) {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const [selectedMonth, setSelectedMonth] = useState<Date>(() =>
    startOfMonth(subMonths(new Date(), 1))
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'low-stock' | 'pending' | 'received'>('all');
  const [localData, setLocalData] = useState<Record<string, Partial<InventoryItem>>>({});
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [requestingItem, setRequestingItem] = useState<InventoryItem | null>(null);
  const [isForcedRequest, setIsForcedRequest] = useState(false);
  const [pendingConfirmItem, setPendingConfirmItem] = useState<InventoryItem | null>(null);
  const [negativeWarningItem, setNegativeWarningItem] = useState<InventoryItem | null>(null);
  const [silencingItem, setSilencingItem] = useState<InventoryItem | null>(null);
  const [isMonthPopoverOpen, setIsMonthPopoverOpen] = useState(false);
  const [historicalMinStock, setHistoricalMinStock] = useState<Record<string, number>>({});
  const [rawAverages, setRawAverages] = useState<Record<string, number>>({});
  const [prevMonthItems, setPrevMonthItems] = useState<Record<string, any>>({});
  const [focusedField, setFocusedField] = useState<{id: string, col: string} | null>(null);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [itemsToConfirmZero, setItemsToConfirmZero] = useState<InventoryItem[] | null>(null);

  const displayMonth = selectedMonth;
  const monthKey = format(displayMonth, 'yyyy-MM');
  const nextMonthKey = format(addMonths(displayMonth, 1), 'yyyy-MM');
  const prevMonthKey = format(subMonths(displayMonth, 1), 'yyyy-MM');
  const monthName = format(displayMonth, 'MMMM yyyy', { locale: ptBR });
  
  const activeUid = targetUserId || user?.uid;

  useEffect(() => {
    setLocalData({});
  }, [monthKey]);

  const unlockBody = useCallback(() => {
    if (typeof document !== 'undefined') {
      document.body.style.pointerEvents = 'auto';
      document.body.style.overflow = 'auto';
    }
  }, []);

  useEffect(() => {
    if (!pendingConfirmItem && !requestingItem && !editingItem && !negativeWarningItem && !silencingItem && !itemsToConfirmZero) {
      unlockBody();
      const t = setTimeout(unlockBody, 400);
      return () => clearTimeout(t);
    }
  }, [pendingConfirmItem, requestingItem, editingItem, negativeWarningItem, silencingItem, itemsToConfirmZero, unlockBody]);

  const isDateRestricted = (date: Date) => {
    const limitDate = startOfMonth(new Date());
    return isAfter(startOfMonth(date), limitDate);
  };

  useEffect(() => {
    let cancelled = false;
    async function loadHeavyData() {
      if (!db || !activeUid) return;
      
      try {
        const [prevData, smartResult] = await Promise.all([
          fetchMonthItemsCached(db, activeUid, prevMonthKey),
          calculateSmartStockCached(db, activeUid, selectedMonth, 12),
        ]);
        if (cancelled) return;
        setPrevMonthItems(prevData || {});
        setHistoricalMinStock(smartResult.smartMins);
        setRawAverages(smartResult.averages);
      } catch (e) {
        console.error("Erro ao carregar dados do inventário:", e);
      }
    }
    loadHeavyData();
    return () => {
      cancelled = true;
    };
  }, [db, activeUid, selectedMonth, prevMonthKey]);

  const customItemsQuery = useMemoFirebase(() => {
    if (!db || !activeUid) return null;
    return collection(db, 'users', activeUid, 'inventory');
  }, [db, activeUid]);

  const { data: customDefinitions } = useCollection(customItemsQuery);

  const monthItemsQuery = useMemoFirebase(() => {
    if (!db || !activeUid || !monthKey) return null;
    return collection(db, 'users', activeUid, 'monthly_records', monthKey, 'items');
  }, [db, activeUid, monthKey]);

  const { data: remoteItems } = useCollection(monthItemsQuery);

  const monthRecordRef = useMemoFirebase(() => {
    if (!db || !activeUid || !monthKey) return null;
    return doc(db, 'users', activeUid, 'monthly_records', monthKey);
  }, [db, activeUid, monthKey]);

  const { data: monthRecord } = useDoc(monthRecordRef);
  const isMonthFinalized = !!monthRecord?.finalized;

  const customDefMap = useMemo(() => {
    const map = new Map<string, any>();
    if (customDefinitions) {
      for (const def of customDefinitions) {
        map.set(def.id, def);
      }
    }
    return map;
  }, [customDefinitions]);

  const remoteItemsMap = useMemo(() => {
    const map = new Map<string, any>();
    if (remoteItems) {
      for (const item of remoteItems) {
        map.set(item.id, item);
      }
    }
    return map;
  }, [remoteItems]);

  const items = useMemo(() => {
    const combined: InventoryItem[] = [];
    const officialIds = new Set(OFFICIAL_PUBLICATIONS.map((pub, idx) => String(pub.code || pub.abbr || `item_${idx}`)));
    
    OFFICIAL_PUBLICATIONS.forEach((pub, idx) => {
      const id = String(pub.code || pub.abbr || `item_${idx}`);
      const customDef = customDefMap.get(id);
      const remote = remoteItemsMap.get(id);
      const prevRemote = prevMonthItems[id];
      const local = localData[id] || {};
      
      const previousValue = local.previous !== undefined 
        ? local.previous 
        : (prevRemote?.current !== undefined && prevRemote?.current !== null 
            ? prevRemote.current 
            : (remote?.previous !== undefined && remote?.previous !== null ? remote.previous : 0));

      const currentVal = local.current !== undefined 
        ? local.current 
        : (remote?.current !== undefined && remote?.current !== null ? remote.current : null);

      const hasRemoteReceived = remote?.received !== undefined && remote?.received !== null;
      const receivedValue = local.received !== undefined 
        ? local.received 
        : (hasRemoteReceived ? remote.received : (currentVal !== null ? 0 : null));
      
      combined.push({
        ...pub,
        id,
        previous: previousValue,
        received: receivedValue,
        current: currentVal,
        minStock: historicalMinStock[id] || 0,
        hidden: customDef?.hidden || false,
        silent: customDef?.silent || false,
        pendingRequestsCount: customDef?.pendingRequestsCount || 0,
      } as InventoryItem);

      if (pub.isCategory && customDefinitions) {
        const categoryCustomItems = customDefinitions
          .filter(cd => cd.category === pub.category && !officialIds.has(cd.id))
          .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));

        categoryCustomItems.forEach(cd => {
          const remoteCustom = remoteItemsMap.get(cd.id);
          const prevMonthCustom = prevMonthItems[cd.id];
          const localCustom = localData[cd.id] || {};
          
          const prevCustomValue = localCustom.previous !== undefined 
            ? localCustom.previous 
            : (prevMonthCustom?.current !== undefined && prevMonthCustom?.current !== null 
                ? prevMonthCustom.current 
                : (remoteCustom?.previous !== undefined && remoteCustom?.previous !== null ? remoteCustom.previous : 0));

          const currentCustomVal = localCustom.current !== undefined 
            ? localCustom.current 
            : (remoteCustom?.current !== undefined && remoteCustom?.current !== null ? remoteCustom.current : null);

          const hasRemoteCustomReceived = remoteCustom?.received !== undefined && remoteCustom?.received !== null;
          const receivedCustomValue = localCustom.received !== undefined 
            ? localCustom.received 
            : (hasRemoteCustomReceived ? remoteCustom.received : (currentCustomVal !== null ? 0 : null));

          combined.push({
            ...cd,
            previous: prevCustomValue,
            received: receivedCustomValue,
            current: currentCustomVal,
            minStock: historicalMinStock[cd.id] || 0,
            hidden: cd.hidden || false,
            silent: cd.silent || false,
            pendingRequestsCount: cd.pendingRequestsCount || 0,
          } as InventoryItem);
        });
      }
    });
    return combined;
  }, [customDefMap, remoteItemsMap, customDefinitions, prevMonthItems, localData, historicalMinStock]);

  const hasFilledMonthData = useMemo(() => {
    return items.some(
      (i) =>
        !i.isCategory &&
        ((i.current !== null && i.current !== undefined) || (Number(i.received) || 0) > 0)
    );
  }, [items]);

  const isMonthClosedForReceipts = isMonthFinalized && hasFilledMonthData;

  const filteredItems = useMemo(() => {
    const matches = items.filter(item => !item.isCategory).filter(item => {
      const matchesSearch = (item.item || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.code || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.abbr && item.abbr.toLowerCase().includes(searchTerm.toLowerCase()));
      
      let matchesStatus = true;
      if (filterStatus === 'low-stock') {
        const minVal = historicalMinStock[item.id] || 0;
        const effectiveMin = minVal > 0 ? minVal : (item.item?.includes('*') || (Number(item.previous) || 0) > 0 ? 1 : 0);
        matchesStatus = !item.hidden && effectiveMin > 0 && (
          (item.current !== null && item.current <= effectiveMin) || 
          (item.current === null && item.previous !== null && item.previous <= effectiveMin)
        );
      } else if (filterStatus === 'pending') {
        matchesStatus = (item.pendingRequestsCount || 0) > 0;
      } else if (filterStatus === 'received') {
        matchesStatus = (Number(item.received) || 0) > 0;
      }

      return matchesSearch && matchesStatus;
    });

    if (filterStatus !== 'all' || searchTerm !== '') {
      return matches;
    }

    return items;
  }, [items, searchTerm, filterStatus, historicalMinStock]);

  const calculateOutgoing = (item: InventoryItem) => {
    if (item.current === null || item.current === undefined) return null;
    const total = (Number(item.previous) || 0) + (Number(item.received) || 0);
    const current = Number(item.current) || 0;
    return total - current;
  };

  const handleUpdateItem = (id: string, field: string, value: number | null) => {
    if (!activeUid || !db || !selectedMonth) return;
    
    setLocalData(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
    invalidateMonthCache(activeUid, monthKey, { id, [field]: value });
    
    const docRef = doc(db, 'users', activeUid, 'monthly_records', monthKey, 'items', id);
    setDocumentNonBlocking(docRef, { [field]: value, id, updatedAt: new Date().toISOString() }, { merge: true });
  };

  const handleFieldBlur = (id: string, field: string, value: number | null) => {
    setFocusedField(null);
    if (!activeUid || !db) return;

    const itemData = items.find(i => i.id === id);
    if (!itemData) return;

    const checkPrev = field === 'previous' ? (value ?? 0) : (Number(itemData.previous) || 0);
    const checkRec = field === 'received' ? (value ?? 0) : (Number(itemData.received) || 0);
    const checkCurr = field === 'current' ? (value ?? 0) : (Number(itemData.current) || 0);

    const calculatedOutgoing = (Number(checkPrev) + Number(checkRec)) - Number(checkCurr);
    if (calculatedOutgoing < 0 && field === 'current' && value !== null) {
      setNegativeWarningItem({ ...itemData, current: value });
    }

    if (field === 'received' && value !== null && value > 0 && (Number(itemData.pendingRequestsCount) || 0) > 0) {
      setPendingConfirmItem({ ...itemData });
    }

    const minVal = historicalMinStock[id] || 0;
    const isTeachingKit = (itemData.item || "").includes('*');
    const effectiveMin = minVal > 0 ? minVal : (isTeachingKit || (Number(itemData.previous) || 0) > 0 ? 1 : 0);
    
    const theoreticalTotal = checkPrev + checkRec;
    const isNowAboveMin = (field === 'current' && value !== null && value > effectiveMin) || (theoreticalTotal > effectiveMin);

    if (isNowAboveMin && (itemData.hidden || itemData.silent)) {
      const inventoryDocRef = doc(db, 'users', activeUid, 'inventory', id);
      setDocumentNonBlocking(inventoryDocRef, { hidden: false, silent: false }, { merge: true });
    }

    if (field === 'current' && value !== null && value <= effectiveMin && !itemData.silent && !itemData.hidden) {
      toast({
        variant: "destructive",
        title: "Atenção: Estoque Baixo!",
        description: `O item "${itemData.item}" atingiu o nível crítico (${value} un).`,
      });
    }
  };

  const handleToggleSilence = (item: InventoryItem) => {
    if (!activeUid || !db) return;
    const isCurrentlySilenced = item.silent || item.hidden;
    const inventoryDocRef = doc(db, 'users', activeUid, 'inventory', item.id);
    setDocumentNonBlocking(inventoryDocRef, { hidden: false, silent: !isCurrentlySilenced }, { merge: true });
  };

  const handleOpenRequestsAfterAlert = () => {
    if (pendingConfirmItem) {
      const itemToOpen = { ...pendingConfirmItem };
      setPendingConfirmItem(null); 
      setIsForcedRequest(true);
      setTimeout(() => {
        setRequestingItem(itemToOpen);
      }, 350);
    }
  };

  const markMonthAsFinalized = useCallback(() => {
    if (!monthRecordRef) return;
    setDocumentNonBlocking(monthRecordRef, {
      finalized: true,
      finalizedAt: new Date().toISOString(),
      monthKey,
    }, { merge: true });
  }, [monthRecordRef, monthKey]);

  const handleFinalize = () => {
    const suspiciousItems = items.filter(item => 
      !item.isCategory && 
      (Number(item.previous) || 0) > 0 && 
      item.current === null
    );

    if (suspiciousItems.length > 0) {
      setItemsToConfirmZero(suspiciousItems);
    } else {
      markMonthAsFinalized();
      toast({
        title: "Inventário Finalizado!",
        description: "Todos os itens foram verificados e preenchidos corretamente.",
      });
    }
  };

  return (
    <div className="space-y-6 relative max-w-full">
      <div className="bg-white p-4 rounded-t-xl shadow-md border-x border-t border-border space-y-4 max-w-full">
        <div className="flex flex-col md:flex-row gap-4 items-start justify-between overflow-hidden w-full">
          <div className="flex flex-nowrap items-center gap-1 sm:gap-2 bg-neutral-100 p-1 rounded-lg border w-full md:w-fit">
            <Button variant="ghost" size="icon" onClick={() => setSelectedMonth(prev => subMonths(prev, 1))} className="h-8 w-8">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Popover open={isMonthPopoverOpen} onOpenChange={setIsMonthPopoverOpen}>
              <PopoverTrigger asChild>
                <Button variant="ghost" className="px-1 sm:px-2 font-bold text-[11px] sm:text-xs uppercase tracking-wide sm:tracking-wider min-w-[104px] sm:min-w-[140px] justify-center gap-1 sm:gap-2 h-8">
                  <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                  {monthName}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-3" align="start">
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedMonth(prev => subYears(prev, 1))}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-[10px] font-black uppercase tracking-widest text-foreground">{format(displayMonth, 'yyyy')}</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7" disabled={isDateRestricted(addYears(displayMonth, 1))} onClick={() => setSelectedMonth(prev => addYears(prev, 1))}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 12 }).map((_, i) => {
                      const date = setMonth(displayMonth, i);
                      const isSelected = displayMonth.getMonth() === i;
                      const isRestricted = isDateRestricted(date);
                      return (
                        <Button key={i} variant={isSelected ? "default" : "ghost"} className={cn("h-9 text-[10px] font-bold uppercase", isSelected && "bg-primary text-primary-foreground")} onClick={() => { setSelectedMonth(date); setIsMonthPopoverOpen(false); }} disabled={isRestricted}>{format(date, 'MMM', { locale: ptBR })}</Button>
                      );
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            <Button variant="ghost" size="icon" onClick={() => setSelectedMonth(prev => addMonths(prev, 1))} className="h-8 w-8" disabled={isDateRestricted(addMonths(displayMonth, 1))}><ChevronRight className="h-4 w-4" /></Button>
            
            <div className="h-6 w-px bg-neutral-200 mx-1 hidden sm:block" />
            
            <Button 
              onClick={handleFinalize} 
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[9px] sm:text-[10px] tracking-wide sm:tracking-widest h-8 px-2 sm:px-4 shadow-sm transition-all active:scale-95 ml-auto md:ml-0 whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="hidden sm:inline-block h-3.5 w-3.5 mr-1.5" />
              Finalizar Contagem
            </Button>
          </div>
          
          <div className="flex flex-col sm:flex-row items-stretch gap-2 w-full md:flex-1 md:max-w-2xl overflow-hidden min-w-0">
            <div className="relative w-full sm:flex-1 overflow-hidden">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Pesquisar publicação..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 pr-10 h-10 w-full font-medium shadow-sm max-w-full text-xs" />
              {searchTerm && <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => setSearchTerm('')}><X className="h-4 w-4" /></Button>}
            </div>
            
            <Select value={filterStatus} onValueChange={(v: any) => setFilterStatus(v)}>
              <SelectTrigger className="w-full sm:w-[180px] shrink-0 h-10 font-bold text-[10px] uppercase tracking-widest bg-neutral-50 border-neutral-200">
                <div className="flex items-center gap-2 truncate">
                  <Filter className="h-3 w-3 text-primary shrink-0" />
                  <SelectValue placeholder="Filtrar por Status" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[10px] font-black uppercase tracking-widest">Todas as Publicações</SelectItem>
                <SelectItem value="low-stock" className="text-[10px] font-black uppercase tracking-widest text-destructive">Estoque Baixo</SelectItem>
                <SelectItem value="pending" className="text-[10px] font-black uppercase tracking-widest text-blue-800">Pedidos Pendentes</SelectItem>
                <SelectItem value="received" className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Itens Recebidos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-b-xl shadow-md border-x border-b border-border max-w-full">
        <div className="w-full">
          <Table className="w-full table-fixed caption-bottom text-sm border-separate border-spacing-0">
            <colgroup><col style={{width:'8%'}} /><col style={{width:'42%'}} /><col style={{width:'12.5%'}} /><col style={{width:'12.5%'}} /><col style={{width:'12.5%'}} /><col style={{width:'12.5%'}} /></colgroup>
            <TableHeader className="bg-white shadow-sm border-b sticky top-14 z-30">
              <TableRow className="bg-white hover:bg-white">
                {DEFAULT_COLUMNS.map((col) => (
                  <TableHead 
                    key={col.id} 
                    className={cn(
                      "font-black text-foreground py-3 px-0.5 sm:px-2 text-[8px] sm:text-[10px] uppercase tracking-tight sm:tracking-wider leading-tight break-words text-center border-r border-b-2 border-neutral-300 last:border-r-0 sticky top-14 z-30 shadow-[0_2px_4px_rgba(0,0,0,0.12)]", 
                      col.id === 'item' && "text-left",
                      col.id === 'code' && "bg-white text-foreground",
                      col.id === 'item' && "bg-white text-foreground",
                      col.id === 'previous' && "bg-neutral-600 text-white",
                      col.id === 'received' && "bg-blue-600 text-white",
                      col.id === 'current' && "bg-emerald-600 text-white",
                      col.id === 'outgoing' && "bg-neutral-100 text-black"
                    )}
                  >
                    {col.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.map((item, idx) => {
                const itemName = item.item || "";
                if (item.isCategory) {
                  const parts = itemName.split('(');
                  return (
                    <TableRow key={`cat-${idx}`} className="bg-neutral-100/80 hover:bg-neutral-100/80">
                      <TableCell colSpan={DEFAULT_COLUMNS.length} className="py-2.5 px-4 font-black text-[13px] uppercase text-neutral-600 tracking-widest text-left border-b-2 border-neutral-200 border-r-0">
                        {parts[0]} {parts[1] && <span className="text-[13px] font-bold text-muted-foreground/70 normal-case tracking-normal italic">({parts[1]}</span>}
                      </TableCell>
                    </TableRow>
                  );
                }

                const isLowStock = !item.hidden && !item.silent && (item.minStock || 0) > 0 && (
                  (item.current !== null && item.current <= (item.minStock || 0)) || 
                  (item.current === null && item.previous !== null && item.previous <= (item.minStock || 0))
                );
                
                const isSelected = selectedRowId === item.id;
                const isOtherItem = itemName.startsWith('Outros') || itemName.startsWith('Outras') || itemName.toLowerCase().includes('outras revistas');
                const imagePlaceholder = item.imageKey ? PlaceHolderImages.find(img => img.id === item.imageKey) : null;
                const hasPending = (item.pendingRequestsCount || 0) > 0;
                const rawAvg = rawAverages[item.id] || 0;

                return (
                  <TableRow 
                    key={item.id} 
                    onClick={() => setSelectedRowId(isSelected ? null : item.id)}
                    className={cn(
                      "hover:bg-accent/5 transition-all group cursor-pointer", 
                      isLowStock && "bg-destructive/5",
                      isSelected && "bg-primary/20 hover:bg-primary/25 border-l-4 border-l-primary"
                    )}
                  >
                    {DEFAULT_COLUMNS.map((col) => (
                      <TableCell 
                        key={`${item.id}-${col.id}`} 
                        className={cn(
                          "p-0.5 px-1 border-r border-b border-border last:border-r-0 min-h-11 py-1",
                          col.id === 'previous' && "bg-neutral-400/40",
                          col.id === 'received' && "bg-primary/40",
                          col.id === 'current' && "bg-accent/50"
                        )}
                      >
                        {col.id === 'outgoing' ? (
                          <div className={cn(
                            "py-1.5 px-0 font-black rounded text-[12.5px] sm:text-sm tracking-tight text-center text-black truncate",
                            typeof calculateOutgoing(item) === 'number' && (calculateOutgoing(item) as number) < 0 ? "text-destructive bg-destructive/10" : "bg-neutral-50/50"
                          )}>
                            {formatNumber(calculateOutgoing(item))}
                          </div>
                        ) : col.id === 'code' ? (
                          <div className="text-center text-[10px] font-black py-2 text-neutral-400">
                            <Popover>
                              <PopoverTrigger asChild>
                                <div className="cursor-help hover:text-primary transition-colors">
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
                                    <span className="text-sm font-bold text-muted-foreground uppercase">Média Mensal:</span>
                                    <span className="text-lg font-black text-primary">{rawAvg.toFixed(1)} un.</span>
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
                          </div>
                        ) : col.id === 'item' ? (
                          <div className="flex justify-between items-center gap-1 min-w-0 w-full px-1">
                            <div className="flex items-center gap-1.5 overflow-hidden flex-1 min-w-0 text-left">
                              {isLowStock && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); setSilencingItem(item); }}
                                  className="shrink-0 p-0.5"
                                >
                                  <AlertTriangle className="h-4 w-4 text-destructive animate-bounce-slow cursor-help" />
                                </button>
                              )}
                              {imagePlaceholder ? (
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <span className={cn("text-[13px] sm:text-sm font-medium cursor-pointer transition-colors whitespace-normal break-words leading-snug min-w-0 text-left", isLowStock ? "text-destructive font-bold" : "text-foreground hover:text-primary")}>{itemName}</span>
                                  </PopoverTrigger>
                                  <PopoverContent side="top" className="p-0 border-none shadow-2xl overflow-hidden rounded-xl w-[180px] bg-white">
                                    <div className="relative aspect-[2/3] bg-white p-2">
                                      <Image src={imagePlaceholder.imageUrl} alt={imagePlaceholder.description} fill sizes="180px" className="object-contain" unoptimized />
                                    </div>
                                  </PopoverContent>
                                </Popover>
                              ) : (
                                <span className={cn("text-[13px] sm:text-sm font-medium whitespace-normal break-words leading-snug min-w-0 text-left", isLowStock && "text-destructive font-bold")}>{itemName}</span>
                              )}
                              <div className="flex items-center gap-0.5 shrink-0">
                                {!isOtherItem && (
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className={cn(
                                      "h-6 w-6 transition-all", 
                                      hasPending ? "text-primary-foreground bg-primary shadow-sm" : "text-muted-foreground/50"
                                    )} 
                                    onClick={(e) => { e.stopPropagation(); setRequestingItem(item); }}
                                  >
                                    {hasPending ? <Truck className="h-3.5 w-3.5 animate-bounce" /> : <PackageSearch className="h-3.5 w-3.5" />}
                                  </Button>
                                )}
                              </div>
                            </div>
                            {item.abbr && <span className="hidden min-[480px]:inline-block text-[11px] font-black bg-neutral-200 text-neutral-700 px-2 py-0.5 rounded-md shrink-0 border border-neutral-300/50">{item.abbr}</span>}
                          </div>
                        ) : (
                          <Input 
                            type="text"
                            inputMode="numeric"
                            value={focusedField?.id === item.id && focusedField?.col === col.id ? (item[col.id] === null || item[col.id] === undefined ? '' : String(item[col.id])) : formatNumber(item[col.id])} 
                            onChange={(e) => {
                              if (col.id === 'previous') return;
                              const val = e.target.value.replace(/\D/g, '');
                              handleUpdateItem(item.id, col.id, val === '' ? null : Number(val));
                            }}
                            onFocus={(e) => {
                              if (col.id === 'previous') return;
                              e.target.select();
                              setFocusedField({ id: item.id, col: col.id });
                            }} 
                            onBlur={() => handleFieldBlur(item.id, col.id, item[col.id] === null ? null : Number(item[col.id]))}
                            className={cn("w-full min-w-0 border-transparent hover:border-input focus:bg-white focus:ring-1 focus:ring-primary h-8 text-[12.5px] sm:text-sm tracking-tight text-center font-black transition-all px-0 text-black", isLowStock && col.id === 'current' && "text-destructive scale-110")} 
                            placeholder="0" 
                            disabled={col.id === 'previous'} 
                          />
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Alerta de Verificação Final */}
      <AlertDialog open={!!itemsToConfirmZero && itemsToConfirmZero.length > 0} onOpenChange={(open) => { if (!open) setItemsToConfirmZero(null); unlockBody(); }}>
        <AlertDialogContent className="bg-white border-none shadow-2xl sm:max-w-[480px]">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-amber-100 p-2.5 rounded-xl">
                <AlertCircle className="h-6 w-6 text-amber-600" />
              </div>
              <AlertDialogTitle className="uppercase font-black text-lg tracking-tight">Verificar Estoque Zerado</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-left space-y-4" asChild>
              <div className="text-sm text-muted-foreground text-left space-y-4">
                <p className="text-sm font-bold text-foreground leading-relaxed uppercase">
                  As seguintes publicações possuíam estoque no mês anterior e estão pendentes de confirmação do <strong className="text-destructive">Estoque Atual</strong>:
                </p>
                <div className="max-h-[250px] overflow-y-auto border rounded-xl bg-neutral-50 p-2 space-y-2 scrollbar-thin">
                  {itemsToConfirmZero?.map(item => (
                    <div key={item.id} className="bg-white p-3 rounded-lg border border-neutral-200 flex justify-between items-center shadow-sm gap-2">
                      <div className="flex flex-col text-left">
                        <span className="text-xs font-black uppercase text-foreground leading-tight">{item.item}</span>
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-tighter mt-0.5">
                          Anterior: {formatNumber(item.previous)} un.
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="text-destructive border-destructive/20 hover:bg-destructive hover:text-white font-black uppercase text-[9px] bg-destructive/5 shrink-0 h-7 px-2.5 transition-all"
                        onClick={() => {
                          handleUpdateItem(item.id, 'current', 0);
                          const currentList = itemsToConfirmZero || [];
                          const nextList = currentList.filter(i => i.id !== item.id);
                          if (nextList.length === 0) {
                            markMonthAsFinalized();
                            setItemsToConfirmZero(null);
                            unlockBody();
                            toast({
                              title: "Contagem Confirmada!",
                              description: "Todas as publicações foram marcadas como 0 e o inventário foi finalizado.",
                            });
                          } else {
                            setItemsToConfirmZero(nextList);
                          }
                        }}
                      >
                        Confirmar 0
                      </Button>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase leading-tight italic bg-amber-50 p-3 rounded-lg border border-amber-100">
                  Isso está correto? Ao confirmar, o sistema definirá explicitamente o estoque como 0 para estes itens.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-col sm:flex-row gap-2 mt-4">
            <AlertDialogCancel className="font-black uppercase text-[10px] tracking-widest h-11 flex-1" onClick={() => setItemsToConfirmZero(null)}>
              Vou Revisar
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => {
                if (itemsToConfirmZero) {
                  itemsToConfirmZero.forEach(item => {
                    handleUpdateItem(item.id, 'current', 0);
                  });
                }
                markMonthAsFinalized();
                setItemsToConfirmZero(null);
                unlockBody();
                toast({
                  title: "Contagem Confirmada!",
                  description: "As publicações foram marcadas com 0 e o inventário finalizado com sucesso.",
                });
              }}
              className="bg-primary hover:bg-primary/90 font-black uppercase text-[10px] tracking-widest h-11 shadow-lg flex-1"
            >
              Confirmar Contagem
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!silencingItem} onOpenChange={(open) => { if (!open) setSilencingItem(null); unlockBody(); }}>
        <AlertDialogContent className="bg-white border-none shadow-2xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-primary/20 p-2 rounded-lg">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <AlertDialogTitle className="uppercase font-black text-lg tracking-tight">Análise de Estoque</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-left space-y-4" asChild>
              <div className="text-sm text-muted-foreground text-left space-y-4">
                <div className="p-4 bg-primary/5 rounded-xl border border-primary/10">
                  <p className="text-xs font-bold text-foreground leading-relaxed uppercase">
                    A publicação <strong className="text-primary">"{silencingItem?.item}"</strong> está abaixo do estoque médio recomendado para 3 meses.
                  </p>
                  <div className="mt-3 flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    <span>Sugerido (3 meses):</span>
                    <span className="text-primary text-sm">{(Number(rawAverages[silencingItem?.id || '']) * 3).toFixed(0)} un.</span>
                  </div>
                </div>
                
                {!silencingItem?.item?.includes('*') && (
                  <div className="text-[10px] font-bold text-muted-foreground uppercase leading-tight italic mt-4">
                    Como este item não faz parte do kit de ensino básico, você pode remover este aviso visual.
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            {!silencingItem?.item?.includes('*') && (
              <Button 
                variant="outline" 
                onClick={() => { silencingItem && handleToggleSilence(silencingItem); setSilencingItem(null); }}
                className="font-black uppercase text-[10px] tracking-widest h-10 border-primary/20 text-primary hover:bg-primary/5"
              >
                <BellOff className="h-3.5 w-3.5 mr-2" /> Silenciar Aviso
              </Button>
            )}
            <AlertDialogAction onClick={() => { setSilencingItem(null); unlockBody(); }} className="bg-primary hover:bg-primary/90 font-black uppercase text-[10px] tracking-widest h-10 shadow-lg flex-1">
              Entendido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!pendingConfirmItem} onOpenChange={(open) => { if (!open) setPendingConfirmItem(null); unlockBody(); }}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black text-left">Pedido pendente encontrado</AlertDialogTitle>
            <AlertDialogDescription className="text-left">Deseja abrir o controle de pedidos para marcá-los como recebidos agora?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={handleOpenRequestsAfterAlert} className="bg-primary hover:bg-primary/90 font-black uppercase text-xs w-full">Sim, Abrir Pedidos</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!negativeWarningItem} onOpenChange={(open) => { if (!open) setNegativeWarningItem(null); unlockBody(); }}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black text-left flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" /> Atenção: Saída Negativa</AlertDialogTitle>
            <AlertDialogDescription className="text-left">Tem certeza que os valores estão corretos?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-bold uppercase text-xs" onClick={() => negativeWarningItem && handleUpdateItem(negativeWarningItem.id, 'current', null)}>Vou revisar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setNegativeWarningItem(null); unlockBody(); }} className="bg-primary hover:bg-primary/90 font-black uppercase text-xs">Sim, está correto</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {editingItem && activeUid === user?.uid && <EditCustomItemDialog item={editingItem} onClose={() => { setEditingItem(null); unlockBody(); }} />}
      {requestingItem && (
        <RequestItemDialog 
          item={requestingItem} 
          onClose={() => { 
            setRequestingItem(null); 
            setIsForcedRequest(false);
            unlockBody(); 
          }} 
          targetUserId={targetUserId}
          isForced={isForcedRequest}
          monthKey={monthKey}
          nextMonthKey={nextMonthKey}
          isMonthFinalized={isMonthClosedForReceipts}
        />
      )}
    </div>
  );
}
