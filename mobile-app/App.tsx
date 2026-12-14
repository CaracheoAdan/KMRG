import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  AppState,
  AppStateStatus,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import {
  Fraunces_400Regular_Italic,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  NavigationContainer,
  DefaultTheme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TabNavigator } from './src/navigation/TabNavigator';
import type { RootTabParamList } from './src/types';
import { WelcomeAuthScreen } from './src/screens/WelcomeAuthScreen';
import { ProfileProvider, useProfile } from './src/contexts/ProfileContext';
import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';
import { ThemeSelectorModal } from './src/components/ThemeSelectorModal';
import { FeatureModalHost } from './src/components/features/FeatureModalHost';
import { CustomAlertProvider } from './src/components/CustomAlertModal';
import { syncSupabaseMessages, syncSupabaseMilestones } from './src/services/SupabaseService';
import {
  registerDevicePushToken,
  scheduleDailyMessage,
  startGlobalPartnerNotificationWatcher,
} from './src/services/NotificationService';
import {
  getHomeState,
  saveHomeState,
  getMoviesState,
  getSpecialPlacesState,
  getGamesState,
  flushCoupleSyncOutbox,
} from './src/services/CoupleSyncService';
import { AppLockGate } from './src/components/features/AppLockGate';
import { savePushToken } from './src/services/feature/pushTokenService';
import { preloadGameSounds } from './src/services/gameSoundService';
import {
  CoupleFeatureKey,
  CoupleFeaturesProvider,
  useCoupleFeatures,
} from './src/contexts/CoupleFeaturesContext';

const navigationRef = createNavigationContainerRef<RootTabParamList>();

const VALID_FEATURE_KEYS: CoupleFeatureKey[] = [
  'daily_question',
  'coupons',
  'date_roulette',
  'napkin_doodle',
  'first_times',
  'today_song',
  'quiz',
  'gratitude',
  'events',
  'important_dates',
  'savings',
  'security',
  'backup',
  'global_search',
  'pochito_achievements',
  'help_guide',
];

function MainNavigator() {
  const { profile, isLoading, setProfile } = useProfile();
  const { primaryColor, colors, isDark } = useTheme();
  const { openFeature } = useCoupleFeatures();

  useEffect(() => {
    preloadGameSounds();
  }, []);

  useEffect(() => {
    if (!profile) return;

    const navigateToTab = (tab: keyof RootTabParamList) => {
      if (navigationRef.isReady()) {
        navigationRef.navigate(tab);
      }
    };

    const handleDeepLinkPayload = (rawData?: Record<string, unknown> | null) => {
      if (!rawData) return;
      const feature = typeof rawData.feature === 'string' ? rawData.feature : '';
      if (VALID_FEATURE_KEYS.includes(feature as CoupleFeatureKey)) {
        setTimeout(() => openFeature(feature as CoupleFeatureKey), 300);
        return;
      }

      const type = String(rawData.type || '').toLowerCase();
      switch (type) {
        case 'daily_letter':
        case 'thinking_of_you':
        case 'on_this_day':
          navigateToTab('Hoy');
          break;
        case 'couple_event':
          setTimeout(() => openFeature('events'), 300);
          break;
        case 'important_date':
          setTimeout(() => openFeature('important_dates'), 300);
          break;
        case 'today_song':
          setTimeout(() => openFeature('today_song'), 300);
          break;
        case 'game_update':
        case 'game_turn':
          navigateToTab('Juegos');
          break;
        case 'movie_update':
          navigateToTab('Cine');
          break;
        default:
          break;
      }
    };

    const checkPendingWidgetFeature = async () => {
      try {
        const pending = await AsyncStorage.getItem('@kmrg_pending_widget_feature');
        if (pending) {
          await AsyncStorage.removeItem('@kmrg_pending_widget_feature');
          handleDeepLinkPayload({ feature: pending });
        }
      } catch {}
    };

    void checkPendingWidgetFeature();
    void flushCoupleSyncOutbox();

    const notifResponseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data as
        | Record<string, unknown>
        | undefined;
      handleDeepLinkPayload(data);
    });

    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        void checkPendingWidgetFeature();
        void flushCoupleSyncOutbox();
      }
    });

    return () => {
      notifResponseSub.remove();
      sub.remove();
    };
  }, [profile, openFeature]);

  useEffect(() => {
    if (!profile) return;
    const stopWatcher = startGlobalPartnerNotificationWatcher(profile);

    // 1. Priorizar lo visible en Hoy para arranque rápido sin saturar el hilo JS
    void Promise.all([
      syncSupabaseMessages(profile),
      getHomeState(),
    ]).then(async ([_, homeState]) => {
      void scheduleDailyMessage();
      try {
        const pushToken = await registerDevicePushToken();
        if (pushToken) {
          void savePushToken(profile, pushToken);
        }
        if (pushToken && homeState.pushTokens?.[profile] !== pushToken) {
          const nextHome = {
            ...homeState,
            pushTokens: {
              ...(homeState.pushTokens || {}),
              [profile]: pushToken,
            },
          };
          void saveHomeState(profile, nextHome);
        }
      } catch (e) {
        console.warn('[App] Error registrando push token:', e);
      }
    });

    // 2. Diferir sincronización secundaria de otras pestañas después del primer render interactivo
    const deferredTimer = setTimeout(() => {
      void Promise.all([
        syncSupabaseMilestones(),
        getMoviesState(),
        getSpecialPlacesState(),
        getGamesState(),
      ]);
    }, 700);

    return () => {
      clearTimeout(deferredTimer);
      stopWatcher();
    };
  }, [profile]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={primaryColor} />
      </View>
    );
  }

  if (!profile) {
    return (
      <WelcomeAuthScreen
        onAuthenticated={async (chosenProfile) => {
          await setProfile(chosenProfile);
        }}
      />
    );
  }

  const navTheme = {
    ...DefaultTheme,
    dark: isDark,
    colors: {
      ...DefaultTheme.colors,
      primary: primaryColor,
      background: 'transparent',
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: primaryColor,
    },
  };

  const linking = {
    prefixes: ['kmrg://'],
    config: {
      screens: {
        Hoy: 'hoy',
        Cine: 'cine',
        Escribir: 'escribir',
        Juegos: 'juegos',
        Nosotros: 'nosotros',
      },
    },
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <NavigationContainer ref={navigationRef} theme={navTheme} linking={linking}>
        <TabNavigator />
      </NavigationContainer>
    </View>
  );
}


class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: any }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  recoveryChannel: any = null;

  componentDidCatch(error: any, errorInfo: any) {
    console.error('[RootErrorBoundary] Error atrapado en raíz:', error, errorInfo);
    try {
      const { supabase } = require('./src/config/supabase');
      if (supabase && !this.recoveryChannel) {
        this.recoveryChannel = supabase
          .channel('kmrg-emergency-recovery')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'interactions' },
            (payload: any) => {
              const item = payload?.new;
              if (item && item.type === 'remote_emergency_reset') {
                void this.handleResetState();
              }
            }
          )
          .subscribe();
      }
    } catch (e) {
      console.warn('No se pudo suscribir canal de rescate:', e);
    }
  }

  componentWillUnmount() {
    if (this.recoveryChannel) {
      try {
        const { supabase } = require('./src/config/supabase');
        void supabase?.removeChannel(this.recoveryChannel);
      } catch {}
      this.recoveryChannel = null;
    }
  }

  handleResetState = async () => {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      const keysToClean = ['@kmrg_couple_home_state_v2', '@kmrg_couple_home_state_v1', 'kmrg_home_state_v1'];
      for (const key of keysToClean) {
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          parsed.nextEventTitle = '';
          parsed.nextEventDate = '';
          parsed.nextEventTime = '';
          await AsyncStorage.setItem(key, JSON.stringify(parsed));
        }
      }
    } catch (e) {
      console.warn('Error al limpiar estado en modo seguro:', e);
    }
    if (this.recoveryChannel) {
      try {
        const { supabase } = require('./src/config/supabase');
        void supabase?.removeChannel(this.recoveryChannel);
      } catch {}
      this.recoveryChannel = null;
    }
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#FAF7F2' }}>
          <View
            style={{
              width: 68,
              height: 68,
              borderRadius: 34,
              backgroundColor: 'rgba(194, 65, 91, 0.12)',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 16,
            }}
          >
            <Text style={{ fontSize: 28 }}>🕯️</Text>
          </View>
          <Text
            style={{
              fontSize: 24,
              fontFamily: 'Fraunces_700Bold',
              color: '#1C1714',
              marginBottom: 8,
              textAlign: 'center',
              letterSpacing: -0.4,
            }}
          >
            KMRG Amor
          </Text>
          <Text
            style={{
              fontSize: 15,
              lineHeight: 22,
              fontFamily: 'Inter_400Regular',
              color: '#5E544D',
              textAlign: 'center',
              marginBottom: 24,
              paddingHorizontal: 16,
              maxWidth: 320,
            }}
          >
            La sesión se ha protegido. Puedes reintentar o restaurar la pantalla de inicio en modo seguro.
          </Text>
          <View style={{ width: '100%', maxWidth: 280, gap: 12 }}>
            <TouchableOpacity
              onPress={() => this.setState({ hasError: false, error: null })}
              style={{
                backgroundColor: '#C2415B',
                paddingVertical: 14,
                borderRadius: 16,
                alignItems: 'center',
              }}
              activeOpacity={0.85}
            >
              <Text style={{ color: '#ffffff', fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>Reintentar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={this.handleResetState}
              style={{
                backgroundColor: '#F3EDE6',
                paddingVertical: 14,
                borderRadius: 16,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: 'rgba(28, 23, 20, 0.08)',
              }}
              activeOpacity={0.85}
            >
              <Text style={{ color: '#5E544D', fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>
                Restablecer Pantalla
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_400Regular_Italic,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAF7F2' }}>
        <ActivityIndicator size="large" color="#C2415B" />
      </View>
    );
  }

  return (
    <RootErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <ProfileProvider>
            <ThemeProvider>
              <CoupleFeaturesProvider>
                <CustomAlertProvider>
                  <AppLockGate>
                    <MainNavigator />
                    <FeatureModalHost />
                    <ThemeSelectorModal />
                  </AppLockGate>
                </CustomAlertProvider>
              </CoupleFeaturesProvider>
            </ThemeProvider>
          </ProfileProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </RootErrorBoundary>
  );
}
