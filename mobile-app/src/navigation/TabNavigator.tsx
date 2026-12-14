import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Keyboard, Platform, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootTabParamList } from '../types';
import { TodayScreen } from '../screens/TodayScreen';
import { MoviesScreen } from '../screens/MoviesScreen';
import { WriteScreen } from '../screens/WriteScreen';
import { GamesScreen } from '../screens/GamesScreen';
import { MemoriesScreen } from '../screens/MemoriesScreen';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeBackdrop } from '../components/ThemeBackdrop';
import { useProfile } from '../contexts/ProfileContext';
import { getTodayMessage, subscribeMessagesCache } from '../services/StorageService';
import { getGamesState, subscribeGamesState } from '../services/CoupleSyncService';
import {
  computeHasMyTurnInGames,
  computeHasUnreadTodayLetter,
} from '../services/feature/tabIndicatorsLogic';
import { GlassTabBar } from './GlassTabBar';

const Tab = createBottomTabNavigator<RootTabParamList>();

export const TabNavigator: React.FC = () => {
  const { primaryColor, colors } = useTheme();
  const { profile } = useProfile();
  const insets = useSafeAreaInsets();
  const activeProfile = profile || 'Karla';

  const [hasUnreadToday, setHasUnreadToday] = useState(false);
  const [hasMyGameTurn, setHasMyGameTurn] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const refreshIndicators = useCallback(async () => {
    try {
      const [todayMsg, games] = await Promise.all([
        getTodayMessage(activeProfile).catch(() => null),
        getGamesState().catch(() => null),
      ]);
      setHasUnreadToday(computeHasUnreadTodayLetter(todayMsg, activeProfile));
      setHasMyGameTurn(computeHasMyTurnInGames(games, activeProfile));
    } catch {
      // Ignorar errores silenciosos de indicadores
    }
  }, [activeProfile]);

  useEffect(() => {
    void refreshIndicators();

    // Reacción inmediata ante cambios en caché de cartas o estado de juegos (sin polling agresivo)
    const unsubMessages = subscribeMessagesCache(() => {
      void getTodayMessage(activeProfile)
        .then((todayMsg) => setHasUnreadToday(computeHasUnreadTodayLetter(todayMsg, activeProfile)))
        .catch(() => undefined);
    });
    const unsubGames = subscribeGamesState((games) => {
      setHasMyGameTurn(computeHasMyTurnInGames(games, activeProfile));
    });
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void refreshIndicators();
    });
    return () => {
      unsubMessages();
      unsubGames();
      sub.remove();
    };
  }, [activeProfile, refreshIndicators]);

  const bottomInset = Math.max(insets.bottom, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ThemeBackdrop />
      <Tab.Navigator
        safeAreaInsets={{ bottom: bottomInset }}
        tabBar={(props) =>
          isKeyboardVisible ? null : (
            <GlassTabBar
              {...props}
              indicators={{ hasUnreadToday, hasMyGameTurn }}
            />
          )
        }
        screenListeners={{
          state: () => {
            void refreshIndicators();
          },
        }}
        screenOptions={{
          headerShown: false,
          freezeOnBlur: true,
          tabBarHideOnKeyboard: true,
          sceneStyle: { backgroundColor: 'transparent' },
          tabBarActiveTintColor: primaryColor,
          tabBarInactiveTintColor: colors.textMuted,
          animation: 'fade',
        }}
      >
        <Tab.Screen name="Hoy" component={TodayScreen} options={{ tabBarLabel: 'Hoy' }} />
        <Tab.Screen name="Cine" component={MoviesScreen} options={{ tabBarLabel: 'Cine' }} />
        <Tab.Screen name="Escribir" component={WriteScreen} options={{ tabBarLabel: 'Escribir' }} />
        <Tab.Screen name="Juegos" component={GamesScreen} options={{ tabBarLabel: 'Juegos' }} />
        <Tab.Screen name="Nosotros" component={MemoriesScreen} options={{ tabBarLabel: 'Nosotros' }} />
      </Tab.Navigator>
    </View>
  );
};
