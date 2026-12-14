import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { PartnerProfileInfo, UserProfile } from '../types';
import { supabase } from '../config/supabase';
import {
  getCurrentProfile,
  setCurrentProfile as persistProfile,
  resetCurrentProfile as clearProfile,
} from '../services/StorageService';
import { getHomeState, resetSyncTransportState, saveHomeState } from '../services/CoupleSyncService';
import { SupabaseMediaService } from '../services/SupabaseMediaService';
import {
  subscribeRealtimeCoupleStates,
  subscribeRealtimeInteractions,
  teardownRealtimeHub,
} from '../services/RealtimeHub';
import {
  clearCachedCoupleIdMemory,
  hasActiveSupabaseAuthSession,
  isSupabaseAuthEnabled,
  signOutCoupleSupabaseAuth,
} from '../services/SupabaseAuthService';
import { unregisterPushToken } from '../services/feature/pushTokenService';
import { resetFeatureStoreMemoryCache } from '../services/feature/featureStore';
import { syncWidgetData } from '../services/WidgetSyncService';
import { DEFAULT_WIDGET_DATA } from '../widgets/types';
import { APP_LOCK_ENABLED_KEY, APP_LOCK_GRACE_KEY } from '../services/feature/appLockService';

const PARTNER_PROFILES_STORAGE_KEY = '@kmrg_partner_profiles_v1';

export type PartnerProfilesMap = {
  Karla: PartnerProfileInfo;
  Javier: PartnerProfileInfo;
};

const DEFAULT_PARTNER_PROFILES: PartnerProfilesMap = {
  Karla: { id: 'Karla', displayName: 'Karlita', avatarUri: null, updatedAt: '1970-01-01T00:00:00.000Z' },
  Javier: { id: 'Javier', displayName: 'Javier', avatarUri: null, updatedAt: '1970-01-01T00:00:00.000Z' },
};

interface ProfileContextType {
  profile: UserProfile | null;
  isLoading: boolean;
  partnerProfiles: PartnerProfilesMap;
  setProfile: (p: UserProfile) => Promise<void>;
  logout: () => Promise<void>;
  getDisplayName: (role?: UserProfile | null) => string;
  getAvatarUri: (role?: UserProfile | null) => string | null;
  updatePartnerProfile: (
    role: UserProfile,
    updates: { displayName?: string; avatarUri?: string | null }
  ) => Promise<void>;
  saveProfileSettings: (params: {
    myRole: UserProfile;
    myDisplayName: string;
    myAvatarUri?: string | null;
    partnerRole?: UserProfile;
    partnerDisplayName?: string;
  }) => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType>({
  profile: null,
  isLoading: true,
  partnerProfiles: DEFAULT_PARTNER_PROFILES,
  setProfile: async () => {},
  logout: async () => {},
  getDisplayName: (role) => (role === 'Javier' ? 'Javier' : 'Karlita'),
  getAvatarUri: () => null,
  updatePartnerProfile: async () => {},
  saveProfileSettings: async () => {},
});

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfileState] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [partnerProfiles, setPartnerProfiles] =
    useState<PartnerProfilesMap>(DEFAULT_PARTNER_PROFILES);

  const loadPartnerProfiles = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(PARTNER_PROFILES_STORAGE_KEY);
      let localMap = DEFAULT_PARTNER_PROFILES;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PartnerProfilesMap>;
        localMap = {
          Karla: {
            id: 'Karla',
            displayName: parsed.Karla?.displayName?.trim() || 'Karlita',
            avatarUri: parsed.Karla?.avatarUri || null,
            updatedAt: parsed.Karla?.updatedAt || '1970-01-01T00:00:00.000Z',
          },
          Javier: {
            id: 'Javier',
            displayName: parsed.Javier?.displayName?.trim() || 'Javier',
            avatarUri: parsed.Javier?.avatarUri || null,
            updatedAt: parsed.Javier?.updatedAt || '1970-01-01T00:00:00.000Z',
          },
        };
      }
      const home = await getHomeState();
      if (home.partnerProfiles) {
        const karlaRemoteTime = new Date(home.partnerProfiles.Karla?.updatedAt || 0).getTime();
        const karlaLocalTime = new Date(localMap.Karla?.updatedAt || 0).getTime();
        const javierRemoteTime = new Date(home.partnerProfiles.Javier?.updatedAt || 0).getTime();
        const javierLocalTime = new Date(localMap.Javier?.updatedAt || 0).getTime();

        const pickKarla =
          karlaRemoteTime >= karlaLocalTime ? home.partnerProfiles.Karla : localMap.Karla;
        const pickJavier =
          javierRemoteTime >= javierLocalTime ? home.partnerProfiles.Javier : localMap.Javier;

        localMap = {
          Karla: {
            id: 'Karla',
            displayName:
              pickKarla?.displayName?.trim() || localMap.Karla.displayName || 'Karlita',
            avatarUri: pickKarla?.avatarUri ?? localMap.Karla.avatarUri ?? null,
            updatedAt:
              pickKarla?.updatedAt || localMap.Karla.updatedAt || '1970-01-01T00:00:00.000Z',
          },
          Javier: {
            id: 'Javier',
            displayName:
              pickJavier?.displayName?.trim() || localMap.Javier.displayName || 'Javier',
            avatarUri: pickJavier?.avatarUri ?? localMap.Javier.avatarUri ?? null,
            updatedAt:
              pickJavier?.updatedAt || localMap.Javier.updatedAt || '1970-01-01T00:00:00.000Z',
          },
        };
      }
      setPartnerProfiles(localMap);
      await AsyncStorage.setItem(PARTNER_PROFILES_STORAGE_KEY, JSON.stringify(localMap));
    } catch {
      // Fallback to defaults
    }
  }, []);

  useEffect(() => {
    Promise.all([
      getCurrentProfile(),
      hasActiveSupabaseAuthSession(),
      loadPartnerProfiles(),
    ])
      .then(([savedProfile, hasSession]) => {
        if (isSupabaseAuthEnabled() && !hasSession) {
          setProfileState(null);
        } else {
          setProfileState(savedProfile);
        }
      })
      .finally(() => setIsLoading(false));

    const unsubInteractions = subscribeRealtimeInteractions((row) => {
      if (row.type === 'sync_home_state') {
        void loadPartnerProfiles();
      }
    });
    const unsubCoupleStates = subscribeRealtimeCoupleStates((row) => {
      if (row.state_key === 'sync_home_state') {
        void loadPartnerProfiles();
      }
    });

    const authSub = isSupabaseAuthEnabled()
      ? supabase.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') {
            clearCachedCoupleIdMemory();
            teardownRealtimeHub();
            setProfileState(null);
          }
        })
      : null;

    return () => {
      unsubInteractions();
      unsubCoupleStates();
      authSub?.data?.subscription?.unsubscribe();
    };
  }, [loadPartnerProfiles]);

  const setProfile = useCallback(async (p: UserProfile) => {
    await persistProfile(p);
    setProfileState(p);
  }, []);

  const logout = useCallback(async () => {
    const activeProfile = profile;
    // 1. Revocar token push en BD mientras el JWT aún es válido
    try {
      await unregisterPushToken(activeProfile);
    } catch {
      // Continuar logout
    }

    // 2. Desconectar Realtime y cerrar sesión Auth
    teardownRealtimeHub();
    if (isSupabaseAuthEnabled()) {
      await signOutCoupleSupabaseAuth();
    }
    clearCachedCoupleIdMemory();

    // 3. Cancelar notificaciones locales programadas
    try {
      if (typeof Notifications.cancelAllScheduledNotificationsAsync === 'function') {
        await Notifications.cancelAllScheduledNotificationsAsync();
      }
    } catch {
      // Ignorar en entornos sin soporte nativo
    }

    // 4. Purgar cachés locales y colas offline de la pareja anterior (preservando solo ajustes de bloqueo)
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const preservedKeys = new Set<string>([APP_LOCK_ENABLED_KEY, APP_LOCK_GRACE_KEY]);
      const keysToRemove = allKeys.filter(
        (k) => (k.startsWith('@kmrg') || k.startsWith('kmrg')) && !preservedKeys.has(k),
      );
      if (keysToRemove.length > 0) {
        await AsyncStorage.multiRemove(keysToRemove);
      }
    } catch {
      // Continuar limpieza
    }

    // 5. Resetear cachés en memoria, widget Android y estado React
    resetSyncTransportState();
    resetFeatureStoreMemoryCache();
    try {
      await syncWidgetData(DEFAULT_WIDGET_DATA);
    } catch {
      // Ignorar si no hay widget
    }
    await clearProfile();
    setPartnerProfiles(DEFAULT_PARTNER_PROFILES);
    setProfileState(null);
  }, [profile]);

  const getDisplayName = useCallback(
    (role?: UserProfile | null): string => {
      const target = role || profile || 'Karla';
      return (
        partnerProfiles[target]?.displayName?.trim() ||
        (target === 'Karla' ? 'Karlita' : 'Javier')
      );
    },
    [partnerProfiles, profile]
  );

  const getAvatarUri = useCallback(
    (role?: UserProfile | null): string | null => {
      const target = role || profile || 'Karla';
      return partnerProfiles[target]?.avatarUri || null;
    },
    [partnerProfiles, profile]
  );

  const saveProfileSettings = useCallback(
    async (params: {
      myRole: UserProfile;
      myDisplayName: string;
      myAvatarUri?: string | null;
      partnerRole?: UserProfile;
      partnerDisplayName?: string;
    }) => {
      const { myRole, myDisplayName, myAvatarUri, partnerRole, partnerDisplayName } = params;

      // 1. Si se seleccionó una foto nueva (base64 o file://), subir a Supabase Storage
      let finalAvatar = myAvatarUri;
      if (myAvatarUri && (myAvatarUri.startsWith('data:image/') || myAvatarUri.startsWith('file://'))) {
        try {
          finalAvatar = await SupabaseMediaService.uploadPhoto(myAvatarUri, 'avatars');
        } catch (uploadErr) {
          console.warn('[ProfileContext] Error subiendo avatar a Supabase Storage:', uploadErr);
        }
      }

      // 2. Obtener el estado remoto más fresco de Supabase
      const home = await getHomeState();
      let baseMap: PartnerProfilesMap = { ...partnerProfiles };
      try {
        const raw = await AsyncStorage.getItem(PARTNER_PROFILES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PartnerProfilesMap>;
          baseMap = {
            Karla: {
              id: 'Karla',
              displayName: parsed.Karla?.displayName?.trim() || baseMap.Karla.displayName || 'Karlita',
              avatarUri: parsed.Karla?.avatarUri ?? baseMap.Karla.avatarUri ?? null,
              updatedAt: parsed.Karla?.updatedAt || baseMap.Karla.updatedAt,
            },
            Javier: {
              id: 'Javier',
              displayName: parsed.Javier?.displayName?.trim() || baseMap.Javier.displayName || 'Javier',
              avatarUri: parsed.Javier?.avatarUri ?? baseMap.Javier.avatarUri ?? null,
              updatedAt: parsed.Javier?.updatedAt || baseMap.Javier.updatedAt,
            },
          };
        }
      } catch {}

      const myFallback = myRole === 'Karla' ? 'Karlita' : 'Javier';
      const actualPartnerRole: UserProfile =
        partnerRole || (myRole === 'Karla' ? 'Javier' : 'Karla');
      const partnerFallback = actualPartnerRole === 'Karla' ? 'Karlita' : 'Javier';

      // 3. Determinar el perfil del compañero según la fuente MÁS RECIENTE
      const partnerRemote = home.partnerProfiles?.[actualPartnerRole];
      const partnerLocal = baseMap[actualPartnerRole];
      const partnerRemoteTime = new Date(partnerRemote?.updatedAt || 0).getTime();
      const partnerLocalTime = new Date(partnerLocal?.updatedAt || 0).getTime();

      const latestPartner =
        partnerRemoteTime >= partnerLocalTime && partnerRemote
          ? partnerRemote
          : partnerLocal;

      // EL AVATAR DEL COMPAÑERO NUNCA SE MODIFICA AL GUARDAR MI PROPIO PERFIL
      const partnerAvatarToKeep = latestPartner?.avatarUri ?? null;
      const partnerNameToKeep =
        partnerDisplayName && partnerDisplayName.trim()
          ? partnerDisplayName.trim()
          : (latestPartner?.displayName || partnerFallback);

      const now = new Date().toISOString();

      const updatedMap: PartnerProfilesMap = {
        [myRole]: {
          id: myRole,
          displayName: myDisplayName.trim() || myFallback,
          avatarUri:
            finalAvatar !== undefined
              ? finalAvatar
              : (baseMap[myRole]?.avatarUri ?? null),
          updatedAt: now,
        },
        [actualPartnerRole]: {
          id: actualPartnerRole,
          displayName: partnerNameToKeep,
          avatarUri: partnerAvatarToKeep,
          updatedAt: latestPartner?.updatedAt || now,
        },
      } as PartnerProfilesMap;

      setPartnerProfiles(updatedMap);
      await AsyncStorage.setItem(PARTNER_PROFILES_STORAGE_KEY, JSON.stringify(updatedMap));

      try {
        await saveHomeState(myRole, {
          ...home,
          partnerProfiles: updatedMap,
        });
      } catch (err) {
        console.warn('[ProfileContext] Error sincronizando con Supabase:', err);
      }
    },
    [partnerProfiles]
  );

  const updatePartnerProfile = useCallback(
    async (
      role: UserProfile,
      updates: { displayName?: string; avatarUri?: string | null }
    ) => {
      await saveProfileSettings({
        myRole: role,
        myDisplayName: updates.displayName ?? partnerProfiles[role]?.displayName ?? '',
        myAvatarUri: updates.avatarUri,
      });
    },
    [partnerProfiles, saveProfileSettings]
  );

  const contextValue = useMemo<ProfileContextType>(
    () => ({
      profile,
      isLoading,
      partnerProfiles,
      setProfile,
      logout,
      getDisplayName,
      getAvatarUri,
      updatePartnerProfile,
      saveProfileSettings,
    }),
    [
      profile,
      isLoading,
      partnerProfiles,
      setProfile,
      logout,
      getDisplayName,
      getAvatarUri,
      updatePartnerProfile,
      saveProfileSettings,
    ]
  );

  return (
    <ProfileContext.Provider value={contextValue}>
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => useContext(ProfileContext);
