import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useProfile } from './ProfileContext';
import {
  getHomeState,
  saveHomeState,
  subscribeHomeState,
  DEFAULT_HOME_STATE,
} from '../services/CoupleSyncService';
import { toLocalDateString } from '../services/StorageService';
import { fetchDailyAnswers, subscribeDailyAnswers } from '../services/feature/dailyQuestionService';
import { getCachedCoupons, subscribeCoupons } from '../services/feature/couponsService';
import {
  CoupleFeatureKey,
  canGoBackInFeatureStack,
  getActiveFeatureFromStack,
  popFeatureFromStack,
  pushFeatureToStack,
} from '../services/feature/featureStackLogic';
import { HomeState, TodaySongData, UserProfile } from '../types';

export type { CoupleFeatureKey };

export interface CoupleFeaturesContextType {
  isSidebarOpen: boolean;
  openSidebar: () => void;
  closeSidebar: () => void;
  toggleSidebar: () => void;
  featureStack: CoupleFeatureKey[];
  activeFeature: CoupleFeatureKey | null;
  canGoBackFeature: boolean;
  openFeature: (key: CoupleFeatureKey) => void;
  goBackFeature: () => void;
  closeFeature: () => void;
  homeState: HomeState;
  refreshHomeState: () => Promise<void>;
  saveSong: (song: TodaySongData) => Promise<void>;
  hasPendingSidebarNotice: boolean;
  seenFeatures: string[];
  markFeatureAsSeen: (key: string) => Promise<void>;
  isFeatureNew: (key: string, defaultBadge?: string) => boolean;
}

const CoupleFeaturesContext = createContext<CoupleFeaturesContextType>({
  isSidebarOpen: false,
  openSidebar: () => {},
  closeSidebar: () => {},
  toggleSidebar: () => {},
  featureStack: [],
  activeFeature: null,
  canGoBackFeature: false,
  openFeature: () => {},
  goBackFeature: () => {},
  closeFeature: () => {},
  homeState: DEFAULT_HOME_STATE,
  refreshHomeState: async () => {},
  saveSong: async () => {},
  hasPendingSidebarNotice: false,
  seenFeatures: [],
  markFeatureAsSeen: async () => {},
  isFeatureNew: () => false,
});

export const useCoupleFeatures = () => useContext(CoupleFeaturesContext);

export const CoupleFeaturesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useProfile();
  const activeProfile: UserProfile = profile || 'Karla';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [hasPendingSidebarNotice, setHasPendingSidebarNotice] = useState(false);
  const [featureStack, setFeatureStack] = useState<CoupleFeatureKey[]>([]);
  const [homeState, setHomeState] = useState<HomeState>(DEFAULT_HOME_STATE);
  const [seenFeatures, setSeenFeatures] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const checkSidebarPending = async () => {
      try {
        const todayStr = toLocalDateString(new Date());
        const [answers, coupons] = await Promise.all([
          fetchDailyAnswers(false),
          getCachedCoupons(),
        ]);
        if (!active) return;
        const answeredToday = answers.some(
          (r) =>
            toLocalDateString(r.question_date) === todayStr &&
            r.profile === activeProfile &&
            Boolean(r.answer),
        );
        const hasUnusedCoupon = coupons.some(
          (c) => c.recipient === activeProfile && !c.is_redeemed,
        );
        setHasPendingSidebarNotice(!answeredToday || hasUnusedCoupon);
      } catch {
        // Ignorar errores de caché
      }
    };

    void checkSidebarPending();
    const unsubAnswers = subscribeDailyAnswers(() => void checkSidebarPending());
    const unsubCoupons = subscribeCoupons(() => void checkSidebarPending());
    return () => {
      active = false;
      unsubAnswers();
      unsubCoupons();
    };
  }, [activeProfile]);

  const SEEN_FEATURES_STORAGE_KEY = `@kmrg_seen_sidebar_features_${activeProfile}`;

  useEffect(() => {
    let isMounted = true;
    void AsyncStorage.getItem(SEEN_FEATURES_STORAGE_KEY).then((stored) => {
      if (stored && isMounted) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setSeenFeatures(parsed);
          }
        } catch {}
      }
    });
    return () => {
      isMounted = false;
    };
  }, [SEEN_FEATURES_STORAGE_KEY]);

  const markFeatureAsSeen = useCallback(
    async (key: string) => {
      setSeenFeatures((prev) => {
        if (prev.includes(key)) return prev;
        const next = [...prev, key];
        void AsyncStorage.setItem(SEEN_FEATURES_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    },
    [SEEN_FEATURES_STORAGE_KEY],
  );

  const isFeatureNew = useCallback(
    (key: string, defaultBadge?: string) => {
      if (defaultBadge !== 'Nuevo') return false;
      return !seenFeatures.includes(key);
    },
    [seenFeatures],
  );

  const refreshHomeState = useCallback(async () => {
    try {
      const data = await getHomeState();
      if (data) {
        setHomeState(data);
      }
    } catch {
      // Ignorar error de carga local
    }
  }, []);

  useEffect(() => {
    void refreshHomeState();
    const unsub = subscribeHomeState((s) => {
      setHomeState(s);
    });
    return () => {
      unsub();
    };
  }, [refreshHomeState]);

  const openSidebar = useCallback(() => {
    void refreshHomeState();
    setIsSidebarOpen(true);
  }, [refreshHomeState]);

  const closeSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const featureOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (featureOpenTimerRef.current) {
        clearTimeout(featureOpenTimerRef.current);
      }
    };
  }, []);

  const openFeature = useCallback(
    (key: CoupleFeatureKey) => {
      void markFeatureAsSeen(key);
      if (featureOpenTimerRef.current) {
        clearTimeout(featureOpenTimerRef.current);
        featureOpenTimerRef.current = null;
      }

      if (isSidebarOpen) {
        setIsSidebarOpen(false);
        // Pequeño delay solo si el drawer estaba abierto, para suavizar el cierre
        featureOpenTimerRef.current = setTimeout(() => {
          featureOpenTimerRef.current = null;
          setFeatureStack((prev) => pushFeatureToStack(prev, key));
        }, 160);
      } else {
        // Apertura inmediata sin delay cuando ya se navega desde otra pantalla/feature
        setFeatureStack((prev) => pushFeatureToStack(prev, key));
      }
    },
    [markFeatureAsSeen, isSidebarOpen],
  );

  const goBackFeature = useCallback(() => {
    if (featureOpenTimerRef.current) {
      clearTimeout(featureOpenTimerRef.current);
      featureOpenTimerRef.current = null;
    }
    setFeatureStack((prev) => popFeatureFromStack(prev));
  }, []);

  const closeFeature = useCallback(() => {
    if (featureOpenTimerRef.current) {
      clearTimeout(featureOpenTimerRef.current);
      featureOpenTimerRef.current = null;
    }
    setFeatureStack([]);
  }, []);

  const saveSong = useCallback(
    async (newSong: TodaySongData) => {
      let nextHomeSnapshot: HomeState | null = null;
      setHomeState((prev) => {
        nextHomeSnapshot = {
          ...prev,
          todaySong: newSong,
        };
        return nextHomeSnapshot;
      });
      if (nextHomeSnapshot) {
        await saveHomeState(activeProfile, nextHomeSnapshot);
      }
    },
    [activeProfile],
  );

  const activeFeature = getActiveFeatureFromStack(featureStack);
  const canGoBackFeature = canGoBackInFeatureStack(featureStack);

  const contextValue = useMemo<CoupleFeaturesContextType>(
    () => ({
      isSidebarOpen,
      openSidebar,
      closeSidebar,
      toggleSidebar,
      featureStack,
      activeFeature,
      canGoBackFeature,
      openFeature,
      goBackFeature,
      closeFeature,
      homeState,
      refreshHomeState,
      saveSong,
      hasPendingSidebarNotice,
      seenFeatures,
      markFeatureAsSeen,
      isFeatureNew,
    }),
    [
      isSidebarOpen,
      openSidebar,
      closeSidebar,
      toggleSidebar,
      featureStack,
      activeFeature,
      canGoBackFeature,
      openFeature,
      goBackFeature,
      closeFeature,
      homeState,
      refreshHomeState,
      saveSong,
      hasPendingSidebarNotice,
      seenFeatures,
      markFeatureAsSeen,
      isFeatureNew,
    ],
  );

  return (
    <CoupleFeaturesContext.Provider value={contextValue}>
      {children}
    </CoupleFeaturesContext.Provider>
  );
};
