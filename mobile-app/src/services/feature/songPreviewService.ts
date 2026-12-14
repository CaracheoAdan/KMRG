import AsyncStorage from '@react-native-async-storage/async-storage';

export const SONG_PREVIEW_CACHE_KEY = '@kmrg_song_preview_cache';

export type SongProvider = 'spotify' | 'youtube' | 'apple_music' | 'other';

export interface SongPreviewMetadata {
  url: string;
  provider: SongProvider;
  providerLabel: string;
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
  fetchedAt: string;
}

const memoryCache = new Map<string, SongPreviewMetadata>();

const SPOTIFY_HOSTS = new Set(['open.spotify.com', 'spotify.com', 'www.spotify.com', 'spotify.link', 'play.spotify.com']);
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be']);
const APPLE_MUSIC_HOSTS = new Set(['music.apple.com', 'itunes.apple.com']);
const OEMBED_TIMEOUT_MS = 6000;

function parseSafeHttpsUrl(rawUrl?: string): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isValidSongUrl(rawUrl?: string): boolean {
  return parseSafeHttpsUrl(rawUrl) !== null;
}

export function detectSongProvider(rawUrl?: string): SongProvider {
  const parsed = parseSafeHttpsUrl(rawUrl);
  if (!parsed) return 'other';
  const host = parsed.hostname.toLowerCase();
  if (SPOTIFY_HOSTS.has(host)) return 'spotify';
  if (YOUTUBE_HOSTS.has(host)) return 'youtube';
  if (APPLE_MUSIC_HOSTS.has(host)) return 'apple_music';
  return 'other';
}

export function getProviderLabel(provider: SongProvider): string {
  switch (provider) {
    case 'spotify':
      return 'Spotify';
    case 'youtube':
      return 'YouTube';
    case 'apple_music':
      return 'Apple Music';
    default:
      return 'Enlace';
  }
}

async function readCacheMap(): Promise<Record<string, SongPreviewMetadata>> {
  try {
    const raw = await AsyncStorage.getItem(SONG_PREVIEW_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function writeCacheEntry(url: string, meta: SongPreviewMetadata): Promise<void> {
  memoryCache.set(url, meta);
  try {
    const map = await readCacheMap();
    map[url] = meta;
    // Conservar las 100 entradas más recientes
    const keys = Object.keys(map);
    if (keys.length > 100) {
      const sorted = keys.sort((a, b) =>
        (map[a]?.fetchedAt || '').localeCompare(map[b]?.fetchedAt || '')
      );
      for (let i = 0; i < sorted.length - 100; i++) {
        delete map[sorted[i]];
      }
    }
    await AsyncStorage.setItem(SONG_PREVIEW_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignorar error de caché local
  }
}

export async function getCachedSongPreview(rawUrl?: string): Promise<SongPreviewMetadata | null> {
  if (!isValidSongUrl(rawUrl)) return null;
  const cleanUrl = rawUrl!.trim();
  if (memoryCache.has(cleanUrl)) {
    return memoryCache.get(cleanUrl)!;
  }
  const map = await readCacheMap();
  if (map[cleanUrl]) {
    memoryCache.set(cleanUrl, map[cleanUrl]);
    return map[cleanUrl];
  }
  return null;
}

export async function fetchSongPreview(rawUrl?: string): Promise<SongPreviewMetadata | null> {
  if (!isValidSongUrl(rawUrl)) return null;
  const cleanUrl = rawUrl!.trim();

  const cached = await getCachedSongPreview(cleanUrl);
  if (cached && (cached.title || cached.thumbnailUrl || cached.provider === 'apple_music')) {
    return cached;
  }

  const provider = detectSongProvider(cleanUrl);
  const providerLabel = getProviderLabel(provider);

  const baseline: SongPreviewMetadata = {
    url: cleanUrl,
    provider,
    providerLabel,
    fetchedAt: new Date().toISOString(),
  };

  let oembedEndpoint: string | null = null;
  if (provider === 'spotify') {
    oembedEndpoint = `https://open.spotify.com/oembed?url=${encodeURIComponent(cleanUrl)}`;
  } else if (provider === 'youtube') {
    oembedEndpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`;
  }

  if (!oembedEndpoint) {
    await writeCacheEntry(cleanUrl, baseline);
    return baseline;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), OEMBED_TIMEOUT_MS) : null;
  try {
    const response = await fetch(
      oembedEndpoint,
      controller ? { signal: controller.signal } : undefined,
    );
    if (!response.ok) {
      return cached || baseline;
    }
    const rawData: unknown = await response.json();
    const data = rawData && typeof rawData === 'object' ? (rawData as Record<string, unknown>) : {};
    const rawThumb = typeof data.thumbnail_url === 'string' ? data.thumbnail_url.trim() : undefined;
    const safeThumb = rawThumb && parseSafeHttpsUrl(rawThumb) ? rawThumb : undefined;
    const enriched: SongPreviewMetadata = {
      url: cleanUrl,
      provider,
      providerLabel,
      title: typeof data.title === 'string' ? data.title.trim() : undefined,
      authorName: typeof data.author_name === 'string' ? data.author_name.trim() : undefined,
      thumbnailUrl: safeThumb,
      fetchedAt: new Date().toISOString(),
    };
    await writeCacheEntry(cleanUrl, enriched);
    return enriched;
  } catch {
    return cached || baseline;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
