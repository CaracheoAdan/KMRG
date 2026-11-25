import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from '../types';

export const SYNC_OUTBOX_STORAGE_KEY = '@kmrg_sync_outbox_v1';

export interface OutboxMutationItem {
  stateKey: string;
  sender: UserProfile;
  payload: Record<string, unknown>;
  enqueuedAt: string;
  revision: number;
  attempts: number;
}

export interface FlushOutboxResult {
  flushed: number;
  remaining: number;
}

const outboxListeners = new Set<(count: number) => void>();

function notifyOutboxListeners(count: number): void {
  outboxListeners.forEach((listener) => {
    try {
      listener(count);
    } catch {
      // Ignorar errores en listeners de UI
    }
  });
}

/**
 * Permite que la UI (ej. AppHeader) muestre visibilidad en tiempo real de cambios pendientes offline.
 */
export function subscribeSyncOutbox(listener: (count: number) => void): () => void {
  outboxListeners.add(listener);
  void getSyncOutbox().then((items) => listener(items.length));
  return () => {
    outboxListeners.delete(listener);
  };
}

/**
 * Lee la cola persistente de escrituras pendientes en AsyncStorage.
 */
export async function getSyncOutbox(): Promise<OutboxMutationItem[]> {
  try {
    const raw = await AsyncStorage.getItem(SYNC_OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OutboxMutationItem =>
        Boolean(item) &&
        typeof item.stateKey === 'string' &&
        typeof item.sender === 'string' &&
        typeof item.payload === 'object' &&
        item.payload !== null,
    );
  } catch {
    return [];
  }
}

async function persistSyncOutbox(items: OutboxMutationItem[]): Promise<void> {
  if (items.length === 0) {
    await AsyncStorage.removeItem(SYNC_OUTBOX_STORAGE_KEY);
    notifyOutboxListeners(0);
    return;
  }
  await AsyncStorage.setItem(SYNC_OUTBOX_STORAGE_KEY, JSON.stringify(items));
  notifyOutboxListeners(items.length);
}

/**
 * Encola una escritura fallida deduplicando por `stateKey` (conserva siempre
 * la versión más reciente del estado local e incrementa su revisión).
 */
export async function enqueueSyncMutation(
  stateKey: string,
  sender: UserProfile,
  payload: Record<string, unknown>,
): Promise<OutboxMutationItem> {
  const queue = await getSyncOutbox();
  const existingIdx = queue.findIndex((item) => item.stateKey === stateKey);
  const prevRev = existingIdx >= 0 ? queue[existingIdx].revision : 0;

  const entry: OutboxMutationItem = {
    stateKey,
    sender,
    payload,
    enqueuedAt: new Date().toISOString(),
    revision: prevRev + 1,
    attempts: existingIdx >= 0 ? queue[existingIdx].attempts : 0,
  };

  if (existingIdx >= 0) {
    queue[existingIdx] = entry;
  } else {
    queue.push(entry);
  }

  await persistSyncOutbox(queue);
  return entry;
}

/**
 * Elimina un `stateKey` de la cola (útil cuando una escritura posterior en línea tuvo éxito).
 */
export async function removeSyncMutation(stateKey: string): Promise<void> {
  const queue = await getSyncOutbox();
  const filtered = queue.filter((item) => item.stateKey !== stateKey);
  if (filtered.length !== queue.length) {
    await persistSyncOutbox(filtered);
  }
}

/**
 * Intenta enviar todas las mutaciones pendientes usando el dispatcher provisto.
 * Si un ítem falla, permanece en la cola con su contador de intentos incrementado.
 */
export async function flushSyncOutbox(
  dispatcher: (item: OutboxMutationItem) => Promise<boolean>,
): Promise<FlushOutboxResult> {
  const queue = await getSyncOutbox();
  if (queue.length === 0) {
    return { flushed: 0, remaining: 0 };
  }

  let flushed = 0;
  const remaining: OutboxMutationItem[] = [];

  for (const item of queue) {
    try {
      const ok = await dispatcher(item);
      if (ok) {
        flushed += 1;
      } else {
        remaining.push({ ...item, attempts: item.attempts + 1 });
      }
    } catch {
      remaining.push({ ...item, attempts: item.attempts + 1 });
    }
  }

  await persistSyncOutbox(remaining);
  return { flushed, remaining: remaining.length };
}
