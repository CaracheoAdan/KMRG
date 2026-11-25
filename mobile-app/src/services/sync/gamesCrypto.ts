import type { GamesState } from './syncDefaults';

// Sellado de información oculta (manos y mazos) para que los payloads de red no viajen en texto plano
const SEAL_KEY =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_VAULT_KEY) ||
  'KMRG_COUPLE_VAULT_2026';

export function sealHiddenData<T>(data: T): string {
  try {
    const json = JSON.stringify(data);
    let out = '';
    for (let i = 0; i < json.length; i++) {
      const code = json.charCodeAt(i) ^ SEAL_KEY.charCodeAt(i % SEAL_KEY.length);
      out += code.toString(16).padStart(4, '0');
    }
    return `kmrg_sealed:${out}`;
  } catch {
    return '';
  }
}

export function unsealHiddenData<T>(raw: unknown, fallback: T): T {
  if (Array.isArray(raw)) return raw as unknown as T;
  if (typeof raw === 'string' && raw.startsWith('kmrg_sealed:')) {
    try {
      const hex = raw.slice('kmrg_sealed:'.length);
      let json = '';
      for (let i = 0; i < hex.length; i += 4) {
        const code =
          parseInt(hex.slice(i, i + 4), 16) ^ SEAL_KEY.charCodeAt((i / 4) % SEAL_KEY.length);
        json += String.fromCharCode(code);
      }
      return JSON.parse(json) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function sealGamesPayloadForNetwork(state: GamesState): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...state };
  if (state.domino) {
    copy.domino = {
      ...state.domino,
      handKarla: sealHiddenData(state.domino.handKarla),
      handJavier: sealHiddenData(state.domino.handJavier),
      boneyard: sealHiddenData(state.domino.boneyard),
    };
  }
  if (state.uno) {
    copy.uno = {
      ...state.uno,
      deck: sealHiddenData(state.uno.deck),
      handKarla: sealHiddenData(state.uno.handKarla),
      handJavier: sealHiddenData(state.uno.handJavier),
    };
  }
  return copy;
}
