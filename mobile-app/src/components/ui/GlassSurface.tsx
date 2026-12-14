import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../contexts/ThemeContext';

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
}

/**
 * Superficie translúcida con vidrio esmerilado en iOS/Web y respaldo limpio en Android.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  style,
  intensity = 50,
}) => {
  const { colors } = useTheme();

  if (Platform.OS === 'android') {
    return (
      <View
        style={[
          { backgroundColor: colors.glass },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <BlurView
      intensity={intensity}
      tint={colors.isDark ? 'dark' : 'light'}
      style={[styles.blurWrap, style as any]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.glass, opacity: 0.55 },
        ]}
      />
      {children}
    </BlurView>
  );
};

const styles = StyleSheet.create({
  blurWrap: {
    overflow: 'hidden',
  },
});
