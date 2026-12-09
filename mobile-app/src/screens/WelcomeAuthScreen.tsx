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
  Share,
  ActivityIndicator,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../components/ui/Icon';
import { UserProfile } from '../types';
import { setCurrentProfile } from '../services/StorageService';
import {
  completeAuthFromDeepLinkUrl,
  CoupleLinkRecord,
  createCoupleInviteCode,
  formatCoupleInviteCode,
  getConfiguredEmailForProfile,
  getMyCoupleLink,
  isSupabaseAuthEnabled,
  joinCoupleWithInviteCode,
  resendSignupOtpCode,
  signInCoupleWithSupabaseAuth,
  signOutCoupleSupabaseAuth,
  signUpCoupleWithEmail,
  verifyEmailOtpCode,
} from '../services/SupabaseAuthService';
import { useProfile } from '../contexts/ProfileContext';
import { useTheme } from '../contexts/ThemeContext';
import { FONTS, COLORS } from '../theme/designSystem';

// PIN de acceso privado de pareja (solo si EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=false)
const COUPLE_ACCESS_PIN = process.env.EXPO_PUBLIC_COUPLE_PIN || '2026';
const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;
const RESEND_COOLDOWN_SECONDS = 30;
const LOCKOUT_UNTIL_KEY = '@kmrg_auth_lockout_until';
const FAILED_ATTEMPTS_KEY = '@kmrg_auth_failed_attempts';

type AuthMode = 'login' | 'register';
type AuthStep = 'credentials' | 'verify_otp' | 'pair_couple';

export const WelcomeAuthScreen: React.FC<{ onAuthenticated: (profile: UserProfile) => void }> = ({
  onAuthenticated,
}) => {
  const { getDisplayName, getAvatarUri } = useProfile();
  const { colors, isDark } = useTheme();
  const [selectedRole, setSelectedRole] = useState<UserProfile | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authStep, setAuthStep] = useState<AuthStep>('credentials');
  const [pin, setPin] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [coupleLink, setCoupleLink] = useState<CoupleLinkRecord | null>(null);
  const [partnerCodeInput, setPartnerCodeInput] = useState('');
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

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Capturar automáticamente el enlace de confirmación `kmrg://auth-callback` al tocar el correo
  useEffect(() => {
    if (!supabaseAuthMode) return;
    const handleIncomingUrl = async (url?: string | null) => {
      if (!url || !url.includes('auth-callback')) return;
      setAuthBusy(true);
      const res = await completeAuthFromDeepLinkUrl(url);
      setAuthBusy(false);
      if (!res.ok) {
        Alert.alert('Enlace no válido', res.error || 'Solicita un nuevo correo de confirmación.');
        return;
      }
      const roleToUse: UserProfile = selectedRole || 'Javier';
      if (!selectedRole) setSelectedRole(roleToUse);
      Alert.alert('¡Correo confirmado! 💖', 'Tu cuenta quedó verificada.');
      await completeSignInAndCheckPairing(roleToUse);
    };

    void Linking.getInitialURL().then((url) => handleIncomingUrl(url));
    const sub = Linking.addEventListener('url', (event) => {
      void handleIncomingUrl(event.url);
    });
    return () => sub.remove();
  }, [supabaseAuthMode, selectedRole]);

  const roleAccent = selectedRole === 'Karla' ? '#9333ea' : '#0284c7';

  const handleSelectRole = (role: UserProfile) => {
    setSelectedRole(role);
    setPin('');
    setPinError(false);
    setAuthStep('credentials');
    setOtpCode('');
    if (supabaseAuthMode) {
      const configured = getConfiguredEmailForProfile(role);
      if (configured) setAuthEmail(configured);
      setAuthPassword('');
      setConfirmPassword('');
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

  const completeSignInAndCheckPairing = async (role: UserProfile) => {
    setFailedAttempts(0);
    await AsyncStorage.multiRemove([LOCKOUT_UNTIL_KEY, FAILED_ATTEMPTS_KEY]);

    const linkRes = await getMyCoupleLink();
    if (linkRes.ok && linkRes.link?.status === 'connected') {
      await setCurrentProfile(role);
      onAuthenticated(role);
      return;
    }

    setCoupleLink(linkRes.link ?? null);
    setAuthStep('pair_couple');
  };

  const handleConfirmCredentials = async () => {
    if (!selectedRole || authBusy) return;

    if (lockoutRemaining > 0) {
      Alert.alert(
        'Acceso bloqueado temporalmente',
        `Demasiados intentos fallidos. Intenta de nuevo en ${lockoutRemaining} segundos.`
      );
      return;
    }

    if (supabaseAuthMode) {
      const expectedEmail = getConfiguredEmailForProfile(selectedRole);
      const cleanEmail = authEmail.trim().toLowerCase();

      if (authMode === 'register') {
        if (!cleanEmail || !cleanEmail.includes('@')) {
          Alert.alert('Correo inválido', 'Ingresa un correo electrónico válido.');
          return;
        }
        if (authPassword.length < 6) {
          Alert.alert('Contraseña corta', 'Usa al menos 6 caracteres para tu contraseña.');
          return;
        }
        if (authPassword !== confirmPassword) {
          Alert.alert('Contraseñas distintas', 'Las contraseñas no coinciden.');
          return;
        }
        if (expectedEmail && cleanEmail !== expectedEmail) {
          Alert.alert(
            'Correo no coincide',
            `Este perfil está configurado para el correo de ${selectedRole}.`
          );
          return;
        }

        setAuthBusy(true);
        const res = await signUpCoupleWithEmail(cleanEmail, authPassword, selectedRole);
        setAuthBusy(false);

        if (!res.ok) {
          Alert.alert('No se pudo crear la cuenta', res.error || 'Intenta de nuevo.');
          return;
        }

        if (res.needsVerification) {
          setOtpCode('');
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
          setAuthStep('verify_otp');
          Alert.alert(
            'Código enviado a tu correo',
            `Revisa ${cleanEmail} e ingresa el código de 6 dígitos para verificar tu cuenta.`
          );
          return;
        }

        await completeSignInAndCheckPairing(selectedRole);
        return;
      }

      // Modo Iniciar sesión
      setAuthBusy(true);
      const res = await signInCoupleWithSupabaseAuth(cleanEmail, authPassword);
      setAuthBusy(false);

      if (!res.ok) {
        if (res.needsVerification) {
          setOtpCode('');
          setAuthStep('verify_otp');
          Alert.alert(
            'Verifica tu correo',
            'Tu cuenta aún necesita confirmar el código enviado a tu correo. Puedes ingresarlo ahora o reenviar uno nuevo.'
          );
          return;
        }
        await registerFailedAttempt(
          'Acceso denegado',
          res.error || 'Verifica tu correo y contraseña'
        );
        return;
      }

      const signedInEmail = (res.email || cleanEmail).trim().toLowerCase();
      if (expectedEmail && signedInEmail !== expectedEmail) {
        await signOutCoupleSupabaseAuth();
        await registerFailedAttempt(
          'Cuenta no coincide con el perfil',
          `El correo ingresado no corresponde al perfil de ${selectedRole}`
        );
        return;
      }

      await completeSignInAndCheckPairing(selectedRole);
      return;
    }

    // Modo PIN local (solo cuando EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=false)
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

  const handleVerifyOtp = async () => {
    if (!selectedRole || authBusy) return;
    setAuthBusy(true);
    const res = await verifyEmailOtpCode(authEmail, otpCode);
    setAuthBusy(false);

    if (!res.ok) {
      setPinError(true);
      Alert.alert('Código no válido', res.error || 'Verifica el código de 6 dígitos.');
      return;
    }

    Alert.alert('¡Correo verificado!', 'Tu cuenta ya quedó verificada. Ahora conectemos sus cuentas.');
    await completeSignInAndCheckPairing(selectedRole);
  };

  const handleCheckEmailConfirmed = async () => {
    if (!selectedRole || authBusy) return;
    setAuthBusy(true);
    const res = await signInCoupleWithSupabaseAuth(authEmail, authPassword);
    setAuthBusy(false);
    if (!res.ok) {
      Alert.alert(
        'Aún sin confirmar',
        res.needsVerification
          ? 'Todavía no aparece confirmado tu correo. Abre el correo de Supabase y toca "Confirm email address", luego vuelve aquí.'
          : res.error || 'No se pudo iniciar sesión.'
      );
      return;
    }
    Alert.alert('¡Correo verificado! 💖', 'Tu cuenta ya está activa.');
    await completeSignInAndCheckPairing(selectedRole);
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || authBusy) return;
    setAuthBusy(true);
    const res = await resendSignupOtpCode(authEmail);
    setAuthBusy(false);
    if (!res.ok) {
      Alert.alert('No se pudo reenviar', res.error || 'Intenta en unos segundos.');
      return;
    }
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    Alert.alert('Código reenviado', `Enviamos un nuevo código de verificación a ${authEmail.trim()}.`);
  };

  const handleGenerateInvite = async () => {
    if (!selectedRole || authBusy) return;
    setAuthBusy(true);
    const res = await createCoupleInviteCode(selectedRole);
    setAuthBusy(false);
    if (!res.ok || !res.link) {
      Alert.alert('No se pudo generar el código', res.error || 'Intenta de nuevo.');
      return;
    }
    setCoupleLink(res.link);
  };

  const handleShareInvite = async () => {
    if (!coupleLink?.invite_code) return;
    try {
      await Share.share({
        message: `💖 Código para conectar nuestras cuentas en KMRG: ${coupleLink.invite_code}`,
      });
    } catch {}
  };

  const handleJoinWithCode = async () => {
    if (!selectedRole || authBusy) return;
    const formatted = formatCoupleInviteCode(partnerCodeInput);
    if (!formatted) {
      Alert.alert('Código vacío', 'Ingresa el código KMRG-XXXX que te compartió tu pareja.');
      return;
    }
    setAuthBusy(true);
    const res = await joinCoupleWithInviteCode(formatted, selectedRole);
    setAuthBusy(false);
    if (!res.ok || !res.link) {
      Alert.alert('No se pudo conectar', res.error || 'Verifica el código con tu pareja.');
      return;
    }
    setCoupleLink(res.link);
    if (res.link.status === 'connected') {
      Alert.alert('¡Conectados! 💖', 'Sus cuentas ya están vinculadas. Todos sus datos siguen intactos.');
      await setCurrentProfile(selectedRole);
      onAuthenticated(selectedRole);
    }
  };

  const handleCheckConnectionStatus = async () => {
    if (!selectedRole || authBusy) return;
    setAuthBusy(true);
    const res = await getMyCoupleLink();
    setAuthBusy(false);
    if (res.link) {
      setCoupleLink(res.link);
      if (res.link.status === 'connected') {
        Alert.alert('¡Ya están conectados! 💖', 'Tu pareja ya ingresó el código.');
        await setCurrentProfile(selectedRole);
        onAuthenticated(selectedRole);
        return;
      }
    }
    Alert.alert('Aún esperando', 'Tu pareja todavía no ingresa el código. Puedes entrar ya y se conectará automáticamente.');
  };

  const handleEnterAppNow = async () => {
    if (!selectedRole) return;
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
                Un espacio privado e íntimo para nosotros dos. Selecciona tu perfil para iniciar sesión o crear tu cuenta.
              </Text>
            </View>

            {/* Selector de Perfil */}
            {authStep === 'credentials' && (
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
            )}

            {/* PASO 1: Credenciales (Login / Registro con correo o PIN local) */}
            {selectedRole && authStep === 'credentials' && (
              <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.pinHeader}>
                  <Ionicons name="lock-closed" size={18} color={colors.primary} />
                  <Text style={[styles.pinTitle, { color: colors.text }]}>
                    {selectedRole === 'Karla'
                      ? `Bienvenida, ${getDisplayName('Karla')}`
                      : `Bienvenido, ${getDisplayName('Javier')}`}
                  </Text>
                </View>

                {supabaseAuthMode ? (
                  <>
                    {/* Selector Iniciar sesión / Crear cuenta */}
                    <View style={[styles.modeToggle, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                      <TouchableOpacity
                        onPress={() => {
                          setAuthMode('login');
                          setPinError(false);
                        }}
                        style={[
                          styles.modeTab,
                          authMode === 'login' && { backgroundColor: roleAccent },
                        ]}
                      >
                        <Text
                          style={[
                            styles.modeTabText,
                            { color: authMode === 'login' ? '#ffffff' : colors.textSecondary },
                          ]}
                        >
                          Iniciar sesión
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          setAuthMode('register');
                          setPinError(false);
                        }}
                        style={[
                          styles.modeTab,
                          authMode === 'register' && { backgroundColor: roleAccent },
                        ]}
                      >
                        <Text
                          style={[
                            styles.modeTabText,
                            { color: authMode === 'register' ? '#ffffff' : colors.textSecondary },
                          ]}
                        >
                          Crear cuenta
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.pinSubtitle, { color: colors.textSecondary }]}>
                      {authMode === 'register'
                        ? 'Registra tu correo: te enviaremos un código de 6 dígitos para verificarlo. Tus datos guardados se conservarán intactos.'
                        : 'Inicia sesión con tu correo verificado para sincronizar este teléfono:'}
                    </Text>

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
                      autoComplete="email"
                      editable={!authBusy && lockoutRemaining === 0}
                      style={[
                        styles.pinInput,
                        styles.emailInput,
                        {
                          backgroundColor: colors.surfaceAlt,
                          borderColor: colors.border,
                          color: colors.text,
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
                      placeholder="Contraseña (mín. 6 caracteres)"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry
                      autoCapitalize="none"
                      editable={!authBusy && lockoutRemaining === 0}
                      style={[
                        styles.pinInput,
                        styles.emailInput,
                        {
                          backgroundColor: colors.surfaceAlt,
                          borderColor: colors.border,
                          color: colors.text,
                        },
                        pinError && styles.pinInputError,
                      ]}
                    />

                    {authMode === 'register' && (
                      <TextInput
                        value={confirmPassword}
                        onChangeText={(val) => {
                          setConfirmPassword(val);
                          setPinError(false);
                        }}
                        onFocus={() => setTimeout(() => authScrollRef.current?.scrollToEnd({ animated: true }), 180)}
                        placeholder="Confirmar contraseña"
                        placeholderTextColor={colors.textMuted}
                        secureTextEntry
                        autoCapitalize="none"
                        editable={!authBusy && lockoutRemaining === 0}
                        style={[
                          styles.pinInput,
                          styles.emailInput,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                            color: colors.text,
                          },
                        ]}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Text style={[styles.pinSubtitle, { color: colors.textSecondary }]}>
                      Ingresa el código privado de pareja para autorizar este teléfono:
                    </Text>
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
                  </>
                )}

                <TouchableOpacity
                  onPress={() => void handleConfirmCredentials()}
                  disabled={lockoutRemaining > 0 || authBusy}
                  style={[
                    styles.confirmButton,
                    {
                      backgroundColor:
                        lockoutRemaining > 0 || authBusy ? '#adb5bd' : roleAccent,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  {authBusy ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Ionicons
                      name={lockoutRemaining > 0 ? 'time-outline' : 'checkmark-circle'}
                      size={18}
                      color="#ffffff"
                    />
                  )}
                  <Text style={styles.confirmButtonText}>
                    {lockoutRemaining > 0
                      ? `Bloqueado (${lockoutRemaining}s)`
                      : authBusy
                      ? 'Procesando...'
                      : supabaseAuthMode && authMode === 'register'
                      ? 'Crear cuenta y enviar código'
                      : 'Entrar a Nuestro Espacio'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* PASO 2: Verificación de correo (por enlace de Supabase o código OTP de 6 dígitos) */}
            {selectedRole && authStep === 'verify_otp' && (
              <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.pinHeader}>
                  <Ionicons name="mail-outline" size={18} color={roleAccent} />
                  <Text style={[styles.pinTitle, { color: colors.text }]}>Verifica tu correo</Text>
                </View>
                <Text style={[styles.pinSubtitle, { color: colors.textSecondary }]}>
                  Enviamos un correo de confirmación a{' '}
                  <Text style={{ fontWeight: '700', color: colors.text }}>{authEmail.trim()}</Text>.
                  {'\n'}Abre el correo y toca <Text style={{ fontWeight: '700', color: colors.text }}>"Confirm email address"</Text>, o escribe el código de 6 dígitos si llegó uno:
                </Text>

                <TouchableOpacity
                  onPress={() => void handleCheckEmailConfirmed()}
                  disabled={authBusy}
                  style={[
                    styles.confirmButton,
                    { backgroundColor: authBusy ? '#adb5bd' : roleAccent, marginBottom: 14 },
                  ]}
                  activeOpacity={0.85}
                >
                  {authBusy ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Ionicons name="checkmark-circle" size={18} color="#ffffff" />
                  )}
                  <Text style={styles.confirmButtonText}>
                    {authBusy ? 'Verificando...' : 'Ya confirmé mi correo → Continuar'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.dividerRow}>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                  <Text style={[styles.dividerText, { color: colors.textMuted }]}>o si recibiste código de 6 dígitos</Text>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                </View>

                <TextInput
                  value={otpCode}
                  onChangeText={(val) => {
                    setOtpCode(val.replace(/[^0-9]/g, ''));
                    setPinError(false);
                  }}
                  placeholder="123456"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  maxLength={6}
                  editable={!authBusy}
                  style={[
                    styles.pinInput,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border, color: colors.text },
                    pinError && styles.pinInputError,
                  ]}
                />

                {otpCode.trim().length > 0 && (
                  <TouchableOpacity
                    onPress={() => void handleVerifyOtp()}
                    disabled={authBusy || otpCode.trim().length < 6}
                    style={[
                      styles.confirmButton,
                      {
                        backgroundColor:
                          authBusy || otpCode.trim().length < 6 ? '#adb5bd' : '#10b981',
                      },
                    ]}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="shield-checkmark-outline" size={18} color="#ffffff" />
                    <Text style={styles.confirmButtonText}>Confirmar código OTP</Text>
                  </TouchableOpacity>
                )}

                <View style={styles.secondaryRow}>
                  <TouchableOpacity
                    onPress={() => void handleResendOtp()}
                    disabled={resendCooldown > 0 || authBusy}
                    style={styles.linkButton}
                  >
                    <Text style={[styles.linkButtonText, { color: resendCooldown > 0 ? colors.textMuted : roleAccent }]}>
                      {resendCooldown > 0
                        ? `Reenviar en ${resendCooldown}s`
                        : 'Reenviar correo'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setAuthStep('credentials')}
                    disabled={authBusy}
                    style={styles.linkButton}
                  >
                    <Text style={[styles.linkButtonText, { color: colors.textSecondary }]}>
                      Cambiar correo
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* PASO 3: Emparejamiento de cuentas con código KMRG-XXXX */}
            {selectedRole && authStep === 'pair_couple' && (
              <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.pinHeader}>
                  <Ionicons name="heart" size={18} color={roleAccent} />
                  <Text style={[styles.pinTitle, { color: colors.text }]}>Conectar sus dos cuentas</Text>
                </View>
                <Text style={[styles.pinSubtitle, { color: colors.textSecondary }]}>
                  Para que ambos vean que están conectados, uno genera el código y el otro lo ingresa. Todos sus recuerdos y cartas actuales siguen intactos.
                </Text>

                {/* Opción A: Generar / compartir código */}
                {coupleLink?.invite_code ? (
                  <View style={[styles.codeBox, { backgroundColor: colors.surfaceAlt, borderColor: roleAccent }]}>
                    <Text style={[styles.codeBoxLabel, { color: colors.textMuted }]}>
                      TU CÓDIGO DE CONEXIÓN
                    </Text>
                    <Text style={[styles.codeBoxValue, { color: roleAccent }]}>
                      {coupleLink.invite_code}
                    </Text>
                    <Text style={[styles.codeBoxHint, { color: colors.textSecondary }]}>
                      Estado: {coupleLink.status === 'connected' ? 'Conectados 💖' : 'Esperando a tu pareja...'}
                    </Text>
                    <View style={styles.codeActionsRow}>
                      <TouchableOpacity
                        onPress={() => void handleShareInvite()}
                        style={[styles.smallButton, { backgroundColor: roleAccent }]}
                      >
                        <Ionicons name="share-social" size={15} color="#ffffff" />
                        <Text style={styles.smallButtonText}>Compartir</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => void handleCheckConnectionStatus()}
                        style={[styles.smallButton, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}
                      >
                        <Ionicons name="refresh" size={15} color={colors.text} />
                        <Text style={[styles.smallButtonText, { color: colors.text }]}>Verificar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => void handleGenerateInvite()}
                    disabled={authBusy}
                    style={[styles.confirmButton, { backgroundColor: roleAccent, marginBottom: 14 }]}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="heart" size={18} color="#ffffff" />
                    <Text style={styles.confirmButtonText}>Generar código de conexión</Text>
                  </TouchableOpacity>
                )}

                {/* Separador */}
                <View style={styles.dividerRow}>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                  <Text style={[styles.dividerText, { color: colors.textMuted }]}>o si tu pareja ya generó uno</Text>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                </View>

                {/* Opción B: Ingresar código de la pareja */}
                <TextInput
                  value={partnerCodeInput}
                  onChangeText={setPartnerCodeInput}
                  placeholder="KMRG-1234"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  maxLength={12}
                  editable={!authBusy}
                  style={[
                    styles.pinInput,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor: colors.border,
                      color: colors.text,
                      letterSpacing: 3,
                      fontSize: 16,
                    },
                  ]}
                />

                <TouchableOpacity
                  onPress={() => void handleJoinWithCode()}
                  disabled={authBusy || !partnerCodeInput.trim()}
                  style={[
                    styles.confirmButton,
                    {
                      backgroundColor:
                        authBusy || !partnerCodeInput.trim() ? '#adb5bd' : '#10b981',
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#ffffff" />
                  <Text style={styles.confirmButtonText}>Conectar con este código</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => void handleEnterAppNow()}
                  style={[styles.linkButton, { marginTop: 14, alignSelf: 'center' }]}
                >
                  <Text style={[styles.linkButtonText, { color: colors.textSecondary }]}>
                    Entrar ahora y conectar después →
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Pie informativo */}
            <View style={styles.footer}>
              <Text style={[styles.footerNote, { color: colors.textMuted }]}>
                Conexión protegida con verificación por correo. Tus recuerdos, cartas y juegos se mantienen intactos.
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
    marginBottom: 28,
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
    maxWidth: 300,
    lineHeight: 21,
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
    paddingVertical: 22,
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
    marginBottom: 8,
  },
  pinTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: FONTS.sans,
  },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    marginBottom: 12,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '700',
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
    marginBottom: 12,
  },
  emailInput: {
    fontSize: 15,
    letterSpacing: 0,
    fontWeight: '500',
    textAlign: 'left',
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
  secondaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  linkButton: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  linkButtonText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: FONTS.sans,
  },
  codeBox: {
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  codeBoxLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    fontFamily: FONTS.sans,
    marginBottom: 6,
  },
  codeBoxValue: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 3,
    fontFamily: FONTS.sans,
    marginBottom: 6,
  },
  codeBoxHint: {
    fontSize: 12,
    fontFamily: FONTS.sans,
    marginBottom: 12,
  },
  codeActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  smallButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
    fontFamily: FONTS.sans,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 11,
    fontFamily: FONTS.sans,
  },
  footer: {
    marginTop: 28,
    alignItems: 'center',
  },
  footerNote: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: FONTS.sans,
    textAlign: 'center',
    maxWidth: 295,
    lineHeight: 16,
  },
});
