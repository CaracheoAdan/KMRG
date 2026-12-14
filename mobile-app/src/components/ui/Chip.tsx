import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from './Icon';
import { PressableScale } from './Kit';
import { useTheme } from '../../contexts/ThemeContext';
import { FONT_FAMILY, RADII, SPACE, TYPE_SCALE } from '../../theme/designSystem';
import { triggerSelection } from '../../utils/haptics';

export type ChipTone = 'accent' | 'neutral' | 'success' | 'warning' | 'danger';

export interface ChipProps {
  label: string;
  tone?: ChipTone;
  icon?: string;
  selected?: boolean;
  onPress?: () => void;
  numeric?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

function resolveToneColors(
  tone: ChipTone,
  selected: boolean,
  colors: ReturnType<typeof useTheme>['colors'],
) {
  if (selected && tone === 'accent') {
    return {
      bg: colors.primary,
      border: colors.primary,
      fg: colors.primaryOn,
    };
  }
  switch (tone) {
    case 'accent':
      return {
        bg: colors.accentSoft,
        border: `${colors.primary}28`,
        fg: colors.primary,
      };
    case 'success':
      return {
        bg: colors.isDark ? 'rgba(134, 169, 141, 0.16)' : 'rgba(110, 139, 116, 0.14)',
        border: `${colors.success}35`,
        fg: colors.success,
      };
    case 'warning':
      return {
        bg: colors.isDark ? 'rgba(232, 165, 123, 0.16)' : 'rgba(217, 137, 91, 0.14)',
        border: `${colors.warning}35`,
        fg: colors.warning,
      };
    case 'danger':
      return {
        bg: colors.isDark ? 'rgba(251, 113, 133, 0.16)' : 'rgba(194, 65, 91, 0.12)',
        border: `${colors.danger}35`,
        fg: colors.danger,
      };
    case 'neutral':
    default:
      return {
        bg: selected ? colors.text : colors.surfaceAlt,
        border: selected ? colors.text : colors.hairline,
        fg: selected ? colors.background : colors.textSecondary,
      };
  }
}

/** Píldora interactiva o informativa con tonos semánticos del tema Velada. */
export const Chip: React.FC<ChipProps> = ({
  label,
  tone = 'neutral',
  icon,
  selected = false,
  onPress,
  numeric = false,
  disabled = false,
  style,
  accessibilityLabel,
}) => {
  const { colors } = useTheme();
  const palette = resolveToneColors(tone, selected, colors);

  const content = (
    <>
      {icon ? <Ionicons name={icon} size={13} color={palette.fg} /> : null}
      <Text
        style={[
          styles.label,
          numeric && TYPE_SCALE.numeric,
          { color: palette.fg },
        ]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </>
  );

  const chipStyle: StyleProp<ViewStyle> = [
    styles.chip,
    {
      backgroundColor: palette.bg,
      borderColor: palette.border,
      opacity: disabled ? 0.5 : 1,
    },
    style,
  ];

  if (onPress) {
    return (
      <PressableScale
        onPress={() => {
          triggerSelection();
          onPress();
        }}
        disabled={disabled}
        hitSlop={6}
        accessibilityLabel={accessibilityLabel ?? label}
        style={chipStyle}
      >
        {content}
      </PressableScale>
    );
  }

  return <View style={chipStyle}>{content}</View>;
};

/** Etiqueta compacta no interactiva para estados, conteos y metadatos. */
export const Badge: React.FC<{
  label: string;
  tone?: ChipTone;
  icon?: string;
  numeric?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ label, tone = 'accent', icon, numeric = true, style }) => {
  const { colors } = useTheme();
  const palette = resolveToneColors(tone, false, colors);

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={11} color={palette.fg} /> : null}
      <Text
        style={[
          styles.badgeLabel,
          numeric && TYPE_SCALE.numeric,
          { color: palette.fg },
        ]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.15}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: SPACE[3],
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: SPACE[2],
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  badgeLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: FONT_FAMILY.sansSemi,
    letterSpacing: 0.2,
  },
});
