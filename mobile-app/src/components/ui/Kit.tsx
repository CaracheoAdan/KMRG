import React, { useCallback, useRef, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Pressable,
  StyleProp,
  ViewStyle,
  Platform,
  View,
  Text,
  StyleSheet,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './Icon';
import { useTheme } from '../../contexts/ThemeContext';
import {
  FONT_FAMILY,
  MIN_TOUCH,
  RADII,
  SPACE,
  SPACING,
  TYPE_SCALE,
  elevation,
} from '../../theme/designSystem';
import { DURATIONS, PRESS_SCALE, SPRINGS, STAGGER_MS } from '../../theme/motion';
import { triggerHeartbeatHaptic, triggerLightTap } from '../../utils/haptics';

let cachedReduceMotion: boolean | null = null;

/**
 * Hook accesible que respeta la preferencia del sistema "Reducir movimiento".
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(cachedReduceMotion ?? false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        cachedReduceMotion = Boolean(enabled);
        if (mounted) setReduced(Boolean(enabled));
      })
      .catch(() => undefined);

    const sub = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled: boolean) => {
        cachedReduceMotion = Boolean(enabled);
        if (mounted) setReduced(Boolean(enabled));
      },
    );

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

const OUTER_LAYOUT_KEYS = new Set([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'maxWidth',
  'minWidth',
  'alignSelf',
  'margin',
  'marginHorizontal',
  'marginVertical',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
]);

/** Tarjeta/botón con feedback suave al tocar (resorte Reanimated y soporte Reduce Motion). */
export const PressableScale: React.FC<{
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  accessibilityLabel?: string;
  scaleTo?: number;
  hitSlop?: number;
  haptic?: boolean;
}> = ({
  onPress,
  onLongPress,
  disabled,
  style,
  children,
  accessibilityLabel,
  scaleTo = PRESS_SCALE,
  hitSlop,
  haptic = false,
}) => {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const reducedMotion = useReducedMotion();

  const handlePressIn = () => {
    if (haptic) triggerLightTap();
    if (reducedMotion) {
      opacity.value = 0.85;
      return;
    }
    scale.value = withSpring(scaleTo, SPRINGS.snappy);
  };

  const handlePressOut = () => {
    if (reducedMotion) {
      opacity.value = 1;
      return;
    }
    scale.value = withSpring(1, SPRINGS.snappy);
  };

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const flatStyle = (StyleSheet.flatten(style) || {}) as Record<string, any>;
  const pressableLayout: Record<string, any> = {};
  const innerStyle: Record<string, any> = {};
  for (const [k, v] of Object.entries(flatStyle)) {
    if (v === undefined) continue;
    if (OUTER_LAYOUT_KEYS.has(k)) {
      pressableLayout[k] = v;
    } else {
      innerStyle[k] = v;
    }
  }

  if (Platform.OS === 'web' && !disabled) {
    pressableLayout.cursor = 'pointer';
  }

  const hasWidthConstraint =
    pressableLayout.flex !== undefined ||
    pressableLayout.flexGrow !== undefined ||
    pressableLayout.width !== undefined;
  const shouldGrowVertically =
    pressableLayout.flex !== undefined || pressableLayout.flexGrow !== undefined;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={Object.keys(pressableLayout).length > 0 ? (pressableLayout as ViewStyle) : undefined}
    >
      <Animated.View
        style={[
          hasWidthConstraint ? { width: '100%' } : undefined,
          shouldGrowVertically ? { flexGrow: 1 } : undefined,
          innerStyle,
          animStyle,
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
};

/** Entrada suave de secciones con animación paralela de opacidad y desplazamiento (respeta Reduce Motion). */
export const FadeSection: React.FC<{
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({ index = 0, style, children }) => {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : 12);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    const delay = Math.min(index, 12) * STAGGER_MS;
    opacity.value = withDelay(
      delay,
      withTiming(1, { duration: DURATIONS.base, easing: Easing.out(Easing.cubic) }),
    );
    translateY.value = withDelay(delay, withSpring(0, SPRINGS.gentle));
  }, [index, opacity, translateY, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
};

/** Corazón con latido continuo, feedback háptico doble ("lub-dub") y efecto de onda expansiva al tocar. */
export const HeartbeatButton: React.FC<{
  onPress: () => void;
  size?: number;
  label?: string;
  disabled?: boolean;
}> = ({ onPress, size = 64, label = 'Latido', disabled }) => {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 420, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 280, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.05, { duration: 260, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [pulse, reducedMotion]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const handlePress = useCallback(() => {
    triggerHeartbeatHaptic();
    if (!reducedMotion) {
      ringScale.value = 1;
      ringOpacity.value = 0.45;
      ringScale.value = withTiming(1.85, { duration: 600, easing: Easing.out(Easing.cubic) });
      ringOpacity.value = withTiming(0, { duration: 600, easing: Easing.out(Easing.cubic) });
    }
    onPress();
  }, [ringScale, ringOpacity, onPress, reducedMotion]);

  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: size + 16,
          height: size + 16,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: colors.primary,
            },
            ringStyle,
          ]}
        />
        <Pressable
          onPress={handlePress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Enviar latido"
          style={{
            minWidth: MIN_TOUCH,
            minHeight: MIN_TOUCH,
            cursor: Platform.OS === 'web' && !disabled ? ('pointer' as any) : undefined,
          }}
        >
          <Animated.View style={pulseStyle}>
            <LinearGradient
              colors={[colors.primary, colors.primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0px 8px 20px ${colors.accentSoft}`,
                elevation: 4,
              }}
            >
              <Ionicons name="heart" size={size * 0.46} color={colors.primaryOn} />
            </LinearGradient>
          </Animated.View>
        </Pressable>
      </View>
      <Text
        style={[TYPE_SCALE.caption, { color: colors.primary, fontFamily: FONT_FAMILY.sansSemi }]}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </View>
  );
};

/** Estado vacío ilustrado con ícono grande, texto editorial y acción opcional. */
export const EmptyState: React.FC<{
  icon: string;
  title: string;
  message: string;
  compact?: boolean;
  action?: { label: string; onPress: () => void };
}> = ({ icon, title, message, compact, action }) => {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withTiming(1, { duration: DURATIONS.slow });
  }, [opacity, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[es.wrap, animStyle, compact && { paddingVertical: SPACING.sm }]}>
      <LinearGradient
        colors={[colors.accentSoft, colors.surfaceAlt]}
        style={[
          es.circle,
          { borderWidth: 1, borderColor: colors.hairline },
          compact && { width: 72, height: 72, borderRadius: 36 },
        ]}
      >
        <Ionicons name={icon} size={compact ? 28 : 36} color={colors.primary} />
      </LinearGradient>
      <Text
        style={[TYPE_SCALE.subtitle, { color: colors.text, textAlign: 'center' }]}
        maxFontSizeMultiplier={1.25}
      >
        {title}
      </Text>
      <Text
        style={[
          TYPE_SCALE.body,
          { color: colors.textSecondary, textAlign: 'center', maxWidth: 280 },
        ]}
        maxFontSizeMultiplier={1.25}
      >
        {message}
      </Text>
      {action ? (
        <PrimaryButton
          label={action.label}
          onPress={action.onPress}
          size="sm"
          style={{ marginTop: SPACE[2] }}
        />
      ) : null}
    </Animated.View>
  );
};

const es = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
    paddingVertical: SPACING.md,
  },
  circle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE[1],
  },
});

/** Avatar circular reutilizable con soporte para foto o inicial estilizada. */
export interface AvatarCircleProps {
  size: number;
  uri?: string | null;
  name: string;
  bgColor: string;
  textColor: string;
  borderColor?: string;
  borderWidth?: number;
  fontSize?: number;
  style?: StyleProp<ViewStyle>;
}

export const AvatarCircle: React.FC<AvatarCircleProps> = ({
  size,
  uri,
  name,
  bgColor,
  textColor,
  borderColor,
  borderWidth = 0,
  fontSize,
  style,
}) => {
  const radius = size / 2;
  const innerSize = Math.max(0, size - borderWidth * 2);
  const innerRadius = innerSize / 2;
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: bgColor,
          borderColor: borderColor || 'transparent',
          borderWidth,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: innerSize, height: innerSize, borderRadius: innerRadius }}
        />
      ) : (
        <Text
          style={{
            color: textColor,
            fontSize: fontSize ?? Math.round(size * 0.42),
            fontFamily: FONT_FAMILY.sansBold,
          }}
        >
          {initial}
        </Text>
      )}
    </View>
  );
};

/** Tarjeta base del Design System "Velada" con hairline, tono opcional y elevación cálida. */
export const SurfaceCard: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  elevated?: boolean;
  onPress?: () => void;
  tone?: 'default' | 'accent' | 'sunken';
}> = ({ children, style, padded = true, elevated = true, onPress, tone = 'default' }) => {
  const { colors } = useTheme();

  const backgroundColor =
    tone === 'accent'
      ? colors.accentSoft
      : tone === 'sunken'
        ? colors.surfaceAlt
        : colors.surface;

  const borderColor = tone === 'accent' ? `${colors.primary}28` : colors.hairline;

  const cardStyle: StyleProp<ViewStyle> = [
    kitStyles.card,
    {
      backgroundColor,
      borderColor,
    },
    padded && kitStyles.cardPadded,
    elevated && tone !== 'sunken' && elevation(1, colors),
    style,
  ];

  if (onPress) {
    return (
      <PressableScale onPress={onPress} haptic style={cardStyle}>
        {children}
      </PressableScale>
    );
  }

  return <View style={cardStyle}>{children}</View>;
};

/** Encabezado de sección consistente con eyebrow opcional, tipografía Fraunces y acción derecha. */
export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  eyebrow?: string;
  rightSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ title, subtitle, eyebrow, rightSlot, style }) => {
  const { colors } = useTheme();
  return (
    <View style={[kitStyles.sectionRow, style]}>
      <View style={kitStyles.sectionTextCol}>
        {eyebrow ? (
          <Text
            style={[TYPE_SCALE.overline, { color: colors.primary, marginBottom: 2 }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {eyebrow}
          </Text>
        ) : null}
        <Text
          style={[TYPE_SCALE.subtitle, { color: colors.text }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.25}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[TYPE_SCALE.caption, { color: colors.textSecondary, marginTop: 2 }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.2}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
};

/** Botón principal reutilizable con tamaños, gradiente cálido y feedback háptico. */
export const PrimaryButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}> = ({
  label,
  onPress,
  icon,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  style,
  accessibilityLabel,
}) => {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const minHeight = size === 'sm' ? 40 : size === 'lg' ? 56 : 48;
  const paddingHorizontal = size === 'sm' ? SPACE[3] : size === 'lg' ? SPACE[6] : SPACE[4];
  const fontSize = size === 'sm' ? 13 : size === 'lg' ? 16 : 14;

  const bg =
    variant === 'danger'
      ? colors.danger
      : variant === 'secondary'
        ? colors.surfaceAlt
        : 'transparent';

  const fg =
    variant === 'primary' || variant === 'danger'
      ? colors.primaryOn
      : variant === 'secondary'
        ? colors.text
        : colors.primary;

  const content = loading ? (
    <ActivityIndicator size="small" color={fg} />
  ) : (
    <>
      {icon ? <Ionicons name={icon} size={size === 'sm' ? 15 : 17} color={fg} /> : null}
      <Text
        style={[
          kitStyles.buttonLabel,
          { color: fg, fontSize, fontFamily: FONT_FAMILY.sansSemi },
        ]}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </>
  );

  if (variant === 'primary') {
    return (
      <PressableScale
        onPress={onPress}
        disabled={isDisabled}
        haptic
        hitSlop={size === 'sm' ? 4 : undefined}
        accessibilityLabel={accessibilityLabel ?? label}
        style={[
          {
            borderRadius: RADII.md,
            overflow: 'hidden',
            opacity: isDisabled ? 0.55 : 1,
          },
          !isDisabled && elevation(1, colors),
          style,
        ]}
      >
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            kitStyles.buttonBase,
            { minHeight, paddingHorizontal, borderRadius: RADII.md },
          ]}
        >
          {content}
        </LinearGradient>
      </PressableScale>
    );
  }

  return (
    <PressableScale
      onPress={onPress}
      disabled={isDisabled}
      haptic
      hitSlop={size === 'sm' ? 4 : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        kitStyles.buttonBase,
        {
          minHeight,
          paddingHorizontal,
          backgroundColor: bg,
          borderColor: variant === 'secondary' ? colors.hairline : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: isDisabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {content}
    </PressableScale>
  );
};

const kitStyles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
  },
  cardPadded: {
    padding: SPACING.sm,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTextCol: {
    flex: 1,
  },
  buttonBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: MIN_TOUCH,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADII.md,
  },
  buttonLabel: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.sansSemi,
  },
});

/** Bloque skeleton con shimmer suave que reemplaza spinners genéricos respetando Reduce Motion. */
export const SkeletonBlock: React.FC<{
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ width = '100%', height, borderRadius = 12, style }) => {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const translateX = useSharedValue(-180);
  const [layoutW, setLayoutW] = useState(240);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(translateX);
      return;
    }
    translateX.value = -Math.max(layoutW, 180);
    translateX.value = withRepeat(
      withTiming(Math.max(layoutW, 180), {
        duration: 1300,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      false,
    );
    return () => cancelAnimation(translateX);
  }, [translateX, reducedMotion, layoutW]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - layoutW) > 12) setLayoutW(w);
      }}
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.surfaceAlt,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {!reducedMotion ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, shimmerStyle]}
        >
          <LinearGradient
            colors={[
              'transparent',
              colors.isDark ? 'rgba(255, 245, 235, 0.08)' : 'rgba(255, 255, 255, 0.65)',
              'transparent',
            ]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
};

export { RADII };
