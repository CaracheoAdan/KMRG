import { useEffect, useState } from 'react';
import { HomeState } from '../types';
import {
  getHomeState,
  applyIncomingRealtimeHomeState,
  subscribeHomeState,
  DEFAULT_HOME_STATE,
} from '../services/CoupleSyncService';
import {
  subscribeRealtimeCoupleStates,
  subscribeRealtimeInteractions,
} from '../services/RealtimeHub';

/**
 * Fuente única del estado de Hoy (racha, mascota, perfiles).
 * Todas las pantallas (header incluido) leen la racha desde aquí reutilizando RealtimeHub.
 */
export function useHomeState(): HomeState {
  const [home, setHome] = useState<HomeState>(DEFAULT_HOME_STATE);

  useEffect(() => {
    let mounted = true;

    const handleHomePayload = (payloadData?: Partial<HomeState> | null) => {
      if (payloadData) {
        void applyIncomingRealtimeHomeState(payloadData);
      }
    };

    const unsubInteractions = subscribeRealtimeInteractions((row) => {
      if (row.type === 'sync_home_state' && row.payload && typeof row.payload === 'object') {
        handleHomePayload(row.payload as Partial<HomeState>);
      }
    });
    const unsubCoupleStates = subscribeRealtimeCoupleStates((row) => {
      if (row.state_key === 'sync_home_state' && row.payload && typeof row.payload === 'object') {
        handleHomePayload(row.payload as Partial<HomeState>);
      }
    });

    void getHomeState().then((s) => {
      if (mounted) setHome(s);
    });

    const unsub = subscribeHomeState((s) => {
      if (mounted) setHome(s);
    });

    return () => {
      mounted = false;
      unsub();
      unsubInteractions();
      unsubCoupleStates();
    };
  }, []);

  return home;
}

export function useStreak(): number {
  return useHomeState().streakCount || 1;
}
