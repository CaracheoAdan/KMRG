import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../config/supabase';
import { UserProfile } from '../types';

const COUPLE_LINK_CACHE_KEY = '@kmrg_couple_link_cache_v1';

/**
 * Autenticación real con correo + verificación por código OTP en Supabase Auth
 * y emparejamiento de pareja mediante código único (`couple_links`).
 * Activo por defecto; puede desactivarse explícitamente con
 * `EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=false` para pruebas locales con PIN.
 */
export function isSupabaseAuthEnabled(): boolean {
  const raw = String(process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH ?? 'true')
    .trim()
    .toLowerCase();
  return raw !== 'false' && raw !== '0';
}

export function getConfiguredEmailForProfile(profile: UserProfile): string {
  if (profile === 'Karla') {
    return (process.env.EXPO_PUBLIC_KARLA_EMAIL || '').trim().toLowerCase();
  }
  return (process.env.EXPO_PUBLIC_JAVIER_EMAIL || '').trim().toLowerCase();
}

function toErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string') {
    return (err as { message: string }).message || fallback;
  }
  return fallback;
}

export function isValidAuthCallbackUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'kmrg:') return false;
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    return host === 'auth-callback' || path === '/auth-callback' || path === 'auth-callback';
  } catch {
    return false;
  }
}

export function formatCoupleInviteCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (/^\d{4}$/.test(cleaned)) {
    return `KMRG-${cleaned}`;
  }
  if (/^KMRG[A-Z0-9]{4,10}$/.test(cleaned)) {
    return `KMRG-${cleaned.slice(4)}`;
  }
  return cleaned;
}

export interface SupabaseAuthResult {
  ok: boolean;
  email?: string;
  userId?: string;
  needsVerification?: boolean;
  error?: string;
}

export interface CoupleLinkRecord {
  id: string;
  invite_code: string;
  javier_user_id: string | null;
  javier_email: string | null;
  karla_user_id: string | null;
  karla_email: string | null;
  status: 'pending' | 'connected';
  paired_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoupleLinkResult {
  ok: boolean;
  link?: CoupleLinkRecord | null;
  error?: string;
}

function translateAuthError(message?: string): string {
  const raw = (message || '').toLowerCase();
  if (raw.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (raw.includes('email not confirmed')) {
    return 'Tu correo aún no ha sido verificado. Ingresa el código que llegó a tu bandeja.';
  }
  if (raw.includes('user already registered')) {
    return 'Este correo ya tiene una cuenta registrada. Inicia sesión o verifica tu código.';
  }
  if (raw.includes('token has expired') || raw.includes('otp') || raw.includes('invalid')) {
    return 'El código es incorrecto o expiró. Puedes solicitar uno nuevo.';
  }
  if (raw.includes('rate limit') || raw.includes('too many requests')) {
    return 'Espera unos segundos antes de solicitar otro código.';
  }
  return message || 'No se pudo completar la autenticación.';
}

export const AUTH_CALLBACK_URL = 'kmrg://auth-callback';

export function resolveCoupleRole(params: {
  userId?: string | null;
  email?: string | null;
  metadataRole?: string | null;
  displayName?: string | null;
  link?: CoupleLinkRecord | null;
}): UserProfile {
  const { userId, email, metadataRole, displayName, link } = params;
  const cleanEmail = (email || '').trim().toLowerCase();

  // 1. Fuente de verdad: si ya está vinculado en couple_links, conservar exactamente su slot
  if (link) {
    if (
      (userId && link.karla_user_id === userId) ||
      (cleanEmail && (link.karla_email || '').toLowerCase() === cleanEmail)
    ) {
      return 'Karla';
    }
    if (
      (userId && link.javier_user_id === userId) ||
      (cleanEmail && (link.javier_email || '').toLowerCase() === cleanEmail)
    ) {
      return 'Javier';
    }
  }

  // 2. Correos configurados por entorno (preserva historial existente)
  const karlaEmail = getConfiguredEmailForProfile('Karla');
  const javierEmail = getConfiguredEmailForProfile('Javier');
  if (karlaEmail && cleanEmail === karlaEmail) return 'Karla';
  if (javierEmail && cleanEmail === javierEmail) return 'Javier';

  // 3. Metadato guardado en el usuario de Supabase Auth
  if (metadataRole === 'Karla' || metadataRole === 'Ella') return 'Karla';
  if (metadataRole === 'Javier') return 'Javier';

  // 4. Heurística suave por nombre para preservar historial inicial de Karla/Javier
  const cleanName = (displayName || '').trim().toLowerCase();
  if (cleanName.startsWith('karl') || cleanName === 'ella') {
    return 'Karla';
  }
  return 'Javier';
}

export async function signUpCoupleWithEmail(
  email: string,
  password: string,
  profile: UserProfile,
  displayName?: string,
): Promise<SupabaseAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = (displayName || '').trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, error: 'Ingresa un correo electrónico válido.' };
  }
  if (!password || password.length < 6) {
    return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: AUTH_CALLBACK_URL,
        data: {
          kmrg_role: profile,
          ...(cleanName ? { kmrg_display_name: cleanName } : {}),
        },
      },
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    const needsVerification = !data.session;
    return {
      ok: true,
      email: data.user?.email || cleanEmail,
      userId: data.user?.id,
      needsVerification,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: toErrorMessage(err, 'No se pudo crear la cuenta en Supabase Auth.'),
    };
  }
}

export async function verifyEmailOtpCode(
  email: string,
  code: string,
): Promise<SupabaseAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = code.trim().replace(/\s+/g, '');
  if (!cleanEmail || cleanCode.length < 6) {
    return { ok: false, error: 'Ingresa el código de 6 dígitos enviado a tu correo.' };
  }

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanCode,
      type: 'signup',
    });

    if (error) {
      // Fallback para proyectos configurados con OTP tipo 'email'
      const fallback = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'email',
      });
      if (fallback.error || !fallback.data?.session) {
        return {
          ok: false,
          error: translateAuthError(fallback.error?.message || error.message),
        };
      }
      return {
        ok: true,
        email: fallback.data.user?.email || cleanEmail,
        userId: fallback.data.user?.id,
      };
    }

    return {
      ok: true,
      email: data.user?.email || cleanEmail,
      userId: data.user?.id,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: toErrorMessage(err, 'No se pudo verificar el código.'),
    };
  }
}

export async function resendSignupOtpCode(email: string): Promise<SupabaseAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    return { ok: false, error: 'Ingresa tu correo primero.' };
  }
  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: AUTH_CALLBACK_URL,
      },
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    return { ok: true, email: cleanEmail };
  } catch (err: unknown) {
    return {
      ok: false,
      error: toErrorMessage(err, 'No se pudo reenviar el correo.'),
    };
  }
}

export async function completeAuthFromDeepLinkUrl(url: string): Promise<SupabaseAuthResult> {
  if (!isValidAuthCallbackUrl(url)) {
    return { ok: false, error: 'El enlace de confirmación no es válido para KMRG.' };
  }
  try {
    const hashPart = url.includes('#') ? url.split('#')[1] : '';
    const queryPart = url.includes('?') ? url.split('?')[1].split('#')[0] : '';
    const params = new URLSearchParams(hashPart || queryPart);
    const queryParams = new URLSearchParams(queryPart);

    const errDesc = params.get('error_description') || queryParams.get('error_description');
    if (errDesc) {
      return { ok: false, error: translateAuthError(decodeURIComponent(errDesc.replace(/\+/g, ' '))) };
    }

    // Solo aceptar flujo PKCE (`code`) que valida contra el code_verifier local (evita Login CSRF / Session Fixation)
    const code = queryParams.get('code') || params.get('code');
    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data?.session) {
        return { ok: false, error: translateAuthError(error?.message) };
      }
      return {
        ok: true,
        email: data.user?.email || '',
        userId: data.user?.id,
      };
    }

    return { ok: false, error: 'El enlace expiró o no contiene un código PKCE válido. Usa el código OTP de 6 dígitos.' };
  } catch (err: unknown) {
    return { ok: false, error: toErrorMessage(err, 'No se pudo procesar el enlace de confirmación.') };
  }
}

export async function signInCoupleWithSupabaseAuth(
  email: string,
  password: string,
): Promise<SupabaseAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: 'Ingresa tu correo y contraseña.' };
  }
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data?.session) {
      const msg = (error?.message || '').toLowerCase();
      return {
        ok: false,
        needsVerification: msg.includes('email not confirmed'),
        error: translateAuthError(error?.message),
      };
    }
    return {
      ok: true,
      email: data.user?.email || cleanEmail,
      userId: data.user?.id,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: toErrorMessage(err, 'No se pudo conectar con Supabase Auth.'),
    };
  }
}

export async function getCurrentSupabaseUser(): Promise<{
  id: string;
  email: string;
  displayName?: string;
  role?: UserProfile;
} | null> {
  try {
    const { data } = await supabase.auth.getUser();
    if (!data?.user) return null;
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    const rawRole = typeof meta.kmrg_role === 'string' ? meta.kmrg_role : undefined;
    const role: UserProfile | undefined =
      rawRole === 'Karla' || rawRole === 'Ella'
        ? 'Karla'
        : rawRole === 'Javier'
        ? 'Javier'
        : undefined;
    const displayName =
      typeof meta.kmrg_display_name === 'string' && meta.kmrg_display_name.trim()
        ? meta.kmrg_display_name.trim()
        : undefined;
    return {
      id: data.user.id,
      email: (data.user.email || '').toLowerCase(),
      displayName,
      role,
    };
  } catch {
    return null;
  }
}

export async function hasActiveSupabaseAuthSession(): Promise<boolean> {
  if (!isSupabaseAuthEnabled()) return true;
  try {
    const { data } = await supabase.auth.getSession();
    return Boolean(data?.session);
  } catch {
    return false;
  }
}

let cachedCoupleIdMemory: string | null = null;
let inFlightCoupleIdPromise: Promise<string | null> | null = null;

function isCoupleLinkRecord(val: unknown): val is CoupleLinkRecord {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return typeof obj.id === 'string' && obj.id.length > 0 && typeof obj.invite_code === 'string';
}

export async function getCachedCoupleLink(): Promise<CoupleLinkRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(COUPLE_LINK_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isCoupleLinkRecord(parsed)) return null;
    cachedCoupleIdMemory = parsed.id;
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentCoupleId(): Promise<string | null> {
  if (cachedCoupleIdMemory) return cachedCoupleIdMemory;
  const cached = await getCachedCoupleLink();
  if (cached?.id) return cached.id;

  // Si hay sesión Auth activa pero aún no había caché local, hidratar desde Supabase (deduplicado)
  if (isSupabaseAuthEnabled()) {
    if (!inFlightCoupleIdPromise) {
      inFlightCoupleIdPromise = (async () => {
        try {
          const hasSession = await hasActiveSupabaseAuthSession();
          if (!hasSession) return null;
          const res = await getMyCoupleLink();
          return res.link?.id || null;
        } catch {
          return null;
        } finally {
          inFlightCoupleIdPromise = null;
        }
      })();
    }
    return inFlightCoupleIdPromise;
  }
  return null;
}

export function clearCachedCoupleIdMemory(): void {
  cachedCoupleIdMemory = null;
  inFlightCoupleIdPromise = null;
}

async function cacheCoupleLink(link: CoupleLinkRecord | null): Promise<void> {
  cachedCoupleIdMemory = link?.id || null;
  try {
    if (link) {
      await AsyncStorage.setItem(COUPLE_LINK_CACHE_KEY, JSON.stringify(link));
    } else {
      await AsyncStorage.removeItem(COUPLE_LINK_CACHE_KEY);
    }
  } catch {}
}

export async function getMyCoupleLink(): Promise<CoupleLinkResult> {
  try {
    const { data, error } = await supabase.rpc('get_my_couple_link');
    if (error) {
      const cached = await getCachedCoupleLink();
      return { ok: false, link: cached, error: error.message };
    }
    const row = Array.isArray(data) ? (data[0] as CoupleLinkRecord | undefined) : (data as CoupleLinkRecord | null);
    const link = row ?? null;
    await cacheCoupleLink(link);
    return { ok: true, link };
  } catch (err: unknown) {
    const cached = await getCachedCoupleLink();
    return {
      ok: false,
      link: cached,
      error: toErrorMessage(err, 'No se pudo consultar el estado de conexión.'),
    };
  }
}

export async function createCoupleInviteCode(profile: UserProfile): Promise<CoupleLinkResult> {
  try {
    const { data, error } = await supabase.rpc('create_couple_invite', {
      p_role: profile,
    });
    if (error || !data) {
      return {
        ok: false,
        error:
          error?.message ||
          'No se pudo generar el código. Verifica que la migración couple_links esté aplicada en Supabase.',
      };
    }
    const link = (Array.isArray(data) ? data[0] : data) as CoupleLinkRecord;
    await cacheCoupleLink(link);
    return { ok: true, link };
  } catch (err: unknown) {
    return {
      ok: false,
      error: toErrorMessage(err, 'Error generando el código de conexión.'),
    };
  }
}

export async function joinCoupleWithInviteCode(
  inviteCode: string,
  profile: UserProfile | 'auto' = 'auto',
): Promise<CoupleLinkResult> {
  const formatted = formatCoupleInviteCode(inviteCode);
  if (!formatted) {
    return { ok: false, error: 'Ingresa el código de conexión de tu pareja.' };
  }
  try {
    const { data, error } = await supabase.rpc('join_couple_with_code', {
      p_invite_code: formatted,
      p_role: profile,
    });
    if (error || !data) {
      return {
        ok: false,
        error: error?.message || 'No se pudo conectar con ese código.',
      };
    }
    const link = (Array.isArray(data) ? data[0] : data) as CoupleLinkRecord;
    await cacheCoupleLink(link);
    return { ok: true, link };
  } catch (err: unknown) {
    return {
      ok: false,
      error: toErrorMessage(err, 'Error conectando cuentas.'),
    };
  }
}

export async function signOutCoupleSupabaseAuth(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } catch {
    // Ignorar errores de red al cerrar sesión
  }
  await cacheCoupleLink(null);
}
