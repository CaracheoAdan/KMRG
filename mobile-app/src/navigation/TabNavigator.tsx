import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Keyboard, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator, BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../components/ui/Icon';
import { RootTabParamList } from '../types';
import { TodayScreen } from '../screens/TodayScreen';
import { MoviesScreen } from '../screens/MoviesScreen';
import { WriteScreen } from '../screens/WriteScreen';
import { GamesScreen } from '../screens/GamesScreen';
import { MemoriesScreen } from '../screens/MemoriesScreen';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeBackdrop } from '../components/ThemeBackdrop';
import { useProfile } from '../contexts/ProfileContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getTodayMessage, subscribeMessagesCache } from '../services/StorageService';
import { getGamesState, subscribeGamesState } from '../services/CoupleSyncService';
import {
  computeHasMyTurnInGames,
  computeHasUnreadTodayLetter,
} from '../services/feature/tabIndicatorsLogic';
import { triggerLightTap } from '../utils/haptics';

const Tab = createBottomTabNavigator<RootTabParamList>();

const createAccessibleTabButton = (label: string, hint: string) => {
  return (props: BottomTabBarButtonProps) => (
    <TouchableOpacity
      onPress={(e) => {
        triggerLightTap();
        props.onPress?.(e as any);
      }}
      onLongPress={(e) => props.onLongPress?.(e as any)}
      style={props.style as any}
      activeOpacity={0.8}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={props.accessibilityState}
    >
      {props.children}
    </TouchableOpacity>
  );
};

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

  const hoyTabButton = useMemo(
    () =>
      createAccessibleTabButton(
        hasUnreadToday ? 'Hoy, carta nueva sin leer' : 'Hoy',
        'Nuestro rincón de hoy',
      ),
    [hasUnreadToday],
  );
  const cineTabButton = useMemo(
    () => createAccessibleTabButton('Cine y Planes', 'Películas y lista de sueños'),
    [],
  );
  const escribirTabButton = useMemo(
    () => createAccessibleTabButton('Escribir', 'Redactar una carta para tu pareja'),
    [],
  );
  const juegosTabButton = useMemo(
    () =>
      createAccessibleTabButton(
        hasMyGameTurn ? 'Juegos, es tu turno' : 'Juegos',
        'Minijuegos de pareja',
      ),
    [hasMyGameTurn],
  );
  const nosotrosTabButton = useMemo(
    () => createAccessibleTabButton('Nosotros', 'Álbum de fotos y calendario'),
    [],
  );

  const bottomInset = Math.max(insets.bottom, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ThemeBackdrop />
      <Tab.Navigator
        safeAreaInsets={{ bottom: bottomInset }}
        tabBar={isKeyboardVisible ? () => null : undefined}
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
          tabBarStyle: isKeyboardVisible
            ? { display: 'none', height: 0, overflow: 'hidden' }
            : [
                styles.tabBar,
                {
                  backgroundColor: colors.surface,
                  borderTopColor: colors.border,
                  borderBottomWidth: 0,
                  borderLeftWidth: 0,
                  borderRightWidth: 0,
                  shadowColor: colors.shadow,
                  height: 68 + bottomInset,
                  paddingBottom: bottomInset > 0 ? bottomInset + 6 : 10,
                  marginBottom: 0,
                },
              ],
          animation: 'fade',
          tabBarLabelStyle: styles.tabBarLabel,
          tabBarItemStyle: styles.tabBarItem,
        }}
      >
      <Tab.Screen
        name="Hoy"
        component={TodayScreen as any}
        options={{
          tabBarLabel: 'Hoy',
          tabBarButton: hoyTabButton as any,
          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconContainer,
                focused && [styles.activeIconContainer, { backgroundColor: `${primaryColor}16` }],
              ]}
            >
              <Ionicons
                name={focused ? 'home' : 'home-outline'}
                size={20}
                color={color}
              />
              {hasUnreadToday && !focused ? (
                <View
                  style={[
                    styles.subtleDot,
                    { backgroundColor: primaryColor, borderColor: colors.surface },
                  ]}
                />
              ) : null}
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Cine"
        component={MoviesScreen as any}
        options={{
          tabBarLabel: 'Cine',
          tabBarButton: cineTabButton as any,
          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconContainer,
                focused && [styles.activeIconContainer, { backgroundColor: `${primaryColor}16` }],
              ]}
            >
              <Ionicons
                name={focused ? 'film' : 'film-outline'}
                size={20}
                color={color}
              />
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Escribir"
        component={WriteScreen as any}
        options={{
          tabBarLabel: 'Escribir',
          tabBarButton: escribirTabButton as any,
          tabBarIcon: ({ focused }) => (
            <View
              style={[
                styles.writeIconHalo,
                { backgroundColor: colors.surface, borderColor: focused ? `${primaryColor}55` : colors.border },
              ]}
            >
              <LinearGradient
                colors={[primaryColor, colors.primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.writeIconCircle,
                  { shadowColor: primaryColor },
                  focused && { transform: [{ scale: 1.08 }] },
                ]}
              >
                <Ionicons name="pencil" size={18} color={colors.primaryOn} />
              </LinearGradient>
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Juegos"
        component={GamesScreen as any}
        options={{
          tabBarLabel: 'Juegos',
          tabBarButton: juegosTabButton as any,
          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconContainer,
                focused && [styles.activeIconContainer, { backgroundColor: `${primaryColor}16` }],
              ]}
            >
              <Ionicons
                name={focused ? 'game-controller' : 'game-controller-outline'}
                size={20}
                color={color}
              />
              {hasMyGameTurn && !focused ? (
                <View
                  style={[
                    styles.subtleDot,
                    { backgroundColor: '#10b981', borderColor: colors.surface },
                  ]}
                />
              ) : null}
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Nosotros"
        component={MemoriesScreen as any}
        options={{
          tabBarLabel: 'Nosotros',
          tabBarButton: nosotrosTabButton as any,
          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconContainer,
                focused && [styles.activeIconContainer, { backgroundColor: `${primaryColor}16` }],
              ]}
            >
              <Ionicons
                name={focused ? 'heart' : 'heart-outline'}
                size={20}
                color={color}
              />
            </View>
          ),
        }}
      />
      </Tab.Navigator>
    </View>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 8,
    paddingHorizontal: 6,
    elevation: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  tabBarItem: {
    paddingVertical: 2,
  },
  tabBarLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    marginTop: 3,
    paddingBottom: 2,
    letterSpacing: 0.2,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    position: 'relative',
  },
  subtleDot: {
    position: 'absolute',
    top: 2,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  activeIconContainer: {
    transform: [{ scale: 1.05 }],
  },
  writeIconHalo: {
    marginTop: Platform.OS === 'web' ? -6 : -10,
    padding: 3,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  writeIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
});
