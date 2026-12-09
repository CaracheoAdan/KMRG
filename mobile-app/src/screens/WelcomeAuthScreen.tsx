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
  getCurrentSupabaseUser,
  getMyCoupleLink,
  isSupabaseAuthEnabled,
  joinCoupleWithInviteCode,
  resendSignupOtpCode,
  resolveCoupleRole,
  signInCoupleWithSupabaseAuth,
  signUpCoupleWithEmail,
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
type AuthStep = 'credentials' | 'verify_email' | 'pair_couple';

export const WelcomeAuthScreen: React.FC<{ onAuthenticated: (profile: UserProfile) => void }> = ({
  onAuthenticated,
}) => {
  const { getDisplayName, getAvatarUri, saveProfileSettings } = useProfile();
  const { colors, isDark, primaryColor } = useTheme();
  const supabaseAuthMode = isSupabaseAuthEnabled();

  // Solo usado en modo PIN local (legacy) o resuelto automáticamente tras auth
  const [selectedRole, setSelectedRole] = useState<UserProfile | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authStep, setAuthStep] = useState<AuthStep>('credentials');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pin, setPin] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [coupleLink, setCoupleLink] = useState<CoupleLinkRecord | null>(null);
  const [partnerCodeInput, setPartnerCodeInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [pinError, setPinError] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const authScrollRef = useRef<any>(null);

  const accentColor = primaryColor || '#9333ea';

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

  const scrollToFormBottom = () => {
    setTimeout(() => {
      authScrollRef.current?.scrollToEnd({ animated: true });
    }, 220);
  };

  const applyCustomDisplayNameIfNeeded = async (role: UserProfile, explicitName?: string) => {
    const cleanName = (explicitName || displayNameInput).trim();
    if (!cleanName) return;
    try {
      await saveProfileSettings({
        myRole: role,
        myDisplayName: cleanName,
      });
    } catch {
      // No bloquear acceso si falla la sincronización del nombre
    }
  };

  const finalizeEnterApp = async (role: UserProfile, explicitName?: string) => {
    await applyCustomDisplayNameIfNeeded(role, explicitName);
    await setCurrentProfile(role);
    onAuthenticated(role);
  };

  const completeSignInAndCheckPairing = async (explicitName?: string) => {
    setFailedAttempts(0);
    await AsyncStorage.multiRemove([LOCKOUT_UNTIL_KEY, FAILED_ATTEMPTS_KEY]);

    const [supaUser, linkRes] = await Promise.all([
      getCurrentSupabaseUser(),
      getMyCoupleLink(),
    ]);

    const chosenName = (explicitName || displayNameInput || supaUser?.displayName || '').trim();
    if (chosenName && !displayNameInput) {
      setDisplayNameInput(chosenName);
    }

    const resolvedRole = resolveCoupleRole({
      userId: supaUser?.id,
      email: supaUser?.email || authEmail,
      metadataRole: supaUser?.role,
      displayName: chosenName,
      link: linkRes.link ?? null,
    });
    setSelectedRole(resolvedRole);

    if (linkRes.ok && linkRes.link?.status === 'connected') {
      await finalizeEnterApp(resolvedRole, chosenName);
      return;
    }

    setCoupleLink(linkRes.link ?? null);
    setAuthStep('pair_couple');
  };

  // Capturar automáticamente el enlace de confirmación `kmrg://auth-callback`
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
      Alert.alert('¡Correo confirmado! 💖', 'Tu cuenta quedó verificada.');
      await completeSignInAndCheckPairing();
    };

    void Linking.getInitialURL().then((url) => handleIncomingUrl(url));
    const sub = Linking.addEventListener('url', (event) => {
      void handleIncomingUrl(event.url);
    });
    return () => sub.remove();
  }, [supabaseAuthMode]);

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

  const handleConfirmCredentials = async () => {
    if (authBusy) return;

    if (lockoutRemaining > 0) {
      Alert.alert(
        'Acceso bloqueado temporalmente',
        `Demasiados intentos fallidos. Intenta de nuevo en ${lockoutRemaining} segundos.`
      );
      return;
    }

    if (supabaseAuthMode) {
      const cleanEmail = authEmail.trim().toLowerCase();
      const cleanName = displayNameInput.trim();

      if (authMode === 'register') {
        if (!cleanName || cleanName.length < 2) {
          Alert.alert('Tu nombre', 'Escribe el nombre con el que quieres aparecer en la app.');
          return;
        }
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

        const initialRole = resolveCoupleRole({
          email: cleanEmail,
          displayName: cleanName,
        });

        setAuthBusy(true);
        const res = await signUpCoupleWithEmail(cleanEmail, authPassword, initialRole, cleanName);
        setAuthBusy(false);

        if (!res.ok) {
          Alert.alert('No se pudo crear la cuenta', res.error || 'Intenta de nuevo.');
          return;
        }

        if (res.needsVerification) {
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
          setAuthStep('verify_email');
          Alert.alert(
            'Enlace de confirmación enviado',
            `Revisa ${cleanEmail} y toca "Confirm email address". Luego regresa aquí y pulsa "Ya confirmé mi correo".`
          );
          return;
        }

        await completeSignInAndCheckPairing(cleanName);
        return;
      }

      // Modo Iniciar sesión (directo con correo y contraseña, sin elegir perfil)
      setAuthBusy(true);
      const res = await signInCoupleWithSupabaseAuth(cleanEmail, authPassword);
      setAuthBusy(false);

      if (!res.ok) {
        if (res.needsVerification) {
          setAuthStep('verify_email');
          Alert.alert(
            'Confirma tu correo',
            'Tu cuenta aún necesita confirmar el enlace enviado a tu correo. Ábrelo y luego pulsa "Ya confirmé mi correo".'
          );
          return;
        }
        await registerFailedAttempt(
          'Acceso denegado',
          res.error || 'Verifica tu correo y contraseña'
        );
        return;
      }

      await completeSignInAndCheckPairing();
      return;
    }

    // Modo PIN local (solo cuando EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=false)
    if (!selectedRole) return;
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

  const handleCheckEmailConfirmed = async () => {
    if (authBusy) return;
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
    await completeSignInAndCheckPairing();
  };

  const handleResendVerificationEmail = async () => {
    if (resendCooldown > 0 || authBusy) return;
    setAuthBusy(true);
    const res = await resendSignupOtpCode(authEmail);
    setAuthBusy(false);
    if (!res.ok) {
      Alert.alert('No se pudo reenviar', res.error || 'Intenta en unos segundos.');
      return;
    }
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    Alert.alert('Correo reenviado', `Enviamos un nuevo enlace de confirmación a ${authEmail.trim()}.`);
  };

  const handleGenerateInvite = async () => {
    if (authBusy) return;
    const roleForInvite: UserProfile = selectedRole || 'Javier';
    setAuthBusy(true);
    const res = await createCoupleInviteCode(roleForInvite);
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
    if (authBusy) return;
    const formatted = formatCoupleInviteCode(partnerCodeInput);
    if (!formatted) {
      Alert.alert('Código vacío', 'Ingresa el código KMRG-XXXX que te compartió tu pareja.');
      return;
    }
    setAuthBusy(true);
    const res = await joinCoupleWithInviteCode(formatted, 'auto');
    setAuthBusy(false);
    if (!res.ok || !res.link) {
      Alert.alert('No se pudo conectar', res.error || 'Verifica el código con tu pareja.');
      return;
    }
    setCoupleLink(res.link);
    const supaUser = await getCurrentSupabaseUser();
    const resolvedRole = resolveCoupleRole({
      userId: supaUser?.id,
      email: supaUser?.email || authEmail,
      metadataRole: supaUser?.role,
      displayName: displayNameInput || supaUser?.displayName,
      link: res.link,
    });
    setSelectedRole(resolvedRole);

    if (res.link.status === 'connected') {
      Alert.alert('¡Conectados! 💖', 'Sus cuentas ya están vinculadas y sus datos siguen intactos.');
      await finalizeEnterApp(resolvedRole, displayNameInput || supaUser?.displayName);
    }
  };

  const handleCheckConnectionStatus = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    const [supaUser, res] = await Promise.all([getCurrentSupabaseUser(), getMyCoupleLink()]);
    setAuthBusy(false);
    if (res.link) {
      setCoupleLink(res.link);
      if (res.link.status === 'connected') {
        const resolvedRole = resolveCoupleRole({
          userId: supaUser?.id,
          email: supaUser?.email || authEmail,
          metadataRole: supaUser?.role,
          displayName: displayNameInput || supaUser?.displayName,
          link: res.link,
        });
        Alert.alert('¡Ya están conectados! 💖', 'Tu pareja ya ingresó el código.');
        await finalizeEnterApp(resolvedRole, displayNameInput || supaUser?.displayName);
        return;
      }
    }
    Alert.alert('Aún esperando', 'Tu pareja todavía no ingresa el código. Puedes entrar ya y se conectará automáticamente.');
  };

  const handleEnterAppNow = async () => {
    const supaUser = await getCurrentSupabaseUser();
    const resolvedRole =
      selectedRole ||
      resolveCoupleRole({
        userId: supaUser?.id,
        email: supaUser?.email || authEmail,
        metadataRole: supaUser?.role,
        displayName: displayNameInput || supaUser?.displayName,
        link: coupleLink,
      });
    await finalizeEnterApp(resolvedRole, displayNameInput || supaUser?.displayName);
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
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 28}
          style={{ flex: 1 }}
        >
          <ScrollView
            ref={authScrollRef}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets
          >
            {/* Encabezado */}
            <View style={styles.header}>
              <View style={[styles.logoBadge, { backgroundColor: isDark ? colors.surface : colors.primaryLight, borderColor: colors.border, borderWidth: 1 }]}>
                <Ionicons name="heart" size={14} color={colors.primary} />
                <Text style={[styles.logoText, { color: colors.primary }]}>KMRG</Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Nuestra Historia</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {supabaseAuthMode
                  ? 'Inicia sesión con tu cuenta o crea una nueva para entrar a su espacio privado.'
                  : 'Un espacio privado e íntimo para nosotros dos. Selecciona tu perfil para vincular este dispositivo.'}
              </Text>
            </View>

            {/* Selector de Perfil SOLO si el modo Auth por correo está desactivado (PIN local legacy) */}
            {!supabaseAuthMode && authStep === 'credentials' && (
              <View style={styles.heartsRow}>
                <TouchableOpacity
                  onPress={() => {
                    setSelectedRole('Javier');
                    setPin('');
                    setPinError(false);
                  }}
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
                      <Image source={{ uri: getAvatarUri('Javier')! }} style={{ width: '100%', height: '100%', borderRadius: 48 }} />
                    ) : (
                      <Ionicons name="heart" size={42} color={selectedRole === 'Javier' ? '#0284c7' : '#38bdf8'} />
                    )}
                  </View>
                  <Text style={[styles.roleName, { color: colors.text }]}>{getDisplayName('Javier')}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setSelectedRole('Karla');
                    setPin('');
                    setPinError(false);
                  }}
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
                      <Image source={{ uri: getAvatarUri('Karla')! }} style={{ width: '100%', height: '100%', borderRadius: 48 }} />
                    ) : (
                      <Ionicons name="heart" size={42} color={selectedRole === 'Karla' ? '#9333ea' : '#c084fc'} />
                    )}
                  </View>
                  <Text style={[styles.roleName, { color: colors.text }]}>{getDisplayName('Karla')}</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* PASO 1: Credenciales (Directo sin elegir perfil en modo Supabase Auth) */}
            {authStep === 'credentials' && (supabaseAuthMode || selectedRole) && (
              <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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
                          authMode === 'login' && { backgroundColor: accentColor },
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
                          authMode === 'register' && { backgroundColor: accentColor },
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
                        ? 'Elige cómo quieres aparecer en la app y registra tu correo. Tus datos actuales se conservarán intactos.'
                        : 'Inicia sesión con tu correo y contraseña:'}
                    </Text>

                    {/* Nombre de usuario visible (en Crear cuenta) */}
                    {authMode === 'register' && (
                      <View style={[styles.inputWrapper, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                        <Ionicons name="person-outline" size={18} color={colors.textMuted} />
                        <TextInput
                          value={displayNameInput}
                          onChangeText={setDisplayNameInput}
                          onFocus={scrollToFormBottom}
                          placeholder="Tu nombre (ej. Javier, Karlita...)"
                          placeholderTextColor={colors.textMuted}
                          autoCapitalize="words"
                          maxLength={32}
                          editable={!authBusy && lockoutRemaining === 0}
                          style={[styles.fieldInput, { color: colors.text }]}
                        />
                      </View>
                    )}

                    {/* Correo */}
                    <View style={[styles.inputWrapper, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                      <Ionicons name="mail-outline" size={18} color={colors.textMuted} />
                      <TextInput
                        value={authEmail}
                        onChangeText={(val) => {
                          setAuthEmail(val);
                          setPinError(false);
                        }}
                        onFocus={scrollToFormBottom}
                        placeholder="correo@ejemplo.com"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        editable={!authBusy && lockoutRemaining === 0}
                        style={[styles.fieldInput, { color: colors.text }]}
                      />
                    </View>

                    {/* Contraseña con botón de ojo */}
                    <View
                      style={[
                        styles.inputWrapper,
                        { backgroundColor: colors.surfaceAlt, borderColor: pinError ? '#ef4444' : colors.border },
                      ]}
                    >
                      <Ionicons name="lock-closed" size={18} color={colors.textMuted} />
                      <TextInput
                        value={authPassword}
                        onChangeText={(val) => {
                          setAuthPassword(val);
                          setPinError(false);
                        }}
                        onFocus={scrollToFormBottom}
                        placeholder="Contraseña (mín. 6 caracteres)"
                        placeholderTextColor={colors.textMuted}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        editable={!authBusy && lockoutRemaining === 0}
                        style={[styles.fieldInput, { color: colors.text }]}
                      />
                      <TouchableOpacity
                        onPress={() => setShowPassword((prev) => !prev)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={20}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>

                    {/* Confirmar contraseña con botón de ojo */}
                    {authMode === 'register' && (
                      <View style={[styles.inputWrapper, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                        <Ionicons name="lock-closed" size={18} color={colors.textMuted} />
                        <TextInput
                          value={confirmPassword}
                          onChangeText={(val) => {
                            setConfirmPassword(val);
                            setPinError(false);
                          }}
                          onFocus={scrollToFormBottom}
                          placeholder="Confirmar contraseña"
                          placeholderTextColor={colors.textMuted}
                          secureTextEntry={!showConfirmPassword}
                          autoCapitalize="none"
                          editable={!authBusy && lockoutRemaining === 0}
                          style={[styles.fieldInput, { color: colors.text }]}
                        />
                        <TouchableOpacity
                          onPress={() => setShowConfirmPassword((prev) => !prev)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          accessibilityLabel={showConfirmPassword ? 'Ocultar confirmación' : 'Ver confirmación'}
                        >
                          <Ionicons
                            name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={20}
                            color={colors.textSecondary}
                          />
                        </TouchableOpacity>
                      </View>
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
                      onFocus={scrollToFormBottom}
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
                        lockoutRemaining > 0 || authBusy ? '#adb5bd' : accentColor,
                      marginTop: 4,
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
                      ? 'Crear cuenta y enviar enlace'
                      : 'Iniciar sesión'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* PASO 2: Confirmación por enlace de correo */}
            {authStep === 'verify_email' && (
              <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.pinHeader}>
                  <Ionicons name="mail-outline" size={18} color={accentColor} />
                  <Text style={[styles.pinTitle, { color: colors.text }]}>Confirma tu correo</Text>
                </View>
                <Text style={[styles.pinSubtitle, { color: colors.textSecondary }]}>
                  Enviamos un enlace de confirmación a{' '}
                  <Text style={{ fontWeight: '700', color: colors.text }}>{authEmail.trim()}</Text>.
                  {'\n\n'}1. Abre el correo y toca <Text style={{ fontWeight: '700', color: colors.text }}>"Confirm email address"</Text>.
                  {'\n'}2. Regresa aquí y pulsa el botón de abajo para entrar.
                </Text>

                <TouchableOpacity
                  onPress={() => void handleCheckEmailConfirmed()}
                  disabled={authBusy}
                  style={[
                    styles.confirmButton,
                    { backgroundColor: authBusy ? '#adb5bd' : accentColor },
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

                <View style={styles.secondaryRow}>
                  <TouchableOpacity
                    onPress={() => void handleResendVerificationEmail()}
                    disabled={resendCooldown > 0 || authBusy}
                    style={styles.linkButton}
                  >
                    <Text style={[styles.linkButtonText, { color: resendCooldown > 0 ? colors.textMuted : accentColor }]}>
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
            {authStep === 'pair_couple' && (
              <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.pinHeader}>
                  <Ionicons name="heart" size={18} color={accentColor} />
                  <Text style={[styles.pinTitle, { color: colors.text }]}>Conectar con tu pareja</Text>
                </View>
                <Text style={[styles.pinSubtitle, { color: colors.textSecondary }]}>
                  Uno genera el código y la otra persona lo ingresa para vincular sus dos cuentas. Todo lo que ya tienen guardado sigue intacto.
                </Text>

                {/* Opción A: Generar / compartir código */}
                {coupleLink?.invite_code ? (
                  <View style={[styles.codeBox, { backgroundColor: colors.surfaceAlt, borderColor: accentColor }]}>
                    <Text style={[styles.codeBoxLabel, { color: colors.textMuted }]}>
                      TU CÓDIGO DE CONEXIÓN
                    </Text>
                    <Text style={[styles.codeBoxValue, { color: accentColor }]}>
                      {coupleLink.invite_code}
                    </Text>
                    <Text style={[styles.codeBoxHint, { color: colors.textSecondary }]}>
                      Estado: {coupleLink.status === 'connected' ? 'Conectados 💖' : 'Esperando a tu pareja...'}
                    </Text>
                    <View style={styles.codeActionsRow}>
                      <TouchableOpacity
                        onPress={() => void handleShareInvite()}
                        style={[styles.smallButton, { backgroundColor: accentColor }]}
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
                    style={[styles.confirmButton, { backgroundColor: accentColor, marginBottom: 14 }]}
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
                  onFocus={scrollToFormBottom}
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
                Conexión protegida. Tus recuerdos, cartas y juegos se mantienen intactos.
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
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 180,
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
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
    lineHeight: 20,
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
    paddingVertical: 20,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#f1f3f5',
    elevation: 3,
  },
  heartCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  roleName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: FONTS.serif,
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
    marginBottom: 14,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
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
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 12,
    minHeight: 50,
  },
  fieldInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.sans,
    paddingVertical: 11,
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
    marginTop: 24,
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
