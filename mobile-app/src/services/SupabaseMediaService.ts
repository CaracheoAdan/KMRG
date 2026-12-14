import { supabase } from '../config/supabase';
import { getCurrentCoupleId } from './SupabaseAuthService';

interface LegacyFileSystemLike {
  cacheDirectory?: string | null;
  documentDirectory?: string | null;
  EncodingType?: { Base64?: string };
  getInfoAsync?: (uri: string) => Promise<{ exists: boolean; size?: number }>;
  readAsStringAsync: (uri: string, opts?: { encoding?: string }) => Promise<string>;
}

let FileSystemModule: LegacyFileSystemLike | null = null;
try {
  FileSystemModule = require('expo-file-system/legacy') as LegacyFileSystemLike;
} catch {
  FileSystemModule = null;
}

const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB (alineado con límite del bucket kmrg-media)

function generateUniqueSuffix(): string {
  const g = globalThis as unknown as {
    crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array };
  };
  if (g.crypto && typeof g.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    g.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Convierte un Base64 string o data-uri a ArrayBuffer/Uint8Array
 * de forma nativa en JS sin dependencias externas pesadas.
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const cleanBase64 = base64
    .replace(/^data:(image|audio)\/[^;]+;base64,/, '')
    .replace(/[\r\n\s]/g, '');
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) {
    lookup[chars.charCodeAt(i)] = i;
  }

  let bufferLength = Math.floor(cleanBase64.length * 0.75);
  if (cleanBase64.endsWith('==')) bufferLength -= 2;
  else if (cleanBase64.endsWith('=')) bufferLength -= 1;
  if (bufferLength <= 0) return new Uint8Array(0);

  const bytes = new Uint8Array(bufferLength);
  let p = 0;
  for (let i = 0; i < cleanBase64.length; i += 4) {
    const encoded1 = lookup[cleanBase64.charCodeAt(i)];
    const encoded2 = lookup[cleanBase64.charCodeAt(i + 1)];
    const encoded3 = lookup[cleanBase64.charCodeAt(i + 2)];
    const encoded4 = lookup[cleanBase64.charCodeAt(i + 3)];

    if (p < bufferLength) bytes[p++] = (encoded1 << 2) | (encoded2 >> 4);
    if (cleanBase64[i + 2] !== '=' && p < bufferLength) bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
    if (cleanBase64[i + 3] !== '=' && p < bufferLength) bytes[p++] = ((encoded3 & 3) << 6) | (encoded4 & 63);
  }
  return bytes;
}

function isAllowedLocalMediaUri(uri: string): boolean {
  if (!uri.startsWith('file://') && !uri.startsWith('content://')) return false;
  if (uri.includes('..')) return false;
  return true;
}

async function uploadMediaBuffer(
  uriOrBase64: string,
  options: {
    folder: string;
    ext: 'jpg' | 'm4a';
    contentType: 'image/jpeg' | 'audio/m4a';
    dataPrefix: 'data:image/' | 'data:audio/';
  }
): Promise<string> {
  if (!uriOrBase64) return '';

  // Si ya es una URL remota HTTPS, no es necesario volver a subirla
  if (uriOrBase64.startsWith('https://') || uriOrBase64.startsWith('http://')) {
    return uriOrBase64;
  }

  try {
    const coupleId = await getCurrentCoupleId();
    const safeFolder = options.folder.replace(/[^a-zA-Z0-9_-]/g, '');
    const prefix = coupleId ? `${coupleId}/${safeFolder}` : safeFolder;
    const fileName = `${prefix}/${Date.now()}-${generateUniqueSuffix()}.${options.ext}`;
    let fileBytes: Uint8Array;

    if (uriOrBase64.startsWith(options.dataPrefix)) {
      fileBytes = base64ToUint8Array(uriOrBase64);
    } else if (isAllowedLocalMediaUri(uriOrBase64) && FileSystemModule) {
      if (typeof FileSystemModule.getInfoAsync === 'function') {
        const info = await FileSystemModule.getInfoAsync(uriOrBase64);
        if (info.exists && typeof info.size === 'number' && info.size > MAX_MEDIA_BYTES) {
          console.warn('[SupabaseMediaService] Archivo excede límite de 10 MB');
          return '';
        }
      }
      const base64Data = await FileSystemModule.readAsStringAsync(uriOrBase64, {
        encoding: FileSystemModule.EncodingType?.Base64 || 'base64',
      });
      fileBytes = base64ToUint8Array(base64Data);
    } else {
      return uriOrBase64;
    }

    if (fileBytes.byteLength === 0 || fileBytes.byteLength > MAX_MEDIA_BYTES) {
      console.warn('[SupabaseMediaService] Tamaño de archivo inválido:', fileBytes.byteLength);
      return '';
    }

    const { data, error } = await supabase.storage
      .from('kmrg-media')
      .upload(fileName, fileBytes, {
        contentType: options.contentType,
        upsert: false,
      });

    if (error) {
      console.warn('[SupabaseMediaService] Storage upload fallback a local:', error.message);
      return uriOrBase64;
    }

    if (data?.path) {
      const { data: publicUrlData } = supabase.storage
        .from('kmrg-media')
        .getPublicUrl(data.path);
      if (publicUrlData?.publicUrl) {
        return publicUrlData.publicUrl;
      }
    }
  } catch (err) {
    console.warn('[SupabaseMediaService] Error en subida multimedia, usando fallback local:', err);
  }

  return uriOrBase64;
}

export const SupabaseMediaService = {
  /**
   * Sube una foto a Supabase Storage en el bucket 'kmrg-media' bajo `<coupleId>/<folder>/...`.
   * Valida tamaño máximo (10 MB) y evita sobrescritura (`upsert: false`).
   */
  async uploadPhoto(
    photoUriOrBase64: string,
    folder: 'memories' | 'avatars' | 'capsules' | 'places' = 'memories'
  ): Promise<string> {
    return uploadMediaBuffer(photoUriOrBase64, {
      folder,
      ext: 'jpg',
      contentType: 'image/jpeg',
      dataPrefix: 'data:image/',
    });
  },
};
