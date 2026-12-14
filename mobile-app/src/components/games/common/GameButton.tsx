import React from 'react';
import {
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../../ui/Icon';
import { PressableScale } from '../../ui/Kit';
import { useTheme } from '../../../contexts/ThemeContext';
import { FONT_FAMILY, RADII, elevation } from '../../../theme/designSystem';
import { triggerGameHaptic } from '../../../theme/gamesTheme';

interface ButtonProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  variant?: 'primary' | 'secondary' | 'destructive' | 'danger' | 'cyan' | 'gold';
  size?: 'sm' | 'md' | 'lg';
}

export const GameButton: React.FC<ButtonProps> = ({
  label,
  icon,
  onPress,
  disabled = false,
  style,
  variant = 'primary',
  size = 'md',
}) => {
  const { colors } = useTheme();
  const handlePress = () => {
    if (disabled) return;
    void triggerGameHaptic(variant === 'destructive' || variant === 'danger' ? 'warning' : 'medium');
    onPress();
  };

  const padV = size === 'sm' ? 9 : size === 'lg' ? 14 : 12;
  const padH = size === 'sm' ? 12 : size === 'lg' ? 20 : 16;
  const fontSize = size === 'sm' ? 12.5 : size === 'lg' ? 15 : 13.5;
  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;

  // 1. Variante Secondary
  if (variant === 'secondary') {
    return (
      <PressableScale
        onPress={handlePress}
        disabled={disabled}
        style={[
          styles.secondaryBase,
          {
            paddingVertical: padV,
            paddingHorizontal: padH,
            backgroundColor: colors.surfaceAlt,
            borderColor: colors.hairline,
            opacity: disabled ? 0.45 : 1,
          },
          elevation(1, colors),
          style,
        ]}
      >
        {icon && (
          <Ionicons
            name={icon}
            size={iconSize}
            color={colors.primary}
            style={{ marginRight: 6 }}
          />
        )}
        <Text style={[styles.secondaryText, { fontSize, color: colors.text }]}>{label}</Text>
      </PressableScale>
    );
  }

  // 2. Variante Destructive / Reiniciar
  if (variant === 'destructive' || variant === 'danger') {
    return (
      <PressableScale
        onPress={handlePress}
        disabled={disabled}
        style={[
          styles.destructiveBase,
          {
            paddingVertical: padV,
            paddingHorizontal: padH,
            backgroundColor: colors.isDark ? 'rgba(251, 113, 133, 0.16)' : '#FBEAEF',
            borderColor: `${colors.danger}45`,
            opacity: disabled ? 0.45 : 1,
          },
          style,
        ]}
      >
        {icon && (
          <Ionicons
            name={icon}
            size={iconSize}
            color={colors.danger}
            style={{ marginRight: 6 }}
          />
        )}
        <Text style={[styles.destructiveText, { fontSize, color: colors.danger }]}>{label}</Text>
      </PressableScale>
    );
  }

  // 3. Variante Primary: Degradado del tema + sombra cálida
  return (
    <PressableScale
      onPress={handlePress}
      disabled={disabled}
      style={[
        styles.primaryWrapper,
        elevation(1, colors),
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      <LinearGradient
        colors={[colors.primary, colors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.gradientInner,
          {
            paddingVertical: padV,
            paddingHorizontal: padH,
          },
        ]}
      >
        {icon && (
          <Ionicons
            name={icon}
            size={iconSize}
            color={colors.primaryOn}
            style={{ marginRight: 6 }}
          />
        )}
        <Text style={[styles.primaryText, { fontSize, color: colors.primaryOn }]}>{label}</Text>
      </LinearGradient>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  primaryWrapper: {
    borderRadius: RADII.md,
    overflow: 'hidden',
  },
  gradientInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.md,
    minHeight: 44,
  },
  primaryText: {
    color: '#ffffff',
    fontFamily: FONT_FAMILY.sansSemi,
    letterSpacing: 0.2,
  },
  secondaryBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.md,
    borderWidth: 1,
    minHeight: 44,
  },
  secondaryText: {
    fontFamily: FONT_FAMILY.sansSemi,
    letterSpacing: 0.2,
  },
  destructiveBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.md,
    borderWidth: 1,
    minHeight: 44,
  },
  destructiveText: {
    fontFamily: FONT_FAMILY.sansSemi,
    letterSpacing: 0.2,
  },
});
