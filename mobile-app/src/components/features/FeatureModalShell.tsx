import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  PanResponder,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeBackdrop } from '../ThemeBackdrop';
import { useCoupleFeatures } from '../../contexts/CoupleFeaturesContext';
import { FONTS } from '../../theme/designSystem';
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

/** Contenedor de pantalla completa con cabecera consistente y soporte de teclado. */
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
  const { colors, primaryColor, isDark } = useTheme();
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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['bottom']}>
        <ThemeBackdrop />
        <View {...headerPanResponder.panHandlers}>
          <LinearGradient
            colors={isDark ? ['#231a32', '#141020'] : [primaryColor, colors.primaryDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.heroHeaderGradient,
              {
                paddingTop: Math.max(insets.top, 10) + 4,
                shadowColor: isDark ? '#000000' : primaryColor,
              },
            ]}
          >
            {icon ? (
              <View style={styles.heroWatermark} pointerEvents="none">
                <Ionicons name={icon as any} size={86} color="#ffffff" />
              </View>
            ) : null}

            <View style={styles.dragPillWrap}>
              <View style={[styles.dragPill, { backgroundColor: 'rgba(255,255,255,0.42)' }]} />
            </View>

            <View style={styles.header}>
              <TouchableOpacity
                onPress={() => {
                  triggerLightTap();
                  onClose();
                }}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel={canGoBackFeature ? 'Volver atrás' : 'Cerrar'}
              >
                <Ionicons
                  name={canGoBackFeature ? 'chevron-back' : 'chevron-down'}
                  size={20}
                  color="#ffffff"
                />
              </TouchableOpacity>

              <View style={styles.titleWrap}>
                <View style={styles.titleRow}>
                  {icon ? (
                    <View style={styles.headerIconPill}>
                      <Ionicons name={icon as any} size={15} color="#ffffff" />
                    </View>
                  ) : null}
                  <Text
                    style={styles.title}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {title}
                  </Text>
                </View>
                {subtitle ? (
                  <Text
                    style={styles.subtitle}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>

              {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
            </View>
          </LinearGradient>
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

/** Tarjeta básica temática reutilizable dentro de los modales. */
export const FeatureCard: React.FC<{ children: React.ReactNode; style?: any }> = ({ children, style }) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.shadow },
        style,
      ]}
    >
      {children}
    </View>
  );
};

/** Botón primario temático con degradado editorial y feedback háptico. */
export const FeatureButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: string;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
  style?: any;
}> = ({ label, onPress, icon, disabled, variant = 'primary', style }) => {
  const { colors, primaryColor } = useTheme();
  const fg = variant === 'ghost' ? colors.text : colors.primaryOn;

  const handlePress = () => {
    triggerLightTap();
    onPress();
  };

  if (variant === 'primary') {
    return (
      <TouchableOpacity
        onPress={handlePress}
        disabled={disabled}
        activeOpacity={0.86}
        style={[
          styles.btnGradientWrap,
          { shadowColor: primaryColor, opacity: disabled ? 0.5 : 1 },
          style,
        ]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <LinearGradient
          colors={[primaryColor, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.btn}
        >
          {icon ? <Ionicons name={icon as any} size={18} color={fg} /> : null}
          <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  const bg = variant === 'danger' ? colors.danger : colors.surfaceAlt;
  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.85}
      style={[
        styles.btn,
        {
          backgroundColor: bg,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: colors.border,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {icon ? <Ionicons name={icon as any} size={18} color={fg} /> : null}
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  heroHeaderGradient: {
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    overflow: 'hidden',
    position: 'relative',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  heroWatermark: {
    position: 'absolute',
    right: -14,
    bottom: -22,
    opacity: 0.12,
    transform: [{ rotate: '-14deg' }],
  },
  dragPillWrap: {
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 6,
  },
  dragPill: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 16,
    gap: 12,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconPill: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: FONTS.serif,
    color: '#ffffff',
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 3,
  },
  headerRight: { alignItems: 'flex-end' },
  content: { padding: 16, paddingBottom: 48, gap: 14 },
  contentNoScroll: { padding: 16 },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
  },
  btnGradientWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  btnText: { fontSize: 15, fontWeight: '800' },
});
