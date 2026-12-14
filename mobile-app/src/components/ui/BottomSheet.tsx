import React, { useEffect, useState, useCallback } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from './Icon';
import { IconButton } from './IconButton';
import { useReducedMotion } from './Kit';
import { useTheme } from '../../contexts/ThemeContext';
import { RADII, SPACE, TYPE_SCALE, elevation } from '../../theme/designSystem';
import { DURATIONS, SPRINGS } from '../../theme/motion';
import { triggerLightTap } from '../../utils/haptics';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: string;
  headerContent?: React.ReactNode;
  children: React.ReactNode;
  scroll?: boolean;
  maxHeightRatio?: number;
  footer?: React.ReactNode;
}

/**
 * Hoja inferior deslizable con gestos nativos, física de resorte y soporte de teclado.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  icon,
  headerContent,
  children,
  scroll = true,
  maxHeightRatio = 0.92,
  footer,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);

  const sheetDistance = Math.max(windowHeight, 600);
  const translateY = useSharedValue(visible ? 0 : sheetDistance);
  const backdropOpacity = useSharedValue(visible ? 1 : 0);

  const unmount = useCallback(() => {
    setMounted(false);
  }, []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (reducedMotion) {
        translateY.value = 0;
        backdropOpacity.value = 1;
        return;
      }
      translateY.value = sheetDistance;
      backdropOpacity.value = 0;
      backdropOpacity.value = withTiming(1, {
        duration: DURATIONS.base,
        easing: Easing.out(Easing.cubic),
      });
      translateY.value = withSpring(0, SPRINGS.gentle);
    } else if (mounted) {
      if (reducedMotion) {
        setMounted(false);
        return;
      }
      backdropOpacity.value = withTiming(0, { duration: 180 });
      translateY.value = withTiming(
        sheetDistance,
        { duration: 200, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(unmount)();
        },
      );
    }
  }, [visible, mounted, reducedMotion, sheetDistance, translateY, backdropOpacity, unmount]);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.value = e.translationY;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) {
        runOnJS(triggerLightTap)();
        runOnJS(handleClose)();
      } else {
        translateY.value = reducedMotion ? 0 : withSpring(0, SPRINGS.snappy);
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!mounted) return null;

  const maxH = Math.round(windowHeight * maxHeightRatio);

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.overlay },
            backdropStyle,
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              triggerLightTap();
              handleClose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Cerrar panel"
          />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.kav}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheet,
              Platform.OS === 'web' && styles.webSheet,
              {
                maxHeight: maxH,
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
                paddingBottom: Math.max(insets.bottom, SPACE[4]),
              },
              elevation(3, colors),
              sheetStyle,
            ]}
          >
            <GestureDetector gesture={panGesture}>
              <View style={styles.dragZone}>
                <View style={styles.handleWrap}>
                  <View
                    style={[
                      styles.handle,
                      {
                        backgroundColor: colors.isDark
                          ? 'rgba(255, 245, 235, 0.22)'
                          : 'rgba(28, 23, 20, 0.16)',
                      },
                    ]}
                  />
                </View>

                {headerContent ? (
                  <View
                    style={[
                      styles.header,
                      { borderBottomColor: colors.hairline },
                    ]}
                  >
                    {headerContent}
                  </View>
                ) : title || icon ? (
                  <View
                    style={[
                      styles.header,
                      { borderBottomColor: colors.hairline },
                    ]}
                  >
                    <View style={styles.headerLeft}>
                      {icon ? (
                        <View
                          style={[
                            styles.iconBadge,
                            { backgroundColor: colors.accentSoft },
                          ]}
                        >
                          <Ionicons name={icon} size={18} color={colors.primary} />
                        </View>
                      ) : null}
                      <View style={styles.titleCol}>
                        {title ? (
                          <Text
                            style={[TYPE_SCALE.subtitle, { color: colors.text }]}
                            numberOfLines={1}
                            maxFontSizeMultiplier={1.2}
                          >
                            {title}
                          </Text>
                        ) : null}
                        {subtitle ? (
                          <Text
                            style={[
                              TYPE_SCALE.caption,
                              { color: colors.textSecondary, marginTop: 2 },
                            ]}
                            numberOfLines={2}
                            maxFontSizeMultiplier={1.2}
                          >
                            {subtitle}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <IconButton
                      icon="close"
                      variant="tinted"
                      size={44}
                      iconSize={18}
                      accessibilityLabel="Cerrar"
                      onPress={handleClose}
                    />
                  </View>
                ) : null}
              </View>
            </GestureDetector>

            {scroll ? (
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
            ) : (
              <View style={styles.nonScroll}>{children}</View>
            )}

            {footer ? (
              <View style={[styles.footer, { borderTopColor: colors.hairline }]}>
                {footer}
              </View>
            ) : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  kav: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  webSheet: {
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  dragZone: {
    width: '100%',
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: SPACE[3],
    paddingBottom: SPACE[2],
  },
  handle: {
    width: 36,
    height: 5,
    borderRadius: 999,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE[4],
    paddingBottom: SPACE[3],
    borderBottomWidth: 1,
    gap: SPACE[3],
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    padding: SPACE[4],
    gap: SPACE[3],
  },
  nonScroll: {
    padding: SPACE[4],
  },
  footer: {
    paddingHorizontal: SPACE[4],
    paddingTop: SPACE[3],
    borderTopWidth: 1,
  },
});
