import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../config/supabase';
import { getCurrentCoupleId, isSupabaseAuthEnabled } from './SupabaseAuthService';

export type RealtimeTableEvent = Record<string, unknown>;
type PayloadListener = (row: RealtimeTableEvent) => void;
type StatusListener = (status: string) => void;

const interactionListeners = new Set<PayloadListener>();
const coupleStateListeners = new Set<PayloadListener>();
const messageListeners = new Set<PayloadListener>();
const milestoneListeners = new Set<PayloadListener>();
const doodleListeners = new Set<PayloadListener>();
const statusListeners = new Set<StatusListener>();

let activeChannel: RealtimeChannel | null = null;
let activeCoupleId: string | null = null;
let channelStatus: string = 'CLOSED';
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;
let openingPromise: Promise<void> | null = null;

function totalSubscriberCount(): number {
  return (
    interactionListeners.size +
    coupleStateListeners.size +
    messageListeners.size +
    milestoneListeners.size +
    doodleListeners.size +
    statusListeners.size
  );
}

function dispatchToSet(listeners: Set<PayloadListener>, row: unknown, expectedCoupleId: string | null): void {
  if (!row || typeof row !== 'object') return;
  const record = row as RealtimeTableEvent;
  if (expectedCoupleId && typeof record.couple_id === 'string' && record.couple_id !== expectedCoupleId) {
    return;
  }
  listeners.forEach((cb) => {
    try {
      cb(record);
    } catch {
      // Aislar fallos de un listener para no afectar a los demás
    }
  });
}

function notifyStatus(status: string): void {
  channelStatus = status;
  statusListeners.forEach((cb) => {
    try {
      cb(status);
    } catch {
      // Ignorar fallos de listeners de estado
    }
  });
}

function clearReconnectTimer(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

export function teardownRealtimeHub(): void {
  clearReconnectTimer();
  if (activeChannel) {
    try {
      void supabase.removeChannel(activeChannel);
    } catch {
      // Ignorar errores al cerrar canal
    }
    activeChannel = null;
  }
  activeCoupleId = null;
  channelStatus = 'CLOSED';
  reconnectAttempts = 0;
}

function openSharedChannel(): void {
  if (activeChannel || openingPromise) return;
  clearReconnectTimer();

  openingPromise = (async () => {
    try {
      const coupleId = await getCurrentCoupleId();
      if (isSupabaseAuthEnabled() && !coupleId) {
        // Sin coupleId autenticado no abrimos canal global
        return;
      }
      if (totalSubscriberCount() === 0 || activeChannel) return;

      const filter = coupleId ? `couple_id=eq.${coupleId}` : undefined;
      const topic = coupleId ? `kmrg-realtime-hub:${coupleId}` : 'kmrg-realtime-hub';
      activeCoupleId = coupleId;

      const channel = supabase
        .channel(topic)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'interactions', ...(filter ? { filter } : {}) },
          (payload: { new?: unknown }) => {
            if (payload?.new) dispatchToSet(interactionListeners, payload.new, coupleId);
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'couple_states', ...(filter ? { filter } : {}) },
          (payload: { new?: unknown }) => {
            if (payload?.new) dispatchToSet(coupleStateListeners, payload.new, coupleId);
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages', ...(filter ? { filter } : {}) },
          (payload: { new?: unknown }) => {
            if (payload?.new) dispatchToSet(messageListeners, payload.new, coupleId);
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'milestones', ...(filter ? { filter } : {}) },
          (payload: { new?: unknown }) => {
            if (payload?.new) dispatchToSet(milestoneListeners, payload.new, coupleId);
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'shared_doodles', ...(filter ? { filter } : {}) },
          (payload: { new?: unknown }) => {
            if (payload?.new) dispatchToSet(doodleListeners, payload.new, coupleId);
          }
        )
        .subscribe((status: string) => {
          notifyStatus(status);
          if (status === 'SUBSCRIBED') {
            reconnectAttempts = 0;
            clearReconnectTimer();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            if (totalSubscriberCount() > 0 && !reconnectTimer) {
              const delayMs = Math.min(30000, 2500 * Math.pow(2, reconnectAttempts));
              reconnectAttempts = Math.min(reconnectAttempts + 1, 4);
              reconnectTimer = setTimeout(() => {
                reconnectTimer = null;
                if (totalSubscriberCount() > 0) {
                  teardownRealtimeHub();
                  openSharedChannel();
                }
              }, delayMs);
            }
          }
        });

      activeChannel = channel;
    } catch {
      // Ignorar fallo al abrir canal
    } finally {
      openingPromise = null;
    }
  })();
}

function addListener<T>(set: Set<T>, listener: T): () => void {
  set.add(listener);
  if (!activeChannel) {
    openSharedChannel();
  }
  return () => {
    set.delete(listener);
    if (totalSubscriberCount() === 0) {
      teardownRealtimeHub();
    }
  };
}

/**
 * Reconecta el canal compartido únicamente si hay suscriptores activos y no está suscrito.
 * Evita destruir/recrear canales sanos al volver al primer plano.
 */
export function ensureRealtimeHubConnected(): void {
  if (totalSubscriberCount() === 0) return;
  if (channelStatus === 'SUBSCRIBED' && activeChannel) return;
  teardownRealtimeHub();
  openSharedChannel();
}

export function subscribeRealtimeInteractions(listener: PayloadListener): () => void {
  return addListener(interactionListeners, listener);
}

export function subscribeRealtimeCoupleStates(listener: PayloadListener): () => void {
  return addListener(coupleStateListeners, listener);
}

export function subscribeRealtimeMessages(listener: PayloadListener): () => void {
  return addListener(messageListeners, listener);
}

export function subscribeRealtimeMilestones(listener: PayloadListener): () => void {
  return addListener(milestoneListeners, listener);
}

export function subscribeRealtimeDoodles(listener: PayloadListener): () => void {
  return addListener(doodleListeners, listener);
}

export function subscribeRealtimeStatus(listener: StatusListener): () => void {
  return addListener(statusListeners, listener);
}

export function getRealtimeHubDebugInfo(): {
  hasChannel: boolean;
  status: string;
  subscribers: number;
  coupleId: string | null;
} {
  return {
    hasChannel: Boolean(activeChannel),
    status: channelStatus,
    subscribers: totalSubscriberCount(),
    coupleId: activeCoupleId,
  };
}
