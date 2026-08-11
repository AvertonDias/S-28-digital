"use client"

import React, { useEffect, useState, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { useFirestore, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { format, subMonths, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Loader2, TrendingUp, Package, MoveUpRight, AlertOctagon, Activity, AlertCircle, CalendarDays } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Image from "next/image";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { OFFICIAL_PUBLICATIONS } from "@/app/lib/publications";
import { useIsMobile } from '@/hooks/use-mobile';
import { formatNumber } from '@/lib/utils';

interface StatsDashboardProps {
  targetUserId?: string;
}

export function StatsDashboard({ targetUserId }: StatsDashboardProps) {
  const { user: currentUser } = useUser();
  const db = useFirestore();
  const isMobile = useIsMobile();
  const [loading, setLoading] = useState(true);
  const [uncategorizedItems, setUncategorizedItems] = useState<string[]>([]);
  const [stats, setStats] = useState<{
    monthlyOutgoing: any[];
    categoryDistribution: any[];
    topItems: any[];
    targetMonthLabel: string;
    totals: {
      stock: number;
      received: number;
      outgoing: number;
      criticalItems: number;
    }
  }>({
    monthlyOutgoing: [],
    categoryDistribution: [],
    topItems: [],
    targetMonthLabel: '',
    totals: { stock: 0, received: 0, outgoing: 0, criticalItems: 0 }
  });

  const activeUserId = targetUserId || currentUser?.uid;

  const customItemsQuery = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return collection(db, 'users', activeUserId, 'inventory');
  }, [db, activeUserId]);

  const { data: customDefinitions } = useCollection(customItemsQuery);

  const lastHistoryMonths = useMemo(() => {
    const months = [];
    const baseDate = startOfMonth(new Date());
    // Buscamos 14 meses para garantir histórico adequado
    for (let i = 13; i >= 0; i--) {
      const date = subMonths(baseDate, i);
      months.push({
        key: format(date, 'yyyy-MM'),
        label: format(date, 'MMM/yy', { locale: ptBR })
      });
    }
    return months;
  }, []);

  useEffect(() => {
    async function fetchStats() {
      if (!activeUserId || !db) return;
      setLoading(true);
      
      try {
        const allMonthsRecords: Record<string, Record<string, any>> = {};
        
        // Otimização: Carrega dados via getDocs para economizar leituras
        for (const month of lastHistoryMonths) {
          const colRef = collection(db, 'users', activeUserId, 'monthly_records', month.key, 'items');
          const snapshot = await getDocs(colRef);
          const monthItems: Record<string, any> = {};
          snapshot.forEach(docSnap => {
            monthItems[docSnap.id] = docSnap.data();
          });
          allMonthsRecords[month.key] = monthItems;
        }

        const resolveItemMeta = (itemId: string, data: any) => {
          let name = data?.item;
          let category = data?.category;
          let imageKey = data?.imageKey;
          let hidden = false;

          const customDef = customDefinitions?.find(d => d.id === itemId);
          if (customDef) {
            name = name || customDef.item;
            category = category || customDef.category;
            imageKey = imageKey || customDef.imageKey;
            hidden = customDef.hidden || false;
          }

          const official = OFFICIAL_PUBLICATIONS.find(p => 
            (p.code && p.code === itemId) || 
            (p.abbr && p.abbr === itemId) || 
            (p.item === name)
          );
          if (official) {
            name = name || official.item;
            category = category || official.category;
            imageKey = imageKey || official.imageKey;
          }

          return { 
            name: name || itemId, 
            category: category || 'Sem Categoria', 
            imageKey,
            hidden
          };
        };

        let targetMonthKey = lastHistoryMonths[lastHistoryMonths.length - 1].key;
        for (let i = lastHistoryMonths.length - 1; i >= 0; i--) {
          const mKey = lastHistoryMonths[i].key;
          const records = allMonthsRecords[mKey] || {};
          const hasAnyData = Object.values(records).some(d => 
            d.current !== undefined && d.current !== null
          );
          if (hasAnyData) {
            targetMonthKey = mKey;
            break;
          }
        }

        const targetIdx = lastHistoryMonths.findIndex(m => m.key === targetMonthKey);
        const historyWindow = lastHistoryMonths.slice(Math.max(0, targetIdx - 6), targetIdx);
        const itemHistoryAverages: Record<string, number> = {};

        const allPossibleIds = new Set([
          ...OFFICIAL_PUBLICATIONS.filter(p => !p.isCategory).map((p, idx) => p.code || p.abbr || `item_${idx}`),
          ...(customDefinitions?.map(d => d.id) || [])
        ]);

        allPossibleIds.forEach(itemId => {
          let totalOut = 0;
          let count = 0;
          
          historyWindow.forEach((month) => {
            const currentRecords = allMonthsRecords[month.key] || {};
            const mIdxInHistory = lastHistoryMonths.findIndex(m => m.key === month.key);
            const prevRecords = mIdxInHistory > 0 ? allMonthsRecords[lastHistoryMonths[mIdxInHistory-1].key] || {} : {};
            
            const data = currentRecords[itemId];
            if (data && data.current !== undefined && data.current !== null) {
              const rec = Number(data.received) || 0;
              const curr = Number(data.current) || 0;
              const prev = (data.previous !== undefined && data.previous !== null)
                ? Number(data.previous)
                : (Number(prevRecords[itemId]?.current) || 0);
              
              totalOut += Math.max(0, (prev + rec) - curr);
              count++;
            }
          });

          if (count > 0) {
            itemHistoryAverages[itemId] = totalOut / count;
          }
        });

        const targetRecords = allMonthsRecords[targetMonthKey] || {};
        const prevOfTargetRecords = targetIdx > 0 ? allMonthsRecords[lastHistoryMonths[targetIdx-1].key] || {} : {};
        
        let totalStock = 0;
        let totalReceived = 0;
        let totalOutgoingLastMonth = 0;
        let criticalCount = 0;
        const categoryMap: Record<string, number> = {};
        const lostItems = new Set<string>();

        allPossibleIds.forEach(itemId => {
          const data = targetRecords[itemId] || {};
          const prevData = prevOfTargetRecords[itemId] || {};
          
          const rec = Number(data.received) || 0;
          const curr = (data.current !== undefined && data.current !== null) ? Number(data.current) : null;
          const prev = (data.previous !== undefined && data.previous !== null)
            ? Number(data.previous)
            : (Number(prevData.current) || 0);
          
          const meta = resolveItemMeta(itemId, data);
          const catLabel = meta.category.split('(')[0].trim();

          if (curr !== null) {
            totalStock += curr;
            totalReceived += rec;
            totalOutgoingLastMonth += Math.max(0, (prev + rec) - curr);
            categoryMap[catLabel] = (categoryMap[catLabel] || 0) + curr;
          }

          const avg = itemHistoryAverages[itemId] || 0;
          const minFromAvg = Math.max(1, Math.ceil(avg * 1.2));
          const isTeachingKit = meta.name.includes('*');
          const effectiveMin = avg > 0 ? minFromAvg : (isTeachingKit || prev > 0 ? 1 : 0);

          const isLowStock = !meta.hidden && effectiveMin > 0 && (
            (curr !== null && curr <= effectiveMin) ||
            (curr === null && prev <= effectiveMin)
          );

          if (isLowStock) {
            criticalCount++;
          }

          if (catLabel === 'Sem Categoria' && (curr !== null || prev > 0)) {
            lostItems.add(meta.name);
          }
        });

        const trendMonths = lastHistoryMonths.slice(-6);
        const processedMonthlyData = trendMonths.map(month => {
          let monthOutgoingTotal = 0;
          const currentMonthRecords = allMonthsRecords[month.key] || {};
          const mIdx = lastHistoryMonths.findIndex(m => m.key === month.key);
          const prevMonthRecords = mIdx > 0 ? allMonthsRecords[lastHistoryMonths[mIdx-1].key] || {} : {};

          allPossibleIds.forEach(itemId => {
            const data = currentMonthRecords[itemId] || {};
            const pData = prevMonthRecords[itemId] || {};
            if (data.current !== undefined && data.current !== null) {
              const rec = Number(data.received) || 0;
              const curr = Number(data.current) || 0;
              const prev = (data.previous !== undefined && data.previous !== null)
                ? Number(data.previous)
                : (Number(pData.current) || 0);
              monthOutgoingTotal += Math.max(0, (prev + rec) - curr);
            }
          });
          return { name: month.label, saida: monthOutgoingTotal };
        });

        const topUsage: Record<string, { name: string; outgoing: number; category: string; imageKey?: string }> = {};
        trendMonths.forEach(month => {
          const currentMonthRecords = allMonthsRecords[month.key] || {};
          const mIdx = lastHistoryMonths.findIndex(m => m.key === month.key);
          const prevMonthRecords = mIdx > 0 ? allMonthsRecords[lastHistoryMonths[mIdx-1].key] || {} : {};

          Object.keys(currentMonthRecords).forEach(itemId => {
            const data = currentMonthRecords[itemId];
            if (data.current !== undefined && data.current !== null) {
              const rec = Number(data.received) || 0;
              const curr = Number(data.current) || 0;
              const prev = (data.previous !== undefined && data.previous !== null)
                ? Number(data.previous)
                : (Number(prevMonthRecords[itemId]?.current) || 0);
              const outgoing = Math.max(0, (prev + rec) - curr);
              
              if (outgoing > 0) {
                const meta = resolveItemMeta(itemId, data);
                if (!topUsage[meta.name]) {
                  topUsage[meta.name] = { 
                    name: meta.name, 
                    outgoing: 0, 
                    category: meta.category.split('(')[0].trim(),
                    imageKey: meta.imageKey
                  };
                }
                topUsage[meta.name].outgoing += outgoing;
              }
            }
          });
        });

        const targetMonthObj = lastHistoryMonths.find(m => m.key === targetMonthKey);
        
        setUncategorizedItems(Array.from(lostItems));
        setStats({
          monthlyOutgoing: processedMonthlyData,
          categoryDistribution: Object.entries(categoryMap)
            .map(([name, value]) => ({ name, value }))
            .filter(item => item.value > 0)
            .sort((a, b) => b.value - a.value),
          topItems: Object.values(topUsage)
            .sort((a, b) => b.outgoing - a.outgoing)
            .slice(0, 10),
          targetMonthLabel: targetMonthObj ? targetMonthObj.label : "---",
          totals: {
            stock: totalStock,
            received: totalReceived,
            outgoing: totalOutgoingLastMonth,
            criticalItems: criticalCount
          }
        });
      } catch (e) {
        console.error("Erro ao processar estatísticas:", e);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, [activeUserId, db, lastHistoryMonths, customDefinitions]);

  const COLORS = ['#A0CFEC', '#90EE90', '#1F5F5B', '#E5A93F', '#E56D3F', '#6B7280', '#D946EF', '#F43F5E', '#10B981', '#F59E0B'];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-base font-black uppercase tracking-widest text-muted-foreground">Processando dados...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 md:space-y-12">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-6">
        <div className="bg-white p-3 md:p-6 rounded-lg md:rounded-xl border border-neutral-100 shadow-sm flex items-center gap-3 md:gap-5">
          <div className="bg-primary/10 p-2 md:p-4 rounded-lg">
            <Package className="h-5 w-5 md:h-7 md:w-7 text-primary" />
          </div>
          <div className="text-left">
            <p className="text-[8px] md:text-xs font-black text-muted-foreground uppercase tracking-wider">Estoque</p>
            <p className="text-base md:text-2xl font-black">{formatNumber(stats.totals.stock)}</p>
          </div>
        </div>
        
        <div className="bg-white p-3 md:p-6 rounded-lg md:rounded-xl border border-neutral-100 shadow-sm flex items-center gap-3 md:gap-5">
          <div className="bg-accent/10 p-2 md:p-4 rounded-lg">
            <MoveUpRight className="h-5 w-5 md:h-7 md:w-7 text-accent-foreground" />
          </div>
          <div className="text-left">
            <p className="text-[8px] md:text-xs font-black text-muted-foreground uppercase tracking-wider">Saída</p>
            <p className="text-base md:text-2xl font-black">{formatNumber(stats.totals.outgoing)}</p>
          </div>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-lg md:rounded-xl border border-neutral-100 shadow-sm flex items-center gap-3 md:gap-5">
          <div className="bg-destructive/10 p-2 md:p-4 rounded-lg">
            <AlertOctagon className="h-5 w-5 md:h-7 md:w-7 text-destructive" />
          </div>
          <div className="text-left">
            <p className="text-[8px] md:text-xs font-black text-muted-foreground uppercase tracking-wider">Estoque Baixo</p>
            <p className="text-base md:text-2xl font-black text-destructive">{formatNumber(stats.totals.criticalItems)}</p>
          </div>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-lg md:rounded-xl border border-neutral-100 shadow-sm flex items-center gap-3 md:gap-5">
          <div className="bg-neutral-100 p-2 md:p-4 rounded-lg">
            <CalendarDays className="h-5 w-5 md:h-7 md:w-7 text-neutral-600" />
          </div>
          <div className="text-left">
            <p className="text-[8px] md:text-xs font-black text-muted-foreground uppercase tracking-wider">Mês Base</p>
            <p className="text-sm md:text-lg lg:text-xl font-black truncate uppercase">{stats.targetMonthLabel}</p>
          </div>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-lg md:rounded-xl border border-neutral-100 shadow-sm flex items-center gap-3 md:gap-5 col-span-2 sm:col-span-1">
          <div className="bg-primary/5 p-2 md:p-4 rounded-lg">
            <TrendingUp className="h-5 w-5 md:h-7 md:w-7 text-primary" />
          </div>
          <div className="text-left">
            <p className="text-[8px] md:text-xs font-black text-muted-foreground uppercase tracking-wider">Recebidos</p>
            <p className="text-base md:text-2xl font-black">{formatNumber(stats.totals.received)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-10">
        <div className="space-y-4 md:space-y-5">
          <h3 className="text-sm md:text-base font-black uppercase text-neutral-500 tracking-widest pl-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 md:h-5 md:w-5" /> Tendência de Saída
          </h3>
          <div className="h-[320px] md:h-[420px] w-full bg-white p-3 md:p-6 rounded-xl border border-neutral-100 shadow-sm">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthlyOutgoing}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 'bold' }} 
                  interval={0}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 11, fontWeight: 'bold' }} 
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(160, 207, 236, 0.1)' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '12px', fontWeight: 'bold' }}
                  formatter={(value: any) => [formatNumber(value), "Saída"]}
                />
                <Bar dataKey="saida" fill="#A0CFEC" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-4 md:space-y-5">
          <h3 className="text-sm md:text-base font-black uppercase text-neutral-500 tracking-widest pl-2 flex items-center gap-2">
            <Package className="h-4 w-4 md:h-5 md:w-5" /> Estoque por Categoria
          </h3>
          <div className="h-auto w-full bg-white p-3 md:p-6 rounded-xl border border-neutral-100 shadow-sm space-y-6">
            <div className="h-[280px] md:h-[320px]">
              {stats.categoryDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart 
                    data={stats.categoryDistribution} 
                    layout="vertical"
                    margin={{ left: 10, right: 30, top: 10, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f0f0f0" />
                    <XAxis type="number" hide />
                    <YAxis 
                      dataKey="name" 
                      type="category" 
                      axisLine={false} 
                      tickLine={false} 
                      width={isMobile ? 80 : 120}
                      tick={{ fontSize: 9, fontWeight: 'bold' }}
                      tickFormatter={(value) => String(value).toUpperCase()}
                    />
                    <Tooltip 
                      cursor={{ fill: 'rgba(160, 207, 236, 0.05)' }}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '12px', fontWeight: 'bold' }}
                      formatter={(value: any) => [formatNumber(value), "Estoque"]}
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {stats.categoryDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground text-[10px] font-bold uppercase tracking-widest text-center">
                  Sem dados disponíveis para categorias
                </div>
              )}
            </div>

            {uncategorizedItems.length > 0 && (
              <div className="bg-amber-50/50 border border-amber-100 rounded-lg p-4 space-y-2 animate-in fade-in slide-in-from-bottom-2">
                <div className="flex items-center gap-2 text-amber-700 text-left">
                  <AlertCircle className="h-4 w-4" />
                  <span className="text-[10px] font-black uppercase tracking-wider">Itens sem categoria detectados:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {uncategorizedItems.map((item, idx) => (
                    <span key={idx} className="bg-white border border-amber-200 px-2 py-0.5 rounded text-[9px] font-bold text-amber-800 uppercase shadow-sm">
                      {item}
                    </span>
                  ))}
                </div>
                <p className="text-[8px] text-amber-600 font-bold uppercase tracking-tight leading-tight pt-1 text-left">
                  Dica: Para corrigir, verifique se o nome do item personalizado no seu inventário está idêntico ao que foi registrado nos meses anteriores.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white p-4 md:p-10 rounded-xl border border-neutral-100 shadow-sm">
        <h3 className="text-sm md:text-base font-black uppercase text-neutral-500 tracking-widest mb-6 md:mb-10 flex items-center gap-2">
          <Activity className="h-4 w-4 md:h-5 md:w-5" /> Top 10 Mais Distribuídos (Últimos 6 meses)
        </h3>
        <div className="space-y-6 md:space-y-8">
          {stats.topItems.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground text-[10px] font-bold uppercase tracking-widest">
              Nenhuma saída registrada nos últimos meses
            </div>
          ) : stats.topItems.map((item, idx) => {
            const maxVal = stats.topItems[0]?.outgoing || 1;
            const percentage = (item.outgoing / maxVal) * 100;
            const imagePlaceholder = item.imageKey ? PlaceHolderImages.find(img => img.id === item.imageKey) : null;
            const itemCat = item.category || "";
            
            return (
              <div key={idx} className="space-y-2 md:space-y-3">
                <div className="flex justify-between items-end text-[10px] md:sm font-black uppercase">
                  <div className="flex items-center gap-2 md:gap-4 overflow-hidden flex-1">
                    <span className="text-neutral-400 shrink-0 w-4 md:w-6 text-left">#{idx + 1}</span>
                    <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-4 overflow-hidden flex-1 pr-4">
                      <div className="flex-1 min-w-0 overflow-hidden">
                        {imagePlaceholder ? (
                          <Popover>
                            <PopoverTrigger asChild>
                              <span className="truncate block cursor-pointer hover:text-primary transition-colors text-xs md:text-base leading-tight text-left">
                                {item.name}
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
                          <span className="truncate block text-xs md:text-base leading-tight text-left">{item.name}</span>
                        )}
                      </div>
                      <span className="text-[8px] md:text-[11px] bg-neutral-100 px-1.5 py-0.5 md:px-2.5 md:py-1 rounded text-neutral-500 font-bold w-fit shrink-0">
                        {itemCat.split('(')[0].trim()}
                      </span>
                    </div>
                  </div>
                  <span className="text-neutral-900 shrink-0 text-xs md:text-base ml-2 font-black">
                    {formatNumber(item.outgoing)} un.
                  </span>
                </div>
                <div className="h-2 md:h-3.5 w-full bg-neutral-50 rounded-full overflow-hidden border border-neutral-100/50">
                  <div 
                    className="h-full bg-primary transition-all duration-1000" 
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
