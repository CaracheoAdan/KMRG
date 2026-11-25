import { supabase } from '../config/supabase';
import { UserProfile } from '../types';

/**
 * Soporte híbrido/opcional para Supabase Auth.
 * Por defecto permanece inactivo (mantiene el flujo de PIN local) hasta que
 * `EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=true` sea configurado junto con las 2 cuentas
 * en Supabase Authentication -> Users.
 */
export function isSupabaseAuthEnabled(): boolean {
  return String(process.env.EXPO_PUBLIC_ENABLE_SUPABASE_AUTH || '').toLowerCase() === 'true';
}

export function getConfiguredEmailForProfile(profile: UserProfile): string {
  if (profile === 'Karla') {
    return (process.env.EXPO_PUBLIC_KARLA_EMAIL || '').trim().toLowerCase();
  }
  return (process.env.EXPO_PUBLIC_JAVIER_EMAIL || '').trim().toLowerCase();
}

export interface SupabaseAuthResult {
  ok: boolean;
  email?: string;
  error?: string;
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
      return {
        ok: false,
        error: error?.message || 'Credenciales inválidas en Supabase Auth.',
      };
    }
    return { ok: true, email: data.user?.email || cleanEmail };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'No se pudo conectar con Supabase Auth.',
    };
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

export async function signOutCoupleSupabaseAuth(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } catch {
    // Ignorar errores de red al cerrar sesión
  }
}
