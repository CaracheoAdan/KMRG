import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '../ui/Icon';
import { useTheme } from '../../contexts/ThemeContext';
import { useProfile } from '../../contexts/ProfileContext';
import {
  FeatureCard,
  FeatureModalProps,
  FeatureModalShell,
} from './FeatureModalShell';
import {
  CoupleLinkRecord,
  createCoupleInviteCode,
  formatCoupleInviteCode,
  getCurrentSupabaseUser,
  getMyCoupleLink,
  isSupabaseAuthEnabled,
  joinCoupleWithInviteCode,
} from '../../services/SupabaseAuthService';
import {
  authenticateAppLock,
  BiometricCapability,
  DEFAULT_GRACE_SECONDS,
  getAppLockSettings,
  getBiometricCapability,
  GRACE_PERIOD_OPTIONS,
  setAppLockEnabled,
  setAppLockGraceSeconds,
  subscribeAppLockSettings,
} from '../../services/feature/appLockService';

export const SecuritySettingsModal: React.FC<FeatureModalProps> = ({ visible, onClose }) => {
  const { colors, primaryColor } = useTheme();
  const { profile } = useProfile();
  const [enabled, setEnabled] = useState(false);
  const [graceSeconds, setGraceSeconds] = useState(DEFAULT_GRACE_SECONDS);
  const [capability, setCapability] = useState<BiometricCapability>({
    available: false,
    hasHardware: false,
    isEnrolled: false,
    supportedTypes: [],
    label: 'Verificando sensor...',
  });
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [coupleLink, setCoupleLink] = useState<CoupleLinkRecord | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [pairBusy, setPairBusy] = useState(false);

  const refreshState = useCallback(async () => {
    const [settings, cap, user, linkRes] = await Promise.all([
      getAppLockSettings(),
      getBiometricCapability(),
      getCurrentSupabaseUser(),
      getMyCoupleLink(),
    ]);
    setEnabled(settings.enabled);
    setGraceSeconds(settings.graceSeconds);
    setCapability(cap);
    setAuthEmail(user?.email || null);
    setCoupleLink(linkRes.link ?? null);
  }, []);

  const handleGenerateCode = async () => {
    if (!profile || pairBusy) return;
    setPairBusy(true);
    const res = await createCoupleInviteCode(profile);
    setPairBusy(false);
    if (!res.ok || !res.link) {
      Alert.alert('No se pudo generar', res.error || 'Inicia sesión con tu correo primero.');
      return;
    }
    setCoupleLink(res.link);
  };

  const handleShareCode = async () => {
    if (!coupleLink?.invite_code) return;
    try {
      await Share.share({
        message: `💖 Código para conectar nuestras cuentas en KMRG: ${coupleLink.invite_code}`,
      });
    } catch {}
  };

  const handleJoinCode = async () => {
    if (!profile || pairBusy) return;
    const formatted = formatCoupleInviteCode(joinCodeInput);
    if (!formatted) return;
    setPairBusy(true);
    const res = await joinCoupleWithInviteCode(formatted, profile);
    setPairBusy(false);
    if (!res.ok || !res.link) {
      Alert.alert('No se pudo conectar', res.error || 'Verifica el código.');
      return;
    }
    setCoupleLink(res.link);
    setJoinCodeInput('');
    Alert.alert('¡Conectados! 💖', 'Sus cuentas ya están enlazadas en KMRG.');
  };

  useEffect(() => {
    if (visible) {
      setStatusMessage(null);
      void refreshState();
    }
  }, [visible, refreshState]);

  useEffect(() => {
    const unsub = subscribeAppLockSettings((next) => {
      setEnabled(next.enabled);
      setGraceSeconds(next.graceSeconds);
    });
    return unsub;
  }, []);

  const handleToggleLock = async (nextValue: boolean) => {
    if (busy) return;
    setStatusMessage(null);

    if (nextValue && !capability.available) {
      setStatusMessage(
        'Para activar el bloqueo primero configura Face ID, Touch ID o tu huella digital en los Ajustes del teléfono.'
      );
      return;
    }

    setBusy(true);
    try {
      const prompt = nextValue
        ? 'Confirma tu identidad para activar el bloqueo de KMRG'
        : 'Confirma tu identidad para desactivar el bloqueo de KMRG';
      const ok = await authenticateAppLock(prompt);
      if (!ok) {
        setStatusMessage('No se completó la verificación biométrica.');
        return;
      }
      await setAppLockEnabled(nextValue);
      setEnabled(nextValue);
      setStatusMessage(
        nextValue
          ? 'Bloqueo biométrico activado correctamente.'
          : 'Bloqueo biométrico desactivado.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSelectGrace = async (seconds: number) => {
    setGraceSeconds(seconds);
    await setAppLockGraceSeconds(seconds);
  };

  return (
    <FeatureModalShell
      visible={visible}
      onClose={onClose}
      title="Seguridad y Privacidad"
      subtitle="Protege sus cartas, fotos y recuerdos con biometría"
      icon="shield-checkmark-outline"
    >
      {/* Cuenta y Conexión de Pareja */}
      {isSupabaseAuthEnabled() && (
        <FeatureCard>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.badgeCircle,
                {
                  backgroundColor:
                    coupleLink?.status === 'connected'
                      ? `${colors.success}20`
                      : `${primaryColor}20`,
                },
              ]}
            >
              <Ionicons
                name={coupleLink?.status === 'connected' ? 'heart' : 'mail-outline'}
                size={22}
                color={coupleLink?.status === 'connected' ? colors.success : primaryColor}
              />
            </View>
            <View style={styles.statusTextCol}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {coupleLink?.status === 'connected'
                  ? 'Cuentas conectadas 💖'
                  : 'Conexión de pareja por correo'}
              </Text>
              <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                {authEmail
                  ? `Sesión activa: ${authEmail}`
                  : 'Cierra sesión desde tu perfil para iniciar con tu correo verificado.'}
              </Text>
            </View>
          </View>

          {coupleLink?.status === 'connected' ? (
            <View
              style={[
                styles.noticeBox,
                { backgroundColor: `${colors.success}14`, borderColor: `${colors.success}40` },
              ]}
            >
              <Ionicons name="checkmark-circle" size={16} color={colors.success} />
              <Text style={[styles.noticeText, { color: colors.text }]}>
                Conectados ({coupleLink.javier_email || 'Javier'} ↔ {coupleLink.karla_email || 'Karla'}). Código: {coupleLink.invite_code}
              </Text>
            </View>
          ) : authEmail ? (
            <View style={{ marginTop: 12, gap: 10 }}>
              {coupleLink?.invite_code ? (
                <View style={[styles.pairCodeBox, { backgroundColor: colors.surfaceAlt, borderColor: primaryColor }]}>
                  <Text style={[styles.pairCodeLabel, { color: colors.textMuted }]}>
                    COMPARTE ESTE CÓDIGO CON TU PAREJA
                  </Text>
                  <Text style={[styles.pairCodeValue, { color: primaryColor }]}>
                    {coupleLink.invite_code}
                  </Text>
                  <View style={styles.pairButtonsRow}>
                    <TouchableOpacity
                      onPress={() => void handleShareCode()}
                      style={[styles.pairBtn, { backgroundColor: primaryColor }]}
                    >
                      <Ionicons name="share-social" size={14} color="#ffffff" />
                      <Text style={styles.pairBtnText}>Compartir</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => void refreshState()}
                      style={[styles.pairBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}
                    >
                      <Ionicons name="refresh" size={14} color={colors.text} />
                      <Text style={[styles.pairBtnText, { color: colors.text }]}>Actualizar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => void handleGenerateCode()}
                  disabled={pairBusy}
                  style={[styles.pairFullBtn, { backgroundColor: primaryColor }]}
                >
                  <Ionicons name="heart" size={16} color="#ffffff" />
                  <Text style={styles.pairBtnText}>
                    {pairBusy ? 'Generando...' : 'Generar código de conexión'}
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.joinRow}>
                <TextInput
                  value={joinCodeInput}
                  onChangeText={setJoinCodeInput}
                  placeholder="Código KMRG-1234"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  maxLength={12}
                  style={[
                    styles.joinInput,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border, color: colors.text },
                  ]}
                />
                <TouchableOpacity
                  onPress={() => void handleJoinCode()}
                  disabled={pairBusy || !joinCodeInput.trim()}
                  style={[
                    styles.pairBtn,
                    {
                      backgroundColor:
                        pairBusy || !joinCodeInput.trim() ? '#adb5bd' : colors.success,
                      paddingHorizontal: 14,
                    },
                  ]}
                >
                  <Text style={styles.pairBtnText}>Conectar</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </FeatureCard>
      )}

      {/* Estado de capacidad biométrica */}
      <FeatureCard>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.badgeCircle,
              {
                backgroundColor: capability.available
                  ? `${colors.success}20`
                  : `${colors.warning}20`,
              },
            ]}
          >
            <Ionicons
              name={capability.available ? 'finger-print' : 'alert-circle-outline'}
              size={24}
              color={capability.available ? colors.success : colors.warning}
            />
          </View>
          <View style={styles.statusTextCol}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Estado biométrico del dispositivo
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
              {capability.label}
            </Text>
          </View>
        </View>
      </FeatureCard>

      {/* Interruptor principal */}
      <FeatureCard>
        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Bloqueo con huella o Face ID
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
              Solicita tu huella, rostro o código al abrir KMRG o regresar a la app.
            </Text>
          </View>
          <Switch
            value={enabled}
            onValueChange={(v) => void handleToggleLock(v)}
            disabled={busy || (!capability.available && !enabled)}
            trackColor={{ false: colors.border, true: `${primaryColor}80` }}
            thumbColor={enabled ? primaryColor : colors.surfaceAlt}
          />
        </View>

        {statusMessage ? (
          <View
            style={[
              styles.noticeBox,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Ionicons name="information-circle-outline" size={16} color={primaryColor} />
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              {statusMessage}
            </Text>
          </View>
        ) : null}
      </FeatureCard>

      {/* Selección de tiempo de gracia */}
      <FeatureCard>
        <Text style={[styles.sectionHeader, { color: colors.text }]}>
          Tiempo de gracia al salir de la app
        </Text>
        <Text style={[styles.cardSubtitle, { color: colors.textSecondary, marginBottom: 12 }]}>
          Elige cuánto tiempo puede estar KMRG en segundo plano antes de volver a pedir desbloqueo.
        </Text>

        <View style={styles.optionsList}>
          {GRACE_PERIOD_OPTIONS.map((opt) => {
            const selected = graceSeconds === opt.seconds;
            return (
              <TouchableOpacity
                key={opt.seconds}
                onPress={() => void handleSelectGrace(opt.seconds)}
                activeOpacity={0.8}
                style={[
                  styles.optionRow,
                  {
                    backgroundColor: selected ? `${primaryColor}14` : colors.surfaceAlt,
                    borderColor: selected ? primaryColor : colors.border,
                  },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
              >
                <View style={styles.optionTextCol}>
                  <Text
                    style={[
                      styles.optionLabel,
                      { color: selected ? primaryColor : colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <Text style={[styles.optionDesc, { color: colors.textMuted }]}>
                    {opt.description}
                  </Text>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={selected ? primaryColor : colors.textMuted}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </FeatureCard>
    </FeatureModalShell>
  );
};

const styles = StyleSheet.create({
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badgeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTextCol: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchInfo: {
    flex: 1,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '700',
  },
  optionsList: {
    gap: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  optionTextCol: {
    flex: 1,
    paddingRight: 8,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  optionDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  pairCodeBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  pairCodeLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  pairCodeValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 3,
    marginVertical: 4,
  },
  pairButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  pairBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pairFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
  },
  pairBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  joinRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  joinInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
});
