import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../components/ui/Icon';
import { GlassSurface } from '../components/ui/GlassSurface';
import { useReducedMotion } from '../components/ui/Kit';
import { useTheme } from '../contexts/ThemeContext';
import { FONT_FAMILY, RADII, SPACE, elevation } from '../theme/designSystem';
import { DURATIONS, SPRINGS } from '../theme/motion';
import { triggerLightTap } from '../utils/haptics';

interface TabIndicators {
  hasUnreadToday: boolean;
  hasMyGameTurn: boolean;
}

interface GlassTabBarProps extends BottomTabBarProps {
  indicators: TabIndicators;
}

const ROUTE_META: Record<
  string,
  {
    label: string;
    activeIcon: string;
    inactiveIcon: string;
    hint: string;
  }
> = {
  Hoy: {
    label: 'Hoy',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
    hint: 'Nuestro rincón de hoy',
  },
  Cine: {
    label: 'Cine',
    activeIcon: 'film',
    inactiveIcon: 'film-outline',
    hint: 'Películas y lista de sueños',
  },
  Escribir: {
    label: 'Escribir',
    activeIcon: 'pencil',
    inactiveIcon: 'pencil',
    hint: 'Redactar una carta para tu pareja',
  },
  Juegos: {
    label: 'Juegos',
    activeIcon: 'game-controller',
    inactiveIcon: 'game-controller-outline',
    hint: 'Minijuegos de pareja',
  },
  Nosotros: {
    label: 'Nosotros',
    activeIcon: 'heart',
    inactiveIcon: 'heart-outline',
    hint: 'Álbum de fotos y calendario',
  },
};

export const GlassTabBar: React.FC<GlassTabBarProps> = ({
  state,
  navigation,
  indicators,
}) => {
  const { colors, primaryColor } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const bottomInset = Math.max(insets.bottom, 0);

  const [rowWidth, setRowWidth] = useState(0);
  const routeCount = Math.max(state.routes.length, 1);
  const tabWidth = rowWidth > 0 ? rowWidth / routeCount : 0;

  const activeRouteName = state.routes[state.index]?.name;
  const isCenterFocused = activeRouteName === 'Escribir';

  const pillX = useSharedValue(0);
  const pillOpacity = useSharedValue(isCenterFocused ? 0 : 1);
  const writeScale = useSharedValue(isCenterFocused ? 1.07 : 1);

  useEffect(() => {
    if (tabWidth > 0) {
      const targetX = state.index * tabWidth;
      pillX.value = reducedMotion ? targetX : withSpring(targetX, SPRINGS.snappy);
    }
    const targetOpacity = isCenterFocused ? 0 : 1;
    pillOpacity.value = reducedMotion
      ? targetOpacity
      : withTiming(targetOpacity, { duration: DURATIONS.fast });
    const targetScale = isCenterFocused ? 1.07 : 1;
    writeScale.value = reducedMotion
      ? targetScale
      : withSpring(targetScale, SPRINGS.snappy);
  }, [state.index, tabWidth, isCenterFocused, reducedMotion, pillX, pillOpacity, writeScale]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    transform: [{ translateX: pillX.value }],
  }));

  const writeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: writeScale.value }],
  }));

  const pillInnerWidth = Math.min(54, Math.max(44, tabWidth - 18));

  return (
    <GlassSurface
      intensity={55}
      style={[
        styles.bar,
        {
          borderTopColor: colors.hairline,
          height: 64 + bottomInset,
          paddingBottom: bottomInset > 0 ? bottomInset : 8,
          boxShadow: colors.isDark
            ? '0px -4px 18px rgba(0, 0, 0, 0.35)'
            : '0px -4px 16px rgba(28, 20, 18, 0.06)',
        },
      ]}
    >
      <View
        style={styles.row}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - rowWidth) > 1) setRowWidth(w);
        }}
      >
        {tabWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingSlot,
              { width: tabWidth },
              pillStyle,
            ]}
          >
            <View
              style={[
                styles.slidingPill,
                {
                  width: pillInnerWidth,
                  backgroundColor: colors.accentSoft,
                },
              ]}
            />
          </Animated.View>
        ) : null}

        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = ROUTE_META[route.name] || {
            label: route.name,
            activeIcon: 'ellipse',
            inactiveIcon: 'ellipse-outline',
            hint: route.name,
          };

          const isHoyUnread = route.name === 'Hoy' && indicators.hasUnreadToday;
          const isGameTurn = route.name === 'Juegos' && indicators.hasMyGameTurn;

          const accessibilityLabel =
            route.name === 'Hoy' && isHoyUnread
              ? 'Hoy, carta nueva sin leer'
              : route.name === 'Juegos' && isGameTurn
                ? 'Juegos, es tu turno'
                : route.name === 'Cine'
                  ? 'Cine y Planes'
                  : meta.label;

          const onPress = () => {
            triggerLightTap();
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const iconColor = isFocused ? primaryColor : colors.textMuted;

          if (route.name === 'Escribir') {
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                onLongPress={onLongPress}
                accessibilityRole="tab"
                accessibilityLabel={accessibilityLabel}
                accessibilityHint={meta.hint}
                accessibilityState={{ selected: isFocused }}
                style={[
                  styles.tabItem,
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
                ]}
              >
                <Animated.View style={[styles.writeWrap, writeStyle]}>
                  <View
                    style={[
                      styles.writeHalo,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isFocused ? `${primaryColor}55` : colors.hairline,
                      },
                    ]}
                  >
                    <LinearGradient
                      colors={[primaryColor, colors.primaryDark]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.writeCircle, elevation(2, colors)]}
                    >
                      <Ionicons name="pencil" size={20} color={colors.primaryOn} />
                    </LinearGradient>
                  </View>
                </Animated.View>
                <Text
                  style={[
                    styles.label,
                    {
                      color: isFocused ? primaryColor : colors.textMuted,
                      fontFamily: isFocused ? FONT_FAMILY.sansSemi : FONT_FAMILY.sansMedium,
                    },
                  ]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                >
                  {meta.label}
                </Text>
              </Pressable>
            );
          }

          const showDot = (isHoyUnread || isGameTurn) && !isFocused;
          const dotColor = isGameTurn ? colors.success : primaryColor;

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityLabel={accessibilityLabel}
              accessibilityHint={meta.hint}
              accessibilityState={{ selected: isFocused }}
              style={[
                styles.tabItem,
                Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
              ]}
            >
              <View style={styles.iconBox}>
                <Ionicons
                  name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                  size={22}
                  color={iconColor}
                />
                {showDot ? (
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor: dotColor,
                        borderColor: colors.surface,
                      },
                    ]}
                  />
                ) : null}
              </View>
              <Text
                style={[
                  styles.label,
                  {
                    color: iconColor,
                    fontFamily: isFocused ? FONT_FAMILY.sansSemi : FONT_FAMILY.sansMedium,
                  },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: SPACE[2],
    paddingHorizontal: 6,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  slidingSlot: {
    position: 'absolute',
    top: 2,
    left: 0,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slidingPill: {
    height: 32,
    borderRadius: RADII.pill,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: 2,
  },
  iconBox: {
    height: 32,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dot: {
    position: 'absolute',
    top: 3,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    marginTop: 2,
    letterSpacing: 0.1,
  },
  writeWrap: {
    marginTop: Platform.OS === 'web' ? -10 : -14,
    marginBottom: 1,
  },
  writeHalo: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  writeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
