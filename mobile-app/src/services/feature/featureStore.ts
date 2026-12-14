import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../config/supabase';
import { getCurrentCoupleId, isSupabaseAuthEnabled } from '../SupabaseAuthService';
import { storageMutex } from '../../utils/asyncMutex';

/**
 * Almacén genérico "offline-first" para las tablas relacionales de Features v2
 * (ver supabase/migrations/20261102_features_v2.sql).
 */

type Row = { id?: string } & Record<string, unknown>;

type PendingOp =
  | { opId?: string; attempts?: number; kind: 'upsert'; table: string; row: Row; onConflict?: string }
  | { opId?: string; attempts?: number; kind: 'delete'; table: string; match: Record<string, unknown> };

const CACHE_PREFIX = '@kmrg_v2_cache_';
const PENDING_KEY = '@kmrg_v2_pending_ops';
const MAX_PENDING_ATTEMPTS = 10;

const cacheKey = (table: string) => `${CACHE_PREFIX}${table}`;

export const generateId = (): string => {
  const g = globalThis as unknown as {
    crypto?: { randomUUID?: () => string; getRandomValues?: (arr: Uint8Array) => Uint8Array };
  };
  if (g.crypto && typeof g.crypto.randomUUID === 'function') {
    return g.crypto.randomUUID();
  }
  if (g.crypto && typeof g.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    g.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export async function readCache<T>(table: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(table));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export async function writeCache<T>(table: string, rows: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(cacheKey(table), JSON.stringify(rows));
  } catch {
    // Ignorar error de escritura local
  }
}

async function readPending(): Promise<PendingOp[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as PendingOp[]) : [];
  } catch {
    return [];
  }
}

async function writePending(ops: PendingOp[]): Promise<void> {
  try {
    if (ops.length === 0) {
      await AsyncStorage.removeItem(PENDING_KEY);
      return;
    }
    await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(ops.slice(-300)));
  } catch {
    // Ignorar
  }
}

function isPermanentDbError(error: { code?: string; status?: number } | null | undefined): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  // Errores de esquema/validación/overflow/constraint que nunca se resolverán reintentando
  return code.startsWith('22') || code.startsWith('23') || code === '42P10' || code === '42703';
}

type RunOpOutcome = 'ok' | 'retry' | 'drop';

async function runOp(op: PendingOp): Promise<RunOpOutcome> {
  try {
    const coupleId = await getCurrentCoupleId();
    if (isSupabaseAuthEnabled() && !coupleId) {
      return 'retry';
    }

    if (op.kind === 'upsert') {
      const rowWithCouple = coupleId ? { couple_id: coupleId, ...op.row } : op.row;
      const resolvedConflict =
        op.onConflict && coupleId && !op.onConflict.includes('couple_id')
          ? `couple_id,${op.onConflict}`
          : op.onConflict;
      const { error } = await supabase
        .from(op.table)
        .upsert([rowWithCouple], resolvedConflict ? { onConflict: resolvedConflict } : undefined);
      if (!error) return 'ok';
      return isPermanentDbError(error) ? 'drop' : 'retry';
    }

    let q = supabase.from(op.table).delete();
    if (coupleId) {
      q = q.eq('couple_id', coupleId);
    }
    for (const [k, v] of Object.entries(op.match)) q = q.eq(k, v);
    const { error } = await q;
    if (!error) return 'ok';
    return isPermanentDbError(error) ? 'drop' : 'retry';
  } catch {
    return 'retry';
  }
}

let flushing = false;
/** Reintenta las operaciones encoladas preservando cualquier mutación nueva llegada durante el flush. */
export async function flushPendingOps(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    const snapshot = await readPending();
    if (snapshot.length === 0) return;

    const resolvedOpIds = new Set<string>();
    const retryAttempts = new Map<string, number>();

    for (const op of snapshot) {
      const id = op.opId || '';
      const outcome = await runOp(op);
      const nextAttempts = (op.attempts || 0) + 1;
      if (outcome === 'ok' || outcome === 'drop' || nextAttempts >= MAX_PENDING_ATTEMPTS) {
        if (id) resolvedOpIds.add(id);
      } else if (id) {
        retryAttempts.set(id, nextAttempts);
      }
    }

    await storageMutex.run(PENDING_KEY, async () => {
      const latest = await readPending();
      const nextOps: PendingOp[] = [];
      for (const item of latest) {
        if (!item.opId) {
          // Operaciones legadas sin opId: solo conservar si no estaba en snapshot resuelto
          continue;
        }
        if (resolvedOpIds.has(item.opId)) continue;
        const updatedAttempts = retryAttempts.get(item.opId);
        nextOps.push(
          updatedAttempts !== undefined ? { ...item, attempts: updatedAttempts } : item,
        );
      }
      await writePending(nextOps);
    });
  } finally {
    flushing = false;
  }
}

async function enqueue(op: PendingOp): Promise<void> {
  const stamped: PendingOp = { ...op, opId: op.opId || generateId(), attempts: op.attempts || 0 };
  const outcome = await runOp(stamped);
  if (outcome === 'retry') {
    await storageMutex.run(PENDING_KEY, async () => {
      const ops = await readPending();
      ops.push(stamped);
      await writePending(ops);
    });
  }
}

export interface FetchOptions {
  orderBy?: string;
  ascending?: boolean;
  limit?: number;
  /** Filtros de igualdad simples, p.ej. { question_date: '2026-11-02' } */
  eq?: Record<string, string | number | boolean>;
  /** Si es true, ignora el cooldown de 30 segundos y consulta Supabase de inmediato */
  force?: boolean;
}

const lastTableFetchMs = new Map<string, number>();
const inFlightTableFetches = new Map<string, Promise<unknown>>();
const TABLE_FETCH_COOLDOWN_MS = 30_000;

export function resetFeatureStoreMemoryCache(): void {
  lastTableFetchMs.clear();
  inFlightTableFetches.clear();
}

/**
 * Descarga la tabla completa (o filtrada) y actualiza la caché local.
 * Si falla la red o está dentro del cooldown de 30s, devuelve la caché local.
 */
export async function fetchAll<T extends Row>(table: string, opts: FetchOptions = {}): Promise<T[]> {
  try {
    await flushPendingOps();
  } catch {
    // Continuar con lectura/caché si falla el reintento offline
  }

  const queryKey = `${table}:${JSON.stringify(opts)}`;
  if (!opts.force) {
    const inFlight = inFlightTableFetches.get(queryKey);
    if (inFlight) {
      return inFlight as Promise<T[]>;
    }
  }

  const runQuery = async (): Promise<T[]> => {
    const cached = await readCache<T>(table);
    const lastMs = lastTableFetchMs.get(queryKey) || 0;
    if (!opts.force && cached.length > 0 && Date.now() - lastMs < TABLE_FETCH_COOLDOWN_MS) {
      if (!opts.eq) return cached;
      return cached.filter((r) => Object.entries(opts.eq!).every(([k, v]) => r[k] === v));
    }

    try {
      const coupleId = await getCurrentCoupleId();
      if (isSupabaseAuthEnabled() && !coupleId) {
        if (!opts.eq) return cached;
        return cached.filter((r) => Object.entries(opts.eq!).every(([k, v]) => r[k] === v));
      }

      let q = supabase.from(table).select('*');
      if (coupleId) q = q.eq('couple_id', coupleId);
      if (opts.eq) for (const [k, v] of Object.entries(opts.eq)) q = q.eq(k, v);
      if (opts.orderBy) q = q.order(opts.orderBy, { ascending: opts.ascending ?? true });
      q = q.limit(opts.limit || 500);
      const { data, error } = await q;
      if (!error && Array.isArray(data)) {
        lastTableFetchMs.set(queryKey, Date.now());
        const freshRows = data as T[];

        // Reconciliar bajo mutex tras el await HTTP para no pisar escrituras optimistas concurrentes
        // y sin resucitar registros borrados en servidor cuando la consulta cubre la tabla (!opts.eq)
        await storageMutex.run(cacheKey(table), async () => {
          const pendingOps = await readPending();
          const pendingUpsertIds = new Set<string>();
          const pendingDeleteIds = new Set<string>();
          for (const op of pendingOps) {
            if (op.table !== table) continue;
            if (op.kind === 'upsert' && op.row.id) pendingUpsertIds.add(String(op.row.id));
            if (op.kind === 'delete' && op.match.id) pendingDeleteIds.add(String(op.match.id));
          }

          const latestCached = await readCache<T>(table);
          if (!opts.eq) {
            const map = new Map<string, T>();
            for (const row of freshRows) {
              if (row.id && !pendingDeleteIds.has(String(row.id))) {
                map.set(String(row.id), row);
              }
            }
            // Conservar únicamente filas locales con upsert aún pendiente offline
            for (const row of latestCached) {
              if (row.id && pendingUpsertIds.has(String(row.id)) && !pendingDeleteIds.has(String(row.id))) {
                map.set(String(row.id), row);
              }
            }
            await writeCache(table, Array.from(map.values()));
          } else {
            const map = new Map<string, T>();
            latestCached.forEach((r) => {
              if (r.id && !pendingDeleteIds.has(String(r.id))) map.set(String(r.id), r);
            });
            freshRows.forEach((r) => {
              if (r.id && !pendingDeleteIds.has(String(r.id))) map.set(String(r.id), r);
            });
            await writeCache(table, Array.from(map.values()));
          }
        });

        return freshRows;
      }
      if (error) {
        console.warn(`[featureStore] Error consultando tabla '${table}':`, error.message);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[featureStore] Excepción de red en '${table}':`, msg);
    }
    if (!opts.eq) return cached;
    return cached.filter((r) => Object.entries(opts.eq!).every(([k, v]) => r[k] === v));
  };

  const promise = runQuery().finally(() => {
    inFlightTableFetches.delete(queryKey);
  });
  inFlightTableFetches.set(queryKey, promise);
  return promise;
}

function invalidateTableCooldown(table: string): void {
  for (const key of Array.from(lastTableFetchMs.keys())) {
    if (key.startsWith(`${table}:`)) {
      lastTableFetchMs.delete(key);
    }
  }
}

/**
 * Inserta o actualiza una fila. Se aplica en caché inmediatamente (optimista) bajo mutex por tabla.
 * `matchKeys` permite reemplazar en caché por claves naturales (p.ej. fecha+perfil).
 */
export async function upsertRow<T extends Row>(
  table: string,
  row: T,
  options: { onConflict?: string; matchKeys?: string[] } = {}
): Promise<T> {
  invalidateTableCooldown(table);
  const rowToSend = await storageMutex.run(cacheKey(table), async () => {
    const finalRow = { ...row, id: row.id || generateId() } as T;
    const cached = await readCache<T>(table);
    const keys = options.matchKeys && options.matchKeys.length > 0 ? options.matchKeys : ['id'];
    const idx = cached.findIndex((r) => keys.every((k) => r[k] === finalRow[k]));
    if (idx >= 0) {
      cached[idx] = { ...cached[idx], ...finalRow, id: cached[idx].id ?? finalRow.id };
    } else {
      cached.push(finalRow);
    }
    await writeCache(table, cached);
    return idx >= 0 ? cached[idx] : finalRow;
  });

  await enqueue({ kind: 'upsert', table, row: rowToSend, onConflict: options.onConflict });
  return rowToSend;
}

export async function deleteRow(table: string, id: string): Promise<void> {
  invalidateTableCooldown(table);
  await storageMutex.run(cacheKey(table), async () => {
    const cached = await readCache<Row>(table);
    await writeCache(
      table,
      cached.filter((r) => r.id !== id)
    );
  });
  await enqueue({ kind: 'delete', table, match: { id } });
}

/**
 * Suscripción Realtime a cambios de la tabla filtrada por `couple_id`.
 */
export function subscribeTable(table: string, onChange: () => void): () => void {
  let channel: RealtimeChannel | null = null;
  let disposed = false;

  void (async () => {
    try {
      const coupleId = await getCurrentCoupleId();
      if (disposed) return;
      if (isSupabaseAuthEnabled() && !coupleId) return;
      const filter = coupleId ? `couple_id=eq.${coupleId}` : undefined;
      const topic = coupleId
        ? `kmrg-v2-${coupleId}-${table}-${Math.random().toString(36).slice(2, 8)}`
        : `kmrg-v2-${table}-${Math.random().toString(36).slice(2, 8)}`;

      channel = supabase
        .channel(topic)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) },
          () => {
            invalidateTableCooldown(table);
            onChange();
          },
        )
        .subscribe();
    } catch {
      channel = null;
    }
  })();

  return () => {
    disposed = true;
    if (channel) {
      try {
        void supabase.removeChannel(channel);
      } catch {
        // Ignorar
      }
      channel = null;
    }
  };
}

/** Exporta todas las cachés v2 (usado por el servicio de respaldo). */
export const FEATURE_V2_TABLES = [
  'daily_answers',
  'quiz_questions',
  'quiz_attempts',
  'gratitude_entries',
  'couple_events',
  'important_dates',
  'savings_goals',
  'savings_contributions',
  'love_coupons',
  'first_times',
  'shared_doodles',
] as const;
