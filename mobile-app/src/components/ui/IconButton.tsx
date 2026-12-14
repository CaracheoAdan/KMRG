import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from './Icon';
import { PressableScale } from './Kit';
import { GlassSurface } from './GlassSurface';
import { useTheme } from '../../contexts/ThemeContext';
import { MIN_TOUCH, elevation } from '../../theme/designSystem';

export type IconButtonVariant = 'plain' | 'tinted' | 'glass' | 'solid';

export interface IconButtonProps {
  icon: string;
  onPress: () => void;
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: number;
  iconSize?: number;
  iconColor?: string;
  badge?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Botón de ícono táctil (mínimo 44×44) con variantes del sistema Velada. */
export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'tinted',
  size = MIN_TOUCH,
  iconSize = 19,
  iconColor,
  badge = false,
  disabled = false,
  style,
}) => {
  const { colors } = useTheme();
  const dim = Math.max(size, MIN_TOUCH);
  const radius = dim / 2;

  const fg =
    iconColor ??
    (variant === 'solid'
      ? colors.primaryOn
      : variant === 'tinted'
        ? colors.text
        : colors.textSecondary);

  const containerStyle: StyleProp<ViewStyle> = [
    styles.base,
    {
      width: dim,
      height: dim,
      borderRadius: radius,
      opacity: disabled ? 0.5 : 1,
    },
    variant === 'tinted' && {
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    variant === 'solid' && [
      {
        backgroundColor: colors.primary,
      },
      elevation(1, colors),
    ],
    variant === 'glass' && {
      overflow: 'hidden' as const,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    style,
  ];

  const inner = (
    <>
      <Ionicons name={icon} size={iconSize} color={fg} />
      {badge ? (
        <View
          style={[
            styles.badgeDot,
            { backgroundColor: colors.primary, borderColor: colors.surface },
          ]}
        />
      ) : null}
    </>
  );

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic
      accessibilityLabel={accessibilityLabel}
      style={containerStyle}
    >
      {variant === 'glass' ? (
        <GlassSurface style={styles.glassInner} intensity={45}>
          {inner}
        </GlassSurface>
      ) : (
        inner
      )}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glassInner: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
});
