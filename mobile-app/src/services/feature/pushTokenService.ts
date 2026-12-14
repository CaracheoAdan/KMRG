import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { supabase } from '../../config/supabase';
import { getCurrentCoupleId, isSupabaseAuthEnabled } from '../SupabaseAuthService';
import { UserProfile } from '../../types';

const HOME_STATE_KEY = '@kmrg_couple_home_state_v2';
const PARTNER_TOKEN_CACHE_PREFIX = '@kmrg_partner_push_token_';

function getTokenCacheKey(coupleId: string | null, target: UserProfile): string {
  return `${PARTNER_TOKEN_CACHE_PREFIX}${coupleId || 'legacy'}_${target}`;
}

export async function savePushToken(profile: UserProfile, token: string): Promise<void> {
  if (!profile || !token || typeof token !== 'string' || !token.trim()) return;
  const cleanToken = token.trim();
  const coupleId = await getCurrentCoupleId();
  try {
    await AsyncStorage.setItem(getTokenCacheKey(coupleId, profile), cleanToken);
  } catch {
    // Ignorar error de caché local
  }
  if (isSupabaseAuthEnabled() && !coupleId) {
    return;
  }
  try {
    const payload = {
      ...(coupleId ? { couple_id: coupleId } : {}),
      profile,
      token: cleanToken,
      platform: Platform.OS,
      updated_at: new Date().toISOString(),
    };
    await supabase
      .from('push_tokens')
      .upsert([payload], { onConflict: coupleId ? 'couple_id,profile' : 'profile' });
  } catch {
    // Ignorar errores de red o tabla no provisionada aún
  }
}

/**
 * Elimina el token push del dispositivo actual en Supabase antes de cerrar sesión
 * para evitar que un dispositivo deslogueado siga recibiendo notificaciones privadas.
 */
export async function unregisterPushToken(profile: UserProfile | null): Promise<void> {
  if (!profile) return;
  try {
    const coupleId = await getCurrentCoupleId();
    if (isSupabaseAuthEnabled() && !coupleId) return;
    let query = supabase.from('push_tokens').delete().eq('profile', profile);
    if (coupleId) {
      query = query.eq('couple_id', coupleId);
    }
    await query;
  } catch {
    // Ignorar errores de red durante logout
  }
}

export async function getPartnerPushToken(partner: UserProfile): Promise<string | null> {
  if (!partner) return null;
  const coupleId = await getCurrentCoupleId();
  const cacheKey = getTokenCacheKey(coupleId, partner);

  if (!isSupabaseAuthEnabled() || coupleId) {
    try {
      let query = supabase
        .from('push_tokens')
        .select('token')
        .eq('profile', partner);
      if (coupleId) {
        query = query.eq('couple_id', coupleId);
      }
      const { data, error } = await query.maybeSingle();

      if (!error && data && typeof data.token === 'string' && data.token.trim()) {
        const clean = data.token.trim();
        try {
          await AsyncStorage.setItem(cacheKey, clean);
        } catch {}
        return clean;
      }
    } catch {
      // Fallback a caché local o homeState.pushTokens
    }
  }

  try {
    const cachedToken = await AsyncStorage.getItem(cacheKey);
    if (cachedToken && cachedToken.trim()) {
      return cachedToken.trim();
    }
  } catch {}

  try {
    const rawHome = await AsyncStorage.getItem(HOME_STATE_KEY);
    if (rawHome) {
      const parsed: unknown = JSON.parse(rawHome);
      if (parsed && typeof parsed === 'object' && 'pushTokens' in parsed) {
        const pushTokens = (parsed as { pushTokens?: Record<string, unknown> }).pushTokens;
        const fallbackToken = pushTokens?.[partner];
        if (typeof fallbackToken === 'string' && fallbackToken.trim()) {
          return fallbackToken.trim();
        }
      }
    }
  } catch {}

  if (!isSupabaseAuthEnabled() || coupleId) {
    try {
      let query = supabase
        .from('interactions')
        .select('payload')
        .eq('type', 'sync_home_state')
        .order('created_at', { ascending: false })
        .limit(1);
      if (coupleId) {
        query = query.eq('couple_id', coupleId);
      }
      const { data } = await query;
      const firstPayload = data?.[0]?.payload;
      if (firstPayload && typeof firstPayload === 'object' && 'pushTokens' in firstPayload) {
        const pushTokens = (firstPayload as { pushTokens?: Record<string, unknown> }).pushTokens;
        const remoteToken = pushTokens?.[partner];
        if (typeof remoteToken === 'string' && remoteToken.trim()) {
          const clean = remoteToken.trim();
          try {
            await AsyncStorage.setItem(cacheKey, clean);
          } catch {}
          return clean;
        }
      }
    } catch {}
  }

  return null;
}
