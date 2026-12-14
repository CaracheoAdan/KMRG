import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  SharedValue,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from './GlassSurface';
import { useTheme } from '../../contexts/ThemeContext';
import { SPACE, TYPE_SCALE } from '../../theme/designSystem';

export interface ScreenHeaderProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  scrollY?: SharedValue<number>;
  insetTop?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Cabecera editorial con título grande Fraunces y barra de vidrio progresiva al hacer scroll.
 */
export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  eyebrow,
  subtitle,
  rightSlot,
  scrollY,
  insetTop = false,
  style,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const topPad = insetTop ? Math.max(insets.top, SPACE[2]) : SPACE[2];

  const glassStyle = useAnimatedStyle(() => {
    if (!scrollY) return { opacity: 0 };
    return {
      opacity: interpolate(scrollY.value, [12, 36], [0, 1], Extrapolation.CLAMP),
    };
  });

  const compactStyle = useAnimatedStyle(() => {
    if (!scrollY) return { opacity: 0, transform: [{ translateY: 4 }] };
    return {
      opacity: interpolate(scrollY.value, [20, 44], [0, 1], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(scrollY.value, [20, 44], [4, 0], Extrapolation.CLAMP) },
      ],
    };
  });

  const largeStyle = useAnimatedStyle(() => {
    if (!scrollY) return { opacity: 1 };
    return {
      opacity: interpolate(scrollY.value, [8, 34], [1, 0.25], Extrapolation.CLAMP),
    };
  });

  return (
    <View style={[styles.container, { paddingTop: topPad }, style]}>
      {scrollY ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, glassStyle]}
        >
          <GlassSurface
            style={[
              StyleSheet.absoluteFill,
              { borderBottomWidth: 1, borderBottomColor: colors.hairline },
            ]}
          />
          <Animated.View style={[styles.compactWrap, compactStyle]}>
            <Text
              style={[TYPE_SCALE.headline, { color: colors.text }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {title}
            </Text>
          </Animated.View>
        </Animated.View>
      ) : null}

      <Animated.View style={[styles.row, largeStyle]}>
        <View style={styles.textCol}>
          {eyebrow ? (
            <Text
              style={[TYPE_SCALE.overline, { color: colors.primary, marginBottom: 4 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {eyebrow}
            </Text>
          ) : null}
          <Text
            style={[TYPE_SCALE.largeTitle, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[TYPE_SCALE.callout, { color: colors.textSecondary, marginTop: 4 }]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot ? <View style={styles.right}>{rightSlot}</View> : null}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACE[4],
    paddingBottom: SPACE[3],
    position: 'relative',
    zIndex: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACE[3],
  },
  textCol: {
    flex: 1,
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  compactWrap: {
    position: 'absolute',
    left: SPACE[4],
    right: SPACE[4],
    bottom: SPACE[3],
  },
});
