import { collection, Firestore, getDocs } from 'firebase/firestore';
import { format, subMonths } from 'date-fns';

interface CacheEntry {
  timestamp: number;
  data: Record<string, any>;
}

// Cache em memória durante a sessão da aplicação
const memoryCache: Map<string, CacheEntry> = new Map();
const inFlightRequests: Map<string, Promise<Record<string, any>>> = new Map();
const smartStockCache: Map<string, { timestamp: number; result: { smartMins: Record<string, number>; averages: Record<string, number> } }> = new Map();

// TTLs (Tempo de vida do cache)
const CLOSED_MONTH_TTL = 1000 * 60 * 60 * 4; // 4 horas para meses passados fechados
const ACTIVE_MONTH_TTL = 1000 * 60 * 5;      // 5 minutos para mês atual/recente
const SMART_STOCK_TTL = 1000 * 60 * 30;     // 30 minutos para médias calculadas

function getCacheKey(userId: string, monthKey: string): string {
  return `s28_cache_${userId}_${monthKey}`;
}

function isClosedMonth(monthKey: string): boolean {
  const currentMonthKey = format(new Date(), 'yyyy-MM');
  return monthKey < currentMonthKey;
}

/**
 * Recupera dados de itens de um mês com cache multinível (Memória + SessionStorage)
 * e deduplicação de requisições em andamento.
 */
export async function fetchMonthItemsCached(
  db: Firestore,
  userId: string,
  monthKey: string,
  forceFresh = false
): Promise<Record<string, any>> {
  if (!db || !userId || !monthKey) return {};

  const key = getCacheKey(userId, monthKey);
  const now = Date.now();
  const ttl = isClosedMonth(monthKey) ? CLOSED_MONTH_TTL : ACTIVE_MONTH_TTL;

  // 1. Verifica cache em memória
  if (!forceFresh) {
    const memEntry = memoryCache.get(key);
    if (memEntry && (now - memEntry.timestamp < ttl)) {
      return memEntry.data;
    }

    // 2. Verifica SessionStorage
    if (typeof window !== 'undefined') {
      try {
        const sessionItem = window.sessionStorage.getItem(key);
        if (sessionItem) {
          const parsed: CacheEntry = JSON.parse(sessionItem);
          if (parsed && (now - parsed.timestamp < ttl)) {
            memoryCache.set(key, parsed);
            return parsed.data;
          }
        }
      } catch {
        // Ignora falhas de storage silenciosamente
      }
    }

    // 3. Reutiliza requisição já em andamento para o mesmo mês
    const existingRequest = inFlightRequests.get(key);
    if (existingRequest) {
      return existingRequest;
    }
  }

  // 4. Busca no Firestore
  const requestPromise = (async () => {
    try {
      const colRef = collection(db, 'users', userId, 'monthly_records', monthKey, 'items');
      const snap = await getDocs(colRef);
      const monthData: Record<string, any> = {};

      snap.forEach(docSnap => {
        monthData[docSnap.id] = docSnap.data();
      });

      const entry: CacheEntry = {
        timestamp: Date.now(),
        data: monthData,
      };

      // Atualiza caches
      memoryCache.set(key, entry);
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(key, JSON.stringify(entry));
        } catch {
          // Ignora quota cheia
        }
      }

      return monthData;
    } catch (error) {
      console.error(`[FirestoreCache] Erro ao buscar mês ${monthKey}:`, error);
      // Em caso de erro de rede, tenta retornar dados expirados da memória
      const fallback = memoryCache.get(key);
      return fallback ? fallback.data : {};
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, requestPromise);
  return requestPromise;
}

/**
 * Busca múltiplos meses aproveitando dados cacheados e buscando apenas os faltantes
 */
export async function fetchMultipleMonthsCached(
  db: Firestore,
  userId: string,
  monthKeys: string[],
  forceFresh = false
): Promise<Record<string, Record<string, any>>> {
  const results: Record<string, Record<string, any>> = {};

  const promises = monthKeys.map(async (mKey) => {
    const data = await fetchMonthItemsCached(db, userId, mKey, forceFresh);
    results[mKey] = data;
  });

  await Promise.all(promises);
  return results;
}

/**
 * Calcula estoque mínimo inteligente e médias de saída com cache compartilhado
 */
export async function calculateSmartStockCached(
  db: Firestore,
  userId: string,
  baseMonth: Date,
  historyMonthsCount = 12
): Promise<{ smartMins: Record<string, number>; averages: Record<string, number> }> {
  const baseMonthKey = format(baseMonth, 'yyyy-MM');
  const cacheKey = `smart_stock_${userId}_${baseMonthKey}_${historyMonthsCount}`;
  const now = Date.now();

  const cachedResult = smartStockCache.get(cacheKey);
  if (cachedResult && (now - cachedResult.timestamp < SMART_STOCK_TTL)) {
    return cachedResult.result;
  }

  const lastHistoryMonths = Array.from({ length: historyMonthsCount }, (_, i) => i + 1).map(i =>
    format(subMonths(baseMonth, i), 'yyyy-MM')
  );

  const monthsData = await fetchMultipleMonthsCached(db, userId, lastHistoryMonths);
  const itemOutgoings: Record<string, number[]> = {};

  Object.values(monthsData).forEach((monthItems) => {
    Object.entries(monthItems).forEach(([itemId, d]) => {
      const prev = Number(d.previous) || 0;
      const rec = Number(d.received) || 0;
      const curr = Number(d.current) || 0;
      const outgoing = Math.max(0, (prev + rec) - curr);

      if (!itemOutgoings[itemId]) itemOutgoings[itemId] = [];
      itemOutgoings[itemId].push(outgoing);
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

  const result = { smartMins, averages };
  smartStockCache.set(cacheKey, { timestamp: now, result });
  return result;
}

/**
 * Invalida o cache de um mês quando uma alteração for salva localmente
 */
export function invalidateMonthCache(
  userId: string,
  monthKey: string,
  updatedItem?: { id: string; [key: string]: any }
) {
  const key = getCacheKey(userId, monthKey);
  
  if (updatedItem && memoryCache.has(key)) {
    const entry = memoryCache.get(key)!;
    entry.data[updatedItem.id] = {
      ...entry.data[updatedItem.id],
      ...updatedItem,
    };
    entry.timestamp = Date.now();
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(key, JSON.stringify(entry));
      } catch {
        // noop
      }
    }
  } else {
    memoryCache.delete(key);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        // noop
      }
    }
  }

  // Invalida cálculos derivados
  smartStockCache.clear();
}
