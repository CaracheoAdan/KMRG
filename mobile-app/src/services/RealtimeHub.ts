import { supabase } from '../config/supabase';

export type RealtimeTableEvent = Record<string, any>;
type PayloadListener = (row: RealtimeTableEvent) => void;
type StatusListener = (status: string) => void;

const interactionListeners = new Set<PayloadListener>();
const coupleStateListeners = new Set<PayloadListener>();
const messageListeners = new Set<PayloadListener>();
const milestoneListeners = new Set<PayloadListener>();
const doodleListeners = new Set<PayloadListener>();
const statusListeners = new Set<StatusListener>();

let activeChannel: any = null;
let channelStatus: string = 'CLOSED';
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;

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

function dispatchToSet(listeners: Set<PayloadListener>, row: RealtimeTableEvent): void {
  if (!row) return;
  listeners.forEach((cb) => {
    try {
      cb(row);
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

function teardownChannel(): void {
  clearReconnectTimer();
  if (activeChannel) {
    try {
      void supabase.removeChannel(activeChannel);
    } catch {
      // Ignorar errores al cerrar canal
    }
    activeChannel = null;
  }
  channelStatus = 'CLOSED';
}

function openSharedChannel(): void {
  if (activeChannel) return;
  clearReconnectTimer();

  const channel = supabase
    .channel('kmrg-realtime-hub')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'interactions' },
      (payload: any) => {
        if (payload?.new) dispatchToSet(interactionListeners, payload.new);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'couple_states' },
      (payload: any) => {
        if (payload?.new) dispatchToSet(coupleStateListeners, payload.new);
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload: any) => {
        if (payload?.new) dispatchToSet(messageListeners, payload.new);
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'milestones' },
      (payload: any) => {
        if (payload?.new) dispatchToSet(milestoneListeners, payload.new);
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'shared_doodles' },
      (payload: any) => {
        if (payload?.new) dispatchToSet(doodleListeners, payload.new);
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
              teardownChannel();
              openSharedChannel();
            }
          }, delayMs);
        }
      }
    });

  activeChannel = channel;
}

function addListener<T>(set: Set<T>, listener: T): () => void {
  set.add(listener);
  if (!activeChannel) {
    openSharedChannel();
  }
  return () => {
    set.delete(listener);
    if (totalSubscriberCount() === 0) {
      teardownChannel();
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
  teardownChannel();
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
} {
  return {
    hasChannel: Boolean(activeChannel),
    status: channelStatus,
    subscribers: totalSubscriberCount(),
  };
}
