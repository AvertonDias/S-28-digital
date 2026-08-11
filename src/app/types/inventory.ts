export type ColumnType = 'text' | 'number' | 'calculated';

export interface InventoryColumn {
  id: string;
  header: string;
  type: ColumnType;
  isCustom?: boolean;
}

export interface ItemRequest {
  id: string;
  quantity: number;
  notes?: string;
  status: 'pending' | 'received';
  createdAt: string;
  receivedAt?: string | null;
}

export interface InventoryItem {
  id: string;
  code: string;
  item: string;
  category: string;
  previous: number | null;
  received: number | null;
  current: number | null;
  minStock: number | null;
  abbr?: string;
  isCategory?: boolean;
  imageKey?: string;
  sortOrder?: number;
  isCustom?: boolean;
  hidden?: boolean;
  silent?: boolean;
  pendingRequestsCount?: number;
  [key: string]: string | number | boolean | null | undefined;
}

export const DEFAULT_COLUMNS: InventoryColumn[] = [
  { id: 'code', header: 'N.º', type: 'text' },
  { id: 'item', header: 'Publicação', type: 'text' },
  { id: 'previous', header: 'Anterior', type: 'number' },
  { id: 'received', header: 'Recebido', type: 'number' },
  { id: 'current', header: 'Atual', type: 'number' },
  { id: 'outgoing', header: 'Saída', type: 'calculated' },
];
