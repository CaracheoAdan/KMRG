import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../components/ui/Icon';
import { UserProfile } from '../types';
import { setCurrentProfile } from '../services/StorageService';
import {
  getConfiguredEmailForProfile,
  isSupabaseAuthEnabled,
  signInCoupleWithSupabaseAuth,
  signOutCoupleSupabaseAuth,
} from '../services/SupabaseAuthService';
import { useProfile } from '../contexts/ProfileContext';
import { useTheme } from '../contexts/ThemeContext';
import { FONTS, COLORS } from '../theme/designSystem';

// PIN de acceso privado de pareja (configurable vía variable de entorno)
const COUPLE_ACCESS_PIN = process.env.EXPO_PUBLIC_COUPLE_PIN || '2026';
const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;
const LOCKOUT_UNTIL_KEY = '@kmrg_auth_lockout_until';
const FAILED_ATTEMPTS_KEY = '@kmrg_auth_failed_attempts';

export const WelcomeAuthScreen: React.FC<{ onAuthenticated: (profile: UserProfile) => void }> = ({
  onAuthenticated,
}) => {
  const { getDisplayName, getAvatarUri } = useProfile();
  const { colors, isDark } = useTheme();
  const [selectedRole, setSelectedRole] = useState<UserProfile | null>(null);
  const [pin, setPin] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [pinError, setPinError] = useState(false);
  const supabaseAuthMode = isSupabaseAuthEnabled();
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const authScrollRef = useRef<any>(null);

  // Restaurar estado de bloqueo persistente al montar la pantalla
  useEffect(() => {
    AsyncStorage.multiGet([LOCKOUT_UNTIL_KEY, FAILED_ATTEMPTS_KEY])
      .then(([[, lockUntilRaw], [, attemptsRaw]]) => {
        if (attemptsRaw) {
          setFailedAttempts(Number(attemptsRaw) || 0);
        }
        if (lockUntilRaw) {
          const remaining = Math.ceil((Number(lockUntilRaw) - Date.now()) / 1000);
          if (remaining > 0) {
            setLockoutRemaining(remaining);
          } else {
            void AsyncStorage.multiRemove([LOCKOUT_UNTIL_KEY, FAILED_ATTEMPTS_KEY]);
          }
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const timer = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          setFailedAttempts(0);
          void AsyncStorage.multiRemove([LOCKOUT_UNTIL_KEY, FAILED_ATTEMPTS_KEY]);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutRemaining]);

  const handleSelectRole = (role: UserProfile) => {
    setSelectedRole(role);
    setPin('');
    setPinError(false);
    if (supabaseAuthMode) {
      setAuthEmail(getConfiguredEmailForProfile(role));
      setAuthPassword('');
    }
  };

  const registerFailedAttempt = async (title: string, message: string) => {
    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    setPinError(true);
    await AsyncStorage.setItem(FAILED_ATTEMPTS_KEY, String(nextAttempts));

    if (nextAttempts >= MAX_PIN_ATTEMPTS) {
      const lockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
      setLockoutRemaining(LOCKOUT_SECONDS);
      await AsyncStorage.setItem(LOCKOUT_UNTIL_KEY, String(lockUntil));
      Alert.alert(
        'Seguridad Activada',
        `Se alcanzó el límite de intentos. Espera ${LOCKOUT_SECONDS} segundos para volver a intentarlo.`
      );
    } else {
      Alert.alert(
        title,
        `${message} (${MAX_PIN_ATTEMPTS - nextAttempts} intentos restantes).`
      );
    }
  };

  const handleConfirm = async () => {
    if (!selectedRole || authBusy) return;

    if (lockoutRemaining > 0) {
      Alert.alert(
        'Acceso bloqueado temporalmente',
        `Demasiados intentos fallidos. Intenta de nuevo en ${lockoutRemaining} segundos.`
      );
      return;
    }

    if (supabaseAuthMode) {
      setAuthBusy(true);
      const res = await signInCoupleWithSupabaseAuth(authEmail, authPassword);
      setAuthBusy(false);
      if (!res.ok) {
        await registerFailedAttempt(
          'Acceso denegado',
          res.error || 'Verifica tu correo y contraseña'
        );
        return;
      }

      const expectedEmail = getConfiguredEmailForProfile(selectedRole);
      const signedInEmail = (res.email || authEmail).trim().toLowerCase();
      if (expectedEmail && signedInEmail !== expectedEmail) {
        await signOutCoupleSupabaseAuth();
        await registerFailedAttempt(
          'Cuenta no coincide con el perfil',
          `El correo ingresado no corresponde al perfil de ${selectedRole}`
        );
        return;
      }

      setFailedAttempts(0);
      await AsyncStorage.multiRemove([LOCKOUT_UNTIL_KEY, FAILED_ATTEMPTS_KEY]);
      await setCurrentProfile(selectedRole);
      onAuthenticated(selectedRole);
      return;
    }

    if (pin.trim() !== COUPLE_ACCESS_PIN) {
      await registerFailedAttempt(
        'Código incorrecto',
        'Verifica tu código privado de pareja'
      );
      return;
    }

    setFailedAttempts(0);
    await AsyncStorage.multiRemove([LOCKOUT_UNTIL_KEY, FAILED_ATTEMPTS_KEY]);
    await setCurrentProfile(selectedRole);
    onAuthenticated(selectedRole);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <LinearGradient
        colors={
          isDark
            ? [colors.background, colors.surfaceAlt, colors.background]
            : [colors.primaryLight, colors.background, '#fdf2f8']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, position: 'relative' }}
      >
      {/* Orbes ambientales decorativos */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -70,
          right: -60,
          width: 220,
          height: 220,
          borderRadius: 110,
          backgroundColor: `${colors.primary}18`,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: -80,
          left: -70,
          width: 240,
          height: 240,
          borderRadius: 120,
          backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(147, 51, 234, 0.09)',
        }}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={authScrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Encabezado */}
          <View style={styles.header}>
            <View style={[styles.logoBadge, { backgroundColor: isDark ? colors.surface : colors.primaryLight, borderColor: colors.border, borderWidth: 1 }]}>
              <Ionicons name="heart" size={14} color={colors.primary} />
              <Text style={[styles.logoText, { color: colors.primary }]}>KMRG</Text>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>Nuestra Historia</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Un espacio privado e íntimo para nosotros dos. Selecciona tu perfil para vincular este dispositivo.
            </Text>
          </View>

          {/* Selector de Perfil */}
          <View style={styles.heartsRow}>
            {/* Perfil: Javier */}
            <TouchableOpacity
              onPress={() => handleSelectRole('Javier')}
              style={[
                styles.heartCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                selectedRole === 'Javier' && {
                  borderColor: '#0284c7',
                  backgroundColor: isDark ? 'rgba(2, 132, 199, 0.16)' : '#f0f9ff',
                  transform: [{ scale: 1.03 }],
                },
              ]}
              activeOpacity={0.85}
            >
              <View style={[styles.heartCircle, { backgroundColor: isDark ? 'rgba(2, 132, 199, 0.25)' : '#e0f2fe', overflow: 'hidden' }]}>
                {getAvatarUri('Javier') ? (
                  <Image
                    source={{ uri: getAvatarUri('Javier')! }}
                    style={{ width: '100%', height: '100%', borderRadius: 48 }}
                  />
                ) : (
                  <Ionicons
                    name="heart"
                    size={42}
                    color={selectedRole === 'Javier' ? '#0284c7' : '#38bdf8'}
                  />
                )}
              </View>
              <Text style={[styles.roleName, { color: colors.text }, selectedRole === 'Javier' && styles.roleNameActiveBlue]}>
                {getDisplayName('Javier')}
              </Text>
              <Text style={[styles.roleSubtext, { color: colors.textMuted }]}>Perfil de Él</Text>
            </TouchableOpacity>

            {/* Perfil: Karla */}
            <TouchableOpacity
              onPress={() => handleSelectRole('Karla')}
              style={[
                styles.heartCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                selectedRole === 'Karla' && {
                  borderColor: '#9333ea',
                  backgroundColor: isDark ? 'rgba(147, 51, 234, 0.16)' : '#faf5ff',
                  transform: [{ scale: 1.03 }],
                },
              ]}
              activeOpacity={0.85}
            >
              <View style={[styles.heartCircle, { backgroundColor: isDark ? 'rgba(147, 51, 234, 0.25)' : '#f3e8ff', overflow: 'hidden' }]}>
                {getAvatarUri('Karla') ? (
                  <Image
                    source={{ uri: getAvatarUri('Karla')! }}
                    style={{ width: '100%', height: '100%', borderRadius: 48 }}
                  />
                ) : (
                  <Ionicons
                    name="heart"
                    size={42}
                    color={selectedRole === 'Karla' ? '#9333ea' : '#c084fc'}
                  />
                )}
              </View>
              <Text
                style={[
                  styles.roleName,
                  { color: colors.text },
                  selectedRole === 'Karla' && styles.roleNameActivePurple,
                ]}
              >
                {getDisplayName('Karla')}
              </Text>
              <Text style={[styles.roleSubtext, { color: colors.textMuted }]}>Perfil de Ella</Text>
            </TouchableOpacity>
          </View>

          {/* Formulario de PIN de Pareja */}
          {selectedRole && (
            <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.pinHeader}>
                <Ionicons name="lock-closed" size={18} color={colors.primary} />
                <Text style={[styles.pinTitle, { color: colors.text }]}>
                  {selectedRole === 'Karla'
                    ? `Bienvenida, ${getDisplayName('Karla')}`
                    : `Bienvenido, ${getDisplayName('Javier')}`}
                </Text>
              </View>
              <Text style={[styles.pinSubtitle, { color: colors.textSecondary }]}>
                {supabaseAuthMode
                  ? 'Inicia sesión con tu cuenta privada de pareja para vincular este teléfono:'
                  : 'Ingresa el código privado de pareja para autorizar este teléfono:'}
              </Text>

              {supabaseAuthMode ? (
                <>
                  <TextInput
                    value={authEmail}
                    onChangeText={(val) => {
                      setAuthEmail(val);
                      setPinError(false);
                    }}
                    placeholder="correo@ejemplo.com"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={!authBusy && lockoutRemaining === 0}
                    style={[
                      styles.pinInput,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        color: colors.text,
                        fontSize: 15,
                        letterSpacing: 0,
                        marginBottom: 10,
                      },
                    ]}
                  />
                  <TextInput
                    value={authPassword}
                    onChangeText={(val) => {
                      setAuthPassword(val);
                      setPinError(false);
                    }}
                    onFocus={() => setTimeout(() => authScrollRef.current?.scrollToEnd({ animated: true }), 180)}
                    placeholder="Contraseña"
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry
                    autoCapitalize="none"
                    editable={!authBusy && lockoutRemaining === 0}
                    style={[
                      styles.pinInput,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        color: colors.text,
                        fontSize: 15,
                        letterSpacing: 0,
                      },
                      pinError && styles.pinInputError,
                    ]}
                  />
                </>
              ) : (
                <TextInput
                  value={pin}
                  onChangeText={(val) => {
                    setPin(val.replace(/[^0-9]/g, ''));
                    setPinError(false);
                  }}
                  onFocus={() => setTimeout(() => authScrollRef.current?.scrollToEnd({ animated: true }), 180)}
                  placeholder="••••"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry
                  keyboardType="numeric"
                  maxLength={8}
                  editable={lockoutRemaining === 0}
                  style={[
                    styles.pinInput,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border, color: colors.text },
                    pinError && styles.pinInputError,
                  ]}
                  autoFocus
                />
              )}

              <TouchableOpacity
                onPress={() => void handleConfirm()}
                disabled={lockoutRemaining > 0}
                style={[
                  styles.confirmButton,
                  {
                    backgroundColor:
                      lockoutRemaining > 0
                        ? '#adb5bd'
                        : selectedRole === 'Karla'
                        ? '#9333ea'
                        : '#0284c7',
                  },
                ]}
                activeOpacity={0.85}
              >
                <Ionicons
                  name={lockoutRemaining > 0 ? 'time-outline' : 'checkmark-circle'}
                  size={18}
                  color="#ffffff"
                />
                <Text style={styles.confirmButtonText}>
                  {lockoutRemaining > 0
                    ? `Bloqueado (${lockoutRemaining}s)`
                    : 'Entrar a Nuestro Espacio'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Pie informativo */}
          <View style={styles.footer}>
            <Text style={[styles.footerNote, { color: colors.textMuted }]}>
              Conexión protegida. Una vez vinculado, este teléfono conservará tu sesión activa.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollContent: {
    padding: 24,
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f3e8ff',
    marginBottom: 12,
  },
  logoText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#9333ea',
    letterSpacing: 2,
    fontFamily: FONTS.sans,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: FONTS.serif,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontFamily: FONTS.sans,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 290,
    lineHeight: 22,
  },
  heartsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    marginBottom: 24,
  },
  heartCard: {
    flex: 1,
    maxWidth: 155,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#f1f3f5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  heartCardActiveBlue: {
    borderColor: '#0284c7',
    backgroundColor: '#f0f9ff',
    transform: [{ scale: 1.03 }],
  },
  heartCardActivePurple: {
    borderColor: '#9333ea',
    backgroundColor: '#faf5ff',
    transform: [{ scale: 1.03 }],
  },
  heartCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  roleName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: FONTS.serif,
  },
  roleNameActiveBlue: {
    color: '#0284c7',
  },
  roleNameActivePurple: {
    color: '#9333ea',
  },
  roleSubtext: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontFamily: FONTS.sans,
    marginTop: 3,
    fontWeight: '600',
  },
  pinCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginTop: 8,
  },
  pinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  pinTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: FONTS.sans,
  },
  pinSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontFamily: FONTS.sans,
    marginBottom: 14,
    lineHeight: 18,
  },
  pinInput: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 18,
    color: COLORS.textPrimary,
    fontFamily: FONTS.sans,
    textAlign: 'center',
    letterSpacing: 6,
    fontWeight: '700',
    marginBottom: 14,
  },
  pinInputError: {
    borderColor: '#ef4444',
    backgroundColor: '#fee2e2',
  },
  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 3,
  },
  confirmButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
    fontFamily: FONTS.sans,
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  footerNote: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: FONTS.sans,
    textAlign: 'center',
    maxWidth: 290,
    lineHeight: 16,
  },
});
