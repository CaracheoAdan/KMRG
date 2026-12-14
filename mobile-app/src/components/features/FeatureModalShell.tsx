import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  PanResponder,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { PrimaryButton } from '../ui/Kit';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeBackdrop } from '../ThemeBackdrop';
import { useCoupleFeatures } from '../../contexts/CoupleFeaturesContext';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  elevation,
} from '../../theme/designSystem';
import { triggerLightTap } from '../../utils/haptics';

/**
 * Contrato común de todos los modales de Features v2.
 * Cada feature exporta: `export const XxxModal: React.FC<FeatureModalProps>`.
 */
export interface FeatureModalProps {
  visible: boolean;
  onClose: () => void;
}

interface ShellProps extends FeatureModalProps {
  title: string;
  subtitle?: string;
  icon?: string;
  /** Si es false, el contenido se renderiza sin ScrollView (útil para FlatList propias). */
  scroll?: boolean;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

/** Contenedor modal con cabecera editorial serena, gesto de cierre y soporte de teclado. */
export const FeatureModalShell: React.FC<ShellProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  icon,
  scroll = true,
  headerRight,
  children,
}) => {
  const { colors } = useTheme();
  const { canGoBackFeature } = useCoupleFeatures();
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Ergonomía a una mano: arrastrar la cabecera hacia abajo cierra el modal
  const headerPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        gesture.dy > 10 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.4,
      onPanResponderRelease: (_evt, gesture) => {
        if (gesture.dy > 55 || gesture.vy > 0.85) {
          triggerLightTap();
          onCloseRef.current();
        }
      },
    }),
  ).current;

  if (!visible) return null;

  const isIosSheet = Platform.OS === 'ios';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle={isIosSheet ? 'pageSheet' : 'fullScreen'}
    >
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['bottom']}
      >
        <ThemeBackdrop />
        <View
          {...headerPanResponder.panHandlers}
          style={[
            styles.sereneHeader,
            {
              backgroundColor: colors.background,
              borderBottomColor: colors.hairline,
              paddingTop: isIosSheet ? SPACE[2] : Math.max(insets.top, SPACE[2]) + 4,
            },
          ]}
        >
          <View style={styles.dragPillWrap}>
            <View
              style={[
                styles.dragPill,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(255, 245, 235, 0.22)'
                    : 'rgba(28, 23, 20, 0.16)',
                },
              ]}
            />
          </View>

          <View style={styles.header}>
            <IconButton
              icon={canGoBackFeature ? 'chevron-back' : 'chevron-down'}
              variant="tinted"
              size={44}
              iconSize={20}
              iconColor={colors.text}
              onPress={onClose}
              accessibilityLabel={canGoBackFeature ? 'Volver atrás' : 'Cerrar'}
            />

            <View style={styles.titleWrap}>
              <View style={styles.titleRow}>
                {icon ? (
                  <View
                    style={[
                      styles.headerIconPill,
                      { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <Ionicons name={icon} size={15} color={colors.primary} />
                  </View>
                ) : null}
                <Text
                  style={[styles.title, { color: colors.text }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  {title}
                </Text>
              </View>
              {subtitle ? (
                <Text
                  style={[styles.subtitle, { color: colors.textSecondary }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>

            {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
          </View>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {scroll ? (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: keyboardHeight > 0 ? keyboardHeight + 48 : 48 },
              ]}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.flex, styles.contentNoScroll]}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

/** Tarjeta básica temática alineada con SurfaceCard Velada. */
export const FeatureCard: React.FC<{ children: React.ReactNode; style?: any }> = ({
  children,
  style,
}) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.hairline,
        },
        elevation(1, colors),
        style,
      ]}
    >
      {children}
    </View>
  );
};

/** Botón primario temático alineado con PrimaryButton Velada. */
export const FeatureButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: string;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
  style?: any;
}> = ({ label, onPress, icon, disabled, variant = 'primary', style }) => {
  const mappedVariant = variant === 'ghost' ? 'secondary' : variant;
  return (
    <PrimaryButton
      label={label}
      onPress={onPress}
      icon={icon}
      disabled={disabled}
      variant={mappedVariant}
      style={style}
    />
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  sereneHeader: {
    borderBottomWidth: 1,
  },
  dragPillWrap: {
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: SPACE[2],
  },
  dragPill: {
    width: 36,
    height: 4,
    borderRadius: 999,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE[4],
    paddingTop: 2,
    paddingBottom: SPACE[3],
    gap: SPACE[3],
  },
  headerIconPill: {
    width: 28,
    height: 28,
    borderRadius: RADII.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  subtitle: {
    ...TYPE_SCALE.caption,
    marginTop: 2,
  },
  headerRight: { alignItems: 'flex-end' },
  content: { padding: SPACE[4], paddingBottom: SPACE[12], gap: SPACE[3] },
  contentNoScroll: { padding: SPACE[4] },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: SPACE[4],
  },
});
