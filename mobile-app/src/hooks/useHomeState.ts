import { useEffect, useState } from 'react';
import { HomeState } from '../types';
import {
  getHomeState,
  applyIncomingRealtimeHomeState,
  subscribeHomeState,
  DEFAULT_HOME_STATE,
} from '../services/CoupleSyncService';
import { supabase } from '../config/supabase';

let sharedHomeChannelInitialized = false;

function ensureSharedHomeRealtimeChannel(): void {
  if (sharedHomeChannelInitialized) return;
  sharedHomeChannelInitialized = true;

  const handleHomePayload = (payloadData?: Partial<HomeState> | null) => {
    if (payloadData) {
      void applyIncomingRealtimeHomeState(payloadData);
    }
  };

  supabase
    .channel('kmrg-shared-home-state')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'interactions' },
      (payload: { new?: { type?: string; payload?: Partial<HomeState> } }) => {
        if (payload.new?.type === 'sync_home_state') {
          handleHomePayload(payload.new?.payload);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'couple_states' },
      (payload: { new?: { state_key?: string; payload?: Partial<HomeState> } }) => {
        if (payload.new?.state_key === 'sync_home_state') {
          handleHomePayload(payload.new?.payload);
        }
      }
    )
    .subscribe();
}

/**
 * Fuente única del estado de Hoy (racha, mascota, perfiles).
 * Todas las pantallas (header incluido) leen la racha desde aquí reutilizando un único canal Realtime.
 */
export function useHomeState(): HomeState {
  const [home, setHome] = useState<HomeState>(DEFAULT_HOME_STATE);

  useEffect(() => {
    let mounted = true;
    ensureSharedHomeRealtimeChannel();

    void getHomeState().then((s) => {
      if (mounted) setHome(s);
    });

    const unsub = subscribeHomeState((s) => {
      if (mounted) setHome(s);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  return home;
}

export function useStreak(): number {
  return useHomeState().streakCount || 1;
}
