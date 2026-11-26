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
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './Icon';
import { useTheme } from '../../contexts/ThemeContext';
import { MIN_TOUCH, RADII, SPACING, TYPE_SCALE } from '../../theme/designSystem';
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

/** Tarjeta/botón con feedback suave al tocar (escala elástica con native driver y soporte Reduce Motion). */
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
  scaleTo = 0.96,
  hitSlop,
  haptic = false,
}) => {
  const scale = useRef(new Animated.Value(1)).current;
  const reducedMotion = useReducedMotion();

  const handlePressIn = () => {
    if (haptic) triggerLightTap();
    if (reducedMotion) return;
    Animated.spring(scale, {
      toValue: scaleTo,
      friction: 8,
      tension: 220,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    Animated.spring(scale, {
      toValue: 1,
      friction: 6,
      tension: 180,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const flatStyle = (StyleSheet.flatten(style) || {}) as Record<string, any>;
  const outerKeys = new Set([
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
  const pressableLayout: Record<string, any> = {};
  const innerStyle: Record<string, any> = {};
  for (const [k, v] of Object.entries(flatStyle)) {
    if (v === undefined) continue;
    if (outerKeys.has(k)) {
      pressableLayout[k] = v;
    } else {
      innerStyle[k] = v;
    }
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
      style={Object.keys(pressableLayout).length > 0 ? pressableLayout : undefined}
    >
      <Animated.View
        style={[
          hasWidthConstraint ? { width: '100%' } : undefined,
          shouldGrowVertically ? { flexGrow: 1 } : undefined,
          innerStyle,
          { transform: [{ scale }] },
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
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : 12)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 320,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 320,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }, index * 45);

    return () => clearTimeout(timer);
  }, [index, opacity, translateY, reducedMotion]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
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
  const pulse = useRef(new Animated.Value(1)).current;
  const ringScale = useRef(new Animated.Value(1)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.08,
          duration: 420,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 280,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 1.05,
          duration: 260,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reducedMotion]);

  const handlePress = useCallback(() => {
    triggerHeartbeatHaptic();
    if (!reducedMotion) {
      ringScale.setValue(1);
      ringOpacity.setValue(0.45);
      Animated.parallel([
        Animated.timing(ringScale, {
          toValue: 1.85,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(ringOpacity, {
          toValue: 0,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
    onPress();
  }, [ringScale, ringOpacity, onPress, reducedMotion]);

  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ width: size + 16, height: size + 16, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.primary,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          }}
        />
        <Pressable
          onPress={handlePress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Enviar latido"
          style={{ minWidth: MIN_TOUCH, minHeight: MIN_TOUCH }}
        >
          <Animated.View style={{ transform: [{ scale: pulse }] }}>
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
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.4,
                shadowRadius: 14,
                elevation: 8,
              }}
            >
              <Ionicons name="heart" size={size * 0.46} color={colors.primaryOn} />
            </LinearGradient>
          </Animated.View>
        </Pressable>
      </View>
      <Text
        style={[TYPE_SCALE.caption, { color: colors.primary, fontWeight: '800' }]}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </View>
  );
};

/** Estado vacío ilustrado con ícono grande y texto amable. */
export const EmptyState: React.FC<{
  icon: string;
  title: string;
  message: string;
  compact?: boolean;
}> = ({ icon, title, message, compact }) => {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      return;
    }
    Animated.timing(opacity, {
      toValue: 1,
      duration: 380,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [opacity, reducedMotion]);

  return (
    <Animated.View style={[es.wrap, { opacity }, compact && { paddingVertical: SPACING.sm }]}>
      <LinearGradient
        colors={[colors.primaryLight, colors.surfaceAlt]}
        style={[es.circle, compact && { width: 72, height: 72, borderRadius: 36 }]}
      >
        <Ionicons name={icon} size={compact ? 30 : 40} color={colors.primary} />
      </LinearGradient>
      <Text
        style={[TYPE_SCALE.subtitle, { color: colors.text, textAlign: 'center' }]}
        maxFontSizeMultiplier={1.25}
      >
        {title}
      </Text>
      <Text
        style={[TYPE_SCALE.body, { color: colors.textSecondary, textAlign: 'center', maxWidth: 280 }]}
        maxFontSizeMultiplier={1.25}
      >
        {message}
      </Text>
    </Animated.View>
  );
};

const es = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: SPACING.xs, paddingVertical: SPACING.md },
  circle: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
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
            fontWeight: '800',
          }}
        >
          {initial}
        </Text>
      )}
    </View>
  );
};

/** Tarjeta base del Design System con tokens dinámicos de superficie, borde y elevación. */
export const SurfaceCard: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  elevated?: boolean;
}> = ({ children, style, padded = true, elevated = true }) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        kitStyles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
        padded && kitStyles.cardPadded,
        elevated && kitStyles.cardElevated,
        style,
      ]}
    >
      {children}
    </View>
  );
};

/** Encabezado de sección consistente con tipografía serif y acción derecha opcional. */
export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ title, subtitle, rightSlot, style }) => {
  const { colors } = useTheme();
  return (
    <View style={[kitStyles.sectionRow, style]}>
      <View style={kitStyles.sectionTextCol}>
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

/** Botón principal reutilizable del Design System con variantes, estado de carga y feedback háptico. */
export const PrimaryButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}> = ({
  label,
  onPress,
  icon,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  accessibilityLabel,
}) => {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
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

  const borderColor = variant === 'secondary' ? colors.border : 'transparent';

  return (
    <PressableScale
      onPress={onPress}
      disabled={isDisabled}
      haptic
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        kitStyles.buttonBase,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: isDisabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={16} color={fg} /> : null}
          <Text
            style={[kitStyles.buttonLabel, { color: fg }]}
            maxFontSizeMultiplier={1.2}
          >
            {label}
          </Text>
        </>
      )}
    </PressableScale>
  );
};

const kitStyles = StyleSheet.create({
  card: {
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  cardPadded: {
    padding: SPACING.sm,
  },
  cardElevated: {
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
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
    gap: 6,
    minHeight: MIN_TOUCH,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADII.md,
  },
  buttonLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
});

/** Bloque skeleton con pulso suave que reemplaza spinners genéricos respetando Reduce Motion. */
export const SkeletonBlock: React.FC<{
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ width = '100%', height, borderRadius = 12, style }) => {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (reducedMotion) {
      pulse.setValue(0.65);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 750,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reducedMotion]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.surfaceAlt,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
};

export { RADII };
