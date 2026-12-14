import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Alert as RNAlert,
  AlertButton,
  AlertOptions,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from './ui/Icon';
import { useTheme } from '../contexts/ThemeContext';
import { PressableScale, useReducedMotion } from './ui/Kit';
import { FONT_FAMILY, RADII, SPACE, TYPE_SCALE, elevation } from '../theme/designSystem';
import { DURATIONS, SPRINGS } from '../theme/motion';

export interface AlertConfig {
  title: string;
  message?: string;
  buttons?: AlertButton[];
  options?: AlertOptions;
  customIcon?: string;
  badgeText?: string;
}

interface AlertContextType {
  showAlert: (config: AlertConfig) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType>({
  showAlert: () => {},
  hideAlert: () => {},
});

export const useAlert = () => useContext(AlertContext);

// Referencia global para interceptar RNAlert.alert
let globalShowAlert: ((config: AlertConfig) => void) | null = null;

export const CustomAlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { colors, primaryColor } = useTheme();
  const reducedMotion = useReducedMotion();
  const [config, setConfig] = useState<AlertConfig | null>(null);
  const [visible, setVisible] = useState(false);

  const scaleAnim = useSharedValue(0.92);
  const opacityAnim = useSharedValue(0);

  const showAlert = useCallback(
    (newConfig: AlertConfig) => {
      setConfig(newConfig);
      setVisible(true);
      if (reducedMotion) {
        scaleAnim.value = 1;
        opacityAnim.value = 1;
        return;
      }
      scaleAnim.value = 0.9;
      opacityAnim.value = 0;
      opacityAnim.value = withTiming(1, {
        duration: DURATIONS.fast,
        easing: Easing.out(Easing.cubic),
      });
      scaleAnim.value = withSpring(1, SPRINGS.snappy);
    },
    [reducedMotion, scaleAnim, opacityAnim],
  );

  const finishHide = useCallback((onHidden?: () => void) => {
    setVisible(false);
    setConfig(null);
    if (onHidden) onHidden();
  }, []);

  const hideAlert = useCallback(
    (onHidden?: () => void) => {
      if (reducedMotion) {
        finishHide(onHidden);
        return;
      }
      scaleAnim.value = withTiming(0.94, { duration: 140 });
      opacityAnim.value = withTiming(0, { duration: 150 }, (finished) => {
        if (finished) runOnJS(finishHide)(onHidden);
      });
    },
    [reducedMotion, scaleAnim, opacityAnim, finishHide],
  );

  useEffect(() => {
    globalShowAlert = showAlert;

    // Interceptar Alert.alert nativo de React Native para que todas las pantallas
    // muestren automáticamente la ventana emergente con diseño Velada y color del tema
    const originalAlert = RNAlert.alert;
    RNAlert.alert = (
      title: string,
      message?: string,
      buttons?: AlertButton[],
      options?: AlertOptions,
    ) => {
      if (globalShowAlert) {
        globalShowAlert({
          title,
          message,
          buttons: buttons && buttons.length > 0 ? buttons : [{ text: 'Aceptar' }],
          options,
        });
      } else {
        originalAlert(title, message, buttons, options);
      }
    };

    return () => {
      globalShowAlert = null;
      RNAlert.alert = originalAlert;
    };
  }, [showAlert]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: opacityAnim.value,
  }));

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: opacityAnim.value,
    transform: [{ scale: scaleAnim.value }],
  }));

  // Determinar icono, estilo y temática del modal según el texto y contexto
  const getAlertEmblem = () => {
    if (!config) return { icon: 'sparkles', color: primaryColor, isSealed: false };

    if (config.customIcon) {
      return { icon: config.customIcon, color: primaryColor, isSealed: false };
    }

    const lowerTitle = (config.title || '').toLowerCase();
    const lowerMsg = (config.message || '').toLowerCase();
    const combined = `${lowerTitle} ${lowerMsg}`;

    // Caso 1: Carta Sellada, Candado o Cápsula del Tiempo
    if (
      combined.includes('sellad') ||
      combined.includes('candado') ||
      combined.includes('cápsula') ||
      combined.includes('capsula') ||
      combined.includes('sobre cerrado') ||
      combined.includes('lock')
    ) {
      return { icon: 'lock-closed', color: primaryColor, isSealed: true };
    }

    // Caso 2: Acción destructiva / Eliminar
    const hasDestructive = config.buttons?.some((b) => b.style === 'destructive');
    if (
      hasDestructive ||
      combined.includes('eliminar') ||
      combined.includes('borrar') ||
      combined.includes('quitar') ||
      combined.includes('¿estás seguro') ||
      combined.includes('estas seguro')
    ) {
      return { icon: 'trash-outline', color: colors.danger, isSealed: false };
    }

    // Caso 3: Error
    if (combined.includes('error') || combined.includes('falló') || combined.includes('fallo')) {
      return { icon: 'alert-circle-outline', color: colors.danger, isSealed: false };
    }

    // Caso 4: Advertencia / Permiso
    if (
      combined.includes('permiso') ||
      combined.includes('requerido') ||
      combined.includes('incompleto') ||
      combined.includes('aviso')
    ) {
      return { icon: 'alert-circle-outline', color: colors.warning, isSealed: false };
    }

    // Caso 5: Éxito / Amor / Latido / Perfil
    if (
      combined.includes('guardado') ||
      combined.includes('éxito') ||
      combined.includes('exito') ||
      combined.includes('latido') ||
      combined.includes('perfil') ||
      combined.includes('amor')
    ) {
      return { icon: 'heart', color: primaryColor, isSealed: false };
    }

    // Por defecto
    return { icon: 'sparkles', color: primaryColor, isSealed: false };
  };

  const emblem = getAlertEmblem();
  const buttons =
    config?.buttons && config.buttons.length > 0 ? config.buttons : [{ text: 'Entendido' }];

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}

      <Modal
        visible={visible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => {
          if (config?.options?.cancelable !== false) {
            hideAlert();
          }
        }}
      >
        <View style={styles.overlay}>
          <Animated.View
            style={[
              styles.backdrop,
              { backgroundColor: colors.overlay },
              backdropStyle,
            ]}
          />

          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: emblem.isSealed ? `${primaryColor}35` : colors.hairline,
              },
              elevation(3, colors),
              cardAnimStyle,
            ]}
          >
            {/* Emblema con halo cálido */}
            <View
              style={[
                styles.emblemHalo,
                {
                  backgroundColor: `${emblem.color}16`,
                  borderColor: `${emblem.color}30`,
                },
              ]}
            >
              <View
                style={[
                  styles.emblemInner,
                  {
                    backgroundColor: emblem.color,
                  },
                ]}
              >
                <Ionicons name={emblem.icon} size={26} color="#ffffff" />
              </View>
            </View>

            {/* Badge opcional de Carta Sellada */}
            {emblem.isSealed && (
              <View
                style={[
                  styles.sealedBadge,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: `${primaryColor}32`,
                  },
                ]}
              >
                <Ionicons name="sparkles" size={11} color={primaryColor} />
                <Text style={[styles.sealedBadgeText, { color: primaryColor }]}>
                  {config?.badgeText || 'PROTEGIDO CON AMOR'}
                </Text>
              </View>
            )}

            {/* Título editorial */}
            <Text style={[styles.title, { color: colors.text }]}>{config?.title}</Text>

            {/* Mensaje descriptivo */}
            {Boolean(config?.message) && (
              <Text style={[styles.message, { color: colors.textSecondary }]}>
                {config?.message}
              </Text>
            )}

            {/* Fila o columna de botones */}
            <View
              style={[
                styles.buttonContainer,
                buttons.length > 2 && { flexDirection: 'column' },
              ]}
            >
              {buttons.map((btn, index) => {
                const isCancel = btn.style === 'cancel';
                const isDestructive = btn.style === 'destructive';
                const isPrimary = !isCancel && !isDestructive;

                let btnBg = primaryColor;
                let textColor = colors.primaryOn;

                if (isCancel) {
                  btnBg = colors.surfaceAlt;
                  textColor = colors.textSecondary;
                } else if (isDestructive) {
                  btnBg = colors.isDark ? 'rgba(251, 113, 133, 0.18)' : '#FBEAEF';
                  textColor = colors.danger;
                }

                return (
                  <PressableScale
                    key={`btn-${index}-${btn.text}`}
                    onPress={() => {
                      hideAlert(() => {
                        if (btn.onPress) btn.onPress();
                      });
                    }}
                    haptic
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: btnBg,
                        flex: buttons.length <= 2 ? 1 : undefined,
                        width: buttons.length > 2 ? '100%' : undefined,
                      },
                      isCancel && {
                        borderWidth: 1,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionBtnText,
                        {
                          color: textColor,
                          fontFamily: isPrimary ? FONT_FAMILY.sansSemi : FONT_FAMILY.sansMedium,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {btn.text}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
    </AlertContext.Provider>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE[6],
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    width: '100%',
    maxWidth: 344,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACE[6],
    paddingTop: SPACE[6],
    paddingBottom: SPACE[5],
    alignItems: 'center',
    borderWidth: 1,
  },
  emblemHalo: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: SPACE[3],
  },
  emblemInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
    marginBottom: SPACE[2],
  },
  sealedBadgeText: {
    ...TYPE_SCALE.overline,
    fontSize: 10,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.3,
    marginBottom: SPACE[2],
  },
  message: {
    ...TYPE_SCALE.callout,
    textAlign: 'center',
    marginBottom: SPACE[5],
    paddingHorizontal: 4,
  },
  buttonContainer: {
    width: '100%',
    flexDirection: 'row',
    gap: SPACE[2],
    alignItems: 'center',
  },
  actionBtn: {
    paddingVertical: SPACE[3],
    paddingHorizontal: SPACE[3],
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  actionBtnText: {
    fontSize: 14,
  },
});
