"use client"

import React, { useMemo, useEffect, useState } from 'react';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { useFirestore, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import { fetchMultipleMonthsCached } from '@/lib/monthly-records-cache';
import { format, subMonths, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { OFFICIAL_PUBLICATIONS } from "@/app/lib/publications";
import { InventoryItem } from "@/app/types/inventory";
import { cn, formatNumber } from "@/lib/utils";

interface HistoryTableProps {
  targetUserId?: string;
  topOffset?: number;
}

export function HistoryTable({ targetUserId, topOffset = 56 }: HistoryTableProps) {
  const { user: currentUser } = useUser();
  const db = useFirestore();
  const [historyData, setHistoryData] = useState<Record<string, Record<string, any>>>({});
  const [loading, setLoading] = useState(true);

  const activeUserId = targetUserId || currentUser?.uid;

  const allPotentialMonths = useMemo(() => {
    const months = [];
    const baseDate = startOfMonth(new Date()); 
    // Carregamos 13 meses no histórico para garantir que sempre tenhamos os dados do mês anterior 
    // carregados para calcular as saídas do primeiro mês exibido na tabela.
    for (let i = 12; i >= 0; i--) {
      const date = subMonths(baseDate, i);
      months.push({
        key: format(date, 'yyyy-MM'),
        label: format(date, 'MMM/yy', { locale: ptBR })
      });
    }
    return months;
  }, []);

  const displayedMonths = useMemo(() => {
    if (allPotentialMonths.length === 0) return [];
    
    // O mês atual (mais recente) é o último elemento do array
    const currentMonth = allPotentialMonths[allPotentialMonths.length - 1]; 
    const currentMonthData = historyData[currentMonth.key];
    
    const hasData = currentMonthData && Object.keys(currentMonthData).some(id => {
      const d = currentMonthData[id];
      return (Number(d.received) || 0) > 0 || (Number(d.current) || 0) > 0;
    });
    
    // Se o mês atual tiver dados, exibe os últimos 6 meses (ex: do índice 7 ao 12)
    // Se não tiver dados, exibe os 6 meses anteriores (ex: do índice 6 ao 11)
    return hasData 
      ? allPotentialMonths.slice(allPotentialMonths.length - 6) 
      : allPotentialMonths.slice(allPotentialMonths.length - 7, allPotentialMonths.length - 1);
  }, [allPotentialMonths, historyData]);

  const customItemsQuery = useMemoFirebase(() => {
    if (!db || !activeUserId) return null;
    return collection(db, 'users', activeUserId, 'inventory');
  }, [db, activeUserId]);

  const { data: customDefinitions } = useCollection(customItemsQuery);

  const combinedItems = useMemo(() => {
    const combined: InventoryItem[] = [];
    const officialIds = new Set(OFFICIAL_PUBLICATIONS.map((pub, idx) => pub.code || pub.abbr || `item_${idx}`));
    
    OFFICIAL_PUBLICATIONS.forEach((pub, idx) => {
      const itemId = pub.code || pub.abbr || `item_${idx}`;
      combined.push({ ...pub, id: itemId } as InventoryItem);
      
      if (pub.isCategory && customDefinitions) {
        const categoryCustomItems = customDefinitions
          .filter(cd => cd.category === pub.category && !officialIds.has(cd.id))
          .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));

        categoryCustomItems.forEach(cd => combined.push(cd as InventoryItem));
      }
    });
    return combined;
  }, [customDefinitions]);

  useEffect(() => {
    async function loadHistory() {
      if (!activeUserId || !db) return;
      setLoading(true);
      
      try {
        const monthKeys = allPotentialMonths.map(m => m.key);
        const results = await fetchMultipleMonthsCached(db, activeUserId, monthKeys);
        setHistoryData(results);
      } catch (e) {
        console.error("Erro ao carregar histórico:", e);
      } finally {
        setLoading(false);
      }
    }
    loadHistory();
  }, [activeUserId, db, allPotentialMonths]);

  const getValue = (monthKey: string, itemId: string, field: string) => {
    const itemData = historyData[monthKey]?.[itemId];
    const val = itemData?.[field];
    
    if (field === 'received' && (val === undefined || val === null)) {
      if (itemData?.current !== undefined && itemData?.current !== null) {
        return 0;
      }
    }
    
    return (val !== undefined && val !== null) ? val : '';
  };

  const calculateOutgoing = (monthKey: string, itemId: string) => {
    const data = historyData[monthKey]?.[itemId];
    if (!data || data.current === null || data.current === undefined) return '';
    
    const monthIndex = allPotentialMonths.findIndex(m => m.key === monthKey);
    const prevMonth = monthIndex > 0 ? allPotentialMonths[monthIndex - 1] : null;
    const prevData = prevMonth ? historyData[prevMonth.key]?.[itemId] : null;

    const prev = prevData?.current !== undefined && prevData?.current !== null 
      ? Number(prevData.current) 
      : (data.previous !== undefined && data.previous !== null ? Number(data.previous) : 0);
      
    const rec = data.received !== undefined && data.received !== null 
      ? Number(data.received) 
      : (data.current !== null ? 0 : 0);
      
    const curr = Number(data.current) || 0;
    const result = (prev + rec) - curr;
    return result;
  };

  const tableWidth = 282 + (displayedMonths.length * 78);

  return (
    <div className="relative mx-auto bg-white text-black font-sans select-none" style={{ width: `${tableWidth}px` }}>
      {loading && (
        <div className="absolute inset-0 bg-white/60 flex items-center justify-center z-10 backdrop-blur-[1px] print:hidden">
          <div className="flex flex-col items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] animate-pulse text-black">Sincronizando Histórico...</span>
          </div>
        </div>
      )}

      {/* BLOCO OFICIAL DE INSTRUÇÕES S-28-T */}
      <div style={{ border: '1px solid #000000', padding: '6px 8px', marginBottom: '8px', fontSize: '7.5px', lineHeight: '1.25', color: '#000000', backgroundColor: '#ffffff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid #000000', paddingBottom: '3px', marginBottom: '4px', fontWeight: 'bold', fontSize: '9px', textTransform: 'uppercase' }}>
          <span>MOVIMENTO MENSAL DE PUBLICAÇÕES</span>
          <span>IDIOMA: <span style={{ textDecoration: 'underline', fontWeight: 'bold', marginLeft: '4px' }}>Português</span></span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <p style={{ fontWeight: 'bold', fontSize: '8px', textTransform: 'uppercase', margin: 0 }}>INSTRUÇÕES:</p>
          <p style={{ margin: 0 }}>1. Todas as congregações coordenadoras de idioma devem fazer a contagem real das publicações todo mês. Se a sua congregação envia todo mês um relatório do inventário de publicações pelo JW Hub, você não precisa usar este formulário.</p>
          <p style={{ margin: 0 }}>2. Antes de fazer a contagem, recapitule a Lista de Publicações a Serem Descartadas (S-60) e siga as instruções sobre jogar fora os itens que aparecem na lista.</p>
          <p style={{ margin: 0 }}>3. Se a sua congregação não puder enviar todo mês um relatório do inventário de publicações pelo JW Hub, certifique-se de que as informações a seguir sejam preenchidas abaixo para cada mês:</p>
          <div style={{ paddingLeft: '12px' }}>
            <p style={{ margin: 0 }}><strong>(1) Estoque:</strong> Anote a quantidade em estoque no fim do mês. Com exceção do livro <em>Organizados</em>, itens de pedido especial não estão listados neste formulário, visto que eles não devem ficar em estoque. Se por algum motivo houver itens de pedido especial em estoque, anote as quantidades em uma das categorias gerais, como, por exemplo, “Outras Bíblias”.</p>
            <p style={{ margin: 0 }}><strong>(2) Recebido:</strong> Anote a quantidade de cada item recebido durante o mês.</p>
            <p style={{ margin: 0 }}><strong>(3) Saída:</strong> Anote a quantidade de cada item que saiu durante o mês. Pode-se determinar essa quantidade por: (1) somar a quantidade em “Estoque” do mês anterior à quantidade anotada em “Recebido” durante o mês atual e depois (2) subtrair desse total a contagem real que acabou de ser feita (“Estoque”).</p>
          </div>
          <p style={{ margin: 0 }}>4. Duas vezes por ano, Betel vai pedir que as congregações coordenadoras de idiomas enviem seu inventário pelo JW Hub, se possível. Para enviar um relatório do inventário de publicações, faça o seguinte: na página inicial do JW Hub, seção “Congregação”, clique em “Publicações” &gt; “Relatórios de inventário”. Veja na seção “Ajuda” instruções sobre como enviar relatórios.</p>
          <p style={{ margin: 0 }}>5. Neste formulário, um asterisco (*) depois do título ou da descrição de um item indica que ele faz parte do Kit de Ensino.</p>
        </div>
      </div>

      <table 
        style={{ 
          width: `${tableWidth}px`, 
          tableLayout: 'fixed', 
          borderCollapse: 'separate', 
          borderSpacing: 0,
          border: '1px solid #000000', 
          fontFamily: 'sans-serif', 
          fontSize: '8px', 
          color: '#000000', 
          backgroundColor: '#ffffff' 
        }}
      >
        <colgroup>
          <col style={{ width: '36px' }} />
          <col style={{ width: '214px' }} />
          <col style={{ width: '32px' }} />
          {displayedMonths.map((m) => (
            <React.Fragment key={m.key}>
              <col style={{ width: '26px' }} />
              <col style={{ width: '26px' }} />
              <col style={{ width: '26px' }} />
            </React.Fragment>
          ))}
        </colgroup>
        <thead style={{ position: 'sticky', top: `${topOffset}px`, zIndex: 31 }}>
          <tr style={{ height: '22px', backgroundColor: '#ffffff' }}>
            <th 
              colSpan={3} 
              style={{ 
                position: 'sticky',
                top: `${topOffset}px`,
                zIndex: 31,
                width: '282px',
                border: '1px solid #000000', 
                fontWeight: 'bold', 
                fontSize: '8px', 
                textTransform: 'uppercase', 
                textAlign: 'center', 
                backgroundColor: '#f3f4f6', 
                whiteSpace: 'nowrap', 
                padding: 0,
                boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
              }}
            >
              MÊS E ANO
            </th>
            {displayedMonths.map((month) => (
              <th 
                key={month.key} 
                colSpan={3} 
                style={{ 
                  position: 'sticky',
                  top: `${topOffset}px`,
                  zIndex: 31,
                  width: '78px', 
                  border: '1px solid #000000', 
                  fontWeight: 'bold', 
                  fontSize: '8px', 
                  textTransform: 'uppercase', 
                  textAlign: 'center', 
                  backgroundColor: '#f9fafb', 
                  whiteSpace: 'nowrap', 
                  padding: 0,
                  boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                }}
              >
                {month.label}
              </th>
            ))}
          </tr>
          <tr style={{ height: '20px', backgroundColor: '#ffffff' }}>
            <th style={{ position: 'sticky', top: `${topOffset + 22}px`, zIndex: 30, width: '36px', border: '1px solid #000000', fontWeight: 'bold', fontSize: '7.5px', textAlign: 'center', whiteSpace: 'nowrap', padding: 0, backgroundColor: '#ffffff', boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>N.º</th>
            <th style={{ position: 'sticky', top: `${topOffset + 22}px`, zIndex: 30, width: '214px', border: '1px solid #000000', fontWeight: 'bold', fontSize: '8px', textAlign: 'left', paddingLeft: '6px', whiteSpace: 'nowrap', backgroundColor: '#ffffff', boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>Publicações</th>
            <th style={{ position: 'sticky', top: `${topOffset + 22}px`, zIndex: 30, width: '32px', border: '1px solid #000000', fontWeight: 'bold', fontSize: '7.5px', textAlign: 'center', whiteSpace: 'nowrap', padding: 0, backgroundColor: '#ffffff', boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>Sigla</th>
            
            {displayedMonths.map((m) => (
              <React.Fragment key={m.key}>
                <th style={{ position: 'sticky', top: `${topOffset + 22}px`, zIndex: 30, width: '26px', border: '1px solid #000000', fontWeight: 'bold', fontSize: '6.5px', textAlign: 'center', textTransform: 'uppercase', whiteSpace: 'nowrap', padding: 0, backgroundColor: '#ffffff', boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>Rec.</th>
                <th style={{ position: 'sticky', top: `${topOffset + 22}px`, zIndex: 30, width: '26px', border: '1px solid #000000', fontWeight: 'bold', fontSize: '6.5px', textAlign: 'center', textTransform: 'uppercase', whiteSpace: 'nowrap', padding: 0, backgroundColor: '#ffffff', boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>Est.</th>
                <th style={{ position: 'sticky', top: `${topOffset + 22}px`, zIndex: 30, width: '26px', border: '1px solid #000000', fontWeight: 'bold', fontSize: '6.5px', textAlign: 'center', textTransform: 'uppercase', backgroundColor: '#9ca3af', color: '#ffffff', whiteSpace: 'nowrap', padding: 0, boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>Saída</th>
              </React.Fragment>
            ))}
          </tr>
        </thead>
        <tbody>
          {combinedItems.map((item, idx) => {
            const itemId = item.id;
            const itemName = item.item || "";
            
            if (item.isCategory) {
              const parts = itemName.split('(');
              const mainTitle = parts[0]?.trim() || "";
              const extraInfo = parts[1] ? `(${parts[1]}` : '';

              return (
                <tr key={`hist-cat-${idx}`} style={{ height: '20px', backgroundColor: '#e5e7eb' }}>
                  <td 
                    colSpan={3 + displayedMonths.length * 3} 
                    style={{ 
                      border: '1px solid #000000', 
                      paddingLeft: '6px', 
                      backgroundColor: '#e5e7eb', 
                      verticalAlign: 'middle',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: '900', fontSize: '8.5px', textTransform: 'uppercase', color: '#000000', letterSpacing: '0.05em' }}>{mainTitle}</span>
                      {extraInfo && (
                        <span style={{ fontWeight: 'normal', fontSize: '7.5px', color: '#374151', fontStyle: 'italic' }}>
                          {extraInfo}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            }
            
            return (
              <tr key={`hist-row-${itemId}-${idx}`} style={{ height: '20px', backgroundColor: '#ffffff' }}>
                <td style={{ width: '36px', border: '1px solid #000000', textAlign: 'center', fontSize: '7.5px', fontWeight: 'bold', color: '#1f2937', whiteSpace: 'nowrap', padding: 0, verticalAlign: 'middle' }}>
                  {item.code || ''}
                </td>
                <td style={{ width: '214px', border: '1px solid #000000', textAlign: 'left', paddingLeft: '6px', paddingRight: '2px', fontSize: '8px', color: '#000000', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'middle' }} title={itemName}>
                  {itemName}
                </td>
                <td style={{ width: '32px', border: '1px solid #000000', textAlign: 'center', fontSize: '7.5px', fontWeight: 'bold', color: '#374151', whiteSpace: 'nowrap', padding: 0, verticalAlign: 'middle' }}>
                  {item.abbr || ''}
                </td>
                
                {displayedMonths.map((m) => {
                  const recVal = getValue(m.key, itemId, 'received');
                  const currVal = getValue(m.key, itemId, 'current');
                  const outVal = calculateOutgoing(m.key, itemId);

                  return (
                    <React.Fragment key={m.key}>
                      <td style={{ width: '26px', border: '1px solid #000000', textAlign: 'center', fontSize: '8px', color: '#000000', whiteSpace: 'nowrap', padding: 0, verticalAlign: 'middle' }}>
                        {formatNumber(recVal)}
                      </td>
                      <td style={{ width: '26px', border: '1px solid #000000', textAlign: 'center', fontSize: '8px', color: '#000000', whiteSpace: 'nowrap', padding: 0, verticalAlign: 'middle' }}>
                        {formatNumber(currVal)}
                      </td>
                      <td style={{ width: '26px', border: '1px solid #000000', textAlign: 'center', fontSize: '8px', fontWeight: 'bold', backgroundColor: '#cbd5e1', color: '#000000', whiteSpace: 'nowrap', padding: 0, verticalAlign: 'middle' }}>
                        {formatNumber(outVal)}
                      </td>
                    </React.Fragment>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
