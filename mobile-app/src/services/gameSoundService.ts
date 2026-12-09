import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export type GameSoundEffect =
  | 'tap'
  | 'domino'
  | 'card'
  | 'chess'
  | 'splash'
  | 'hit'
  | 'success'
  | 'error'
  | 'victory'
  | 'heartbeat'
  | 'envelope'
  | 'cute'
  | 'tick';

const SOUND_ENABLED_STORAGE_KEY = '@kmrg_game_sounds_enabled_v1';

let soundsEnabled = true;
let loadedPreference = false;
const soundListeners = new Set<(enabled: boolean) => void>();

let ExpoAudio: any = null;
try {
  ExpoAudio = require('expo-audio');
} catch {
  ExpoAudio = null;
}

const ALL_GAME_SOUNDS: GameSoundEffect[] = [
  'tap',
  'domino',
  'card',
  'chess',
  'splash',
  'hit',
  'success',
  'error',
  'victory',
  'heartbeat',
  'envelope',
  'cute',
  'tick',
];

const nativePlayers = new Map<GameSoundEffect, any>();
let webAudioCtx: any = null;
let cachedCardNoiseBuffer: any = null;
let preloaded = false;

function getNativeSoundAsset(effect: GameSoundEffect): any {
  switch (effect) {
    case 'tap':
      return require('../../assets/sounds/tap.wav');
    case 'domino':
      return require('../../assets/sounds/domino.wav');
    case 'card':
      return require('../../assets/sounds/card.wav');
    case 'chess':
      return require('../../assets/sounds/chess.wav');
    case 'splash':
      return require('../../assets/sounds/splash.wav');
    case 'hit':
      return require('../../assets/sounds/hit.wav');
    case 'success':
      return require('../../assets/sounds/success.wav');
    case 'error':
      return require('../../assets/sounds/error.wav');
    case 'victory':
      return require('../../assets/sounds/victory.wav');
    case 'heartbeat':
      return require('../../assets/sounds/heartbeat.wav');
    case 'envelope':
      return require('../../assets/sounds/envelope.wav');
    case 'cute':
      return require('../../assets/sounds/cute.wav');
    case 'tick':
      return require('../../assets/sounds/tick.wav');
    default:
      return null;
  }
}

function notifySoundListeners(enabled: boolean): void {
  soundListeners.forEach((cb) => {
    try {
      cb(enabled);
    } catch {
      // Aislar fallos en listeners de UI
    }
  });
}

export async function loadGameSoundsPreference(): Promise<boolean> {
  if (loadedPreference) return soundsEnabled;
  try {
    const raw = await AsyncStorage.getItem(SOUND_ENABLED_STORAGE_KEY);
    if (raw === '0' || raw === 'false') {
      soundsEnabled = false;
    } else if (raw === '1' || raw === 'true') {
      soundsEnabled = true;
    }
  } catch {
    // Usar valor por defecto (true)
  }
  loadedPreference = true;
  notifySoundListeners(soundsEnabled);
  return soundsEnabled;
}

export function isGameSoundsEnabled(): boolean {
  return soundsEnabled;
}

export async function setGameSoundsEnabled(enabled: boolean): Promise<boolean> {
  soundsEnabled = Boolean(enabled);
  loadedPreference = true;
  try {
    await AsyncStorage.setItem(SOUND_ENABLED_STORAGE_KEY, soundsEnabled ? '1' : '0');
  } catch {
    // Ignorar error de almacenamiento
  }
  notifySoundListeners(soundsEnabled);
  return soundsEnabled;
}

export async function toggleGameSoundsEnabled(): Promise<boolean> {
  const next = await setGameSoundsEnabled(!soundsEnabled);
  if (next) {
    void playGameSound('tap');
  }
  return next;
}

export function subscribeGameSoundsEnabled(listener: (enabled: boolean) => void): () => void {
  soundListeners.add(listener);
  listener(soundsEnabled);
  if (!loadedPreference) {
    void loadGameSoundsPreference();
  }
  return () => {
    soundListeners.delete(listener);
  };
}

function playWebAudioTone(effect: GameSoundEffect): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!webAudioCtx) {
      webAudioCtx = new AudioCtx();
    }
    if (webAudioCtx.state === 'suspended') {
      void webAudioCtx.resume();
    }

    const now = webAudioCtx.currentTime;
    const playTone = (
      freq: number,
      dur: number,
      offset = 0,
      type: OscillatorType = 'sine',
      gainVal = 0.14,
      endFreq?: number,
    ) => {
      const osc = webAudioCtx.createOscillator();
      const gain = webAudioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + offset);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + offset + dur);
      }
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(gainVal, now + offset + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(gain);
      gain.connect(webAudioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    };

    switch (effect) {
      case 'tap':
        playTone(520, 0.06, 0, 'sine', 0.12, 300);
        break;
      case 'domino':
        playTone(1550, 0.045, 0, 'triangle', 0.14, 980);
        playTone(1280, 0.045, 0.024, 'triangle', 0.1, 820);
        break;
      case 'card': {
        // Sonido instantáneo de carta/papel deslizándose usando buffer de ruido pre-cacheados
        const dur = 0.12;
        if (!cachedCardNoiseBuffer) {
          const sampleCount = Math.floor(webAudioCtx.sampleRate * dur);
          const noiseBuf = webAudioCtx.createBuffer(1, sampleCount, webAudioCtx.sampleRate);
          const data = noiseBuf.getChannelData(0);
          for (let i = 0; i < sampleCount; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          cachedCardNoiseBuffer = noiseBuf;
        }
        const src = webAudioCtx.createBufferSource();
        src.buffer = cachedCardNoiseBuffer;
        const filter = webAudioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.6, now);
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(3400, now + 0.045);
        filter.frequency.exponentialRampToValueAtTime(1600, now + dur);

        const gain = webAudioCtx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.32, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.14, now + 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(webAudioCtx.destination);
        src.start(now);
        src.stop(now + dur + 0.01);
        break;
      }
      case 'chess':
        playTone(280, 0.09, 0, 'triangle', 0.16, 150);
        playTone(620, 0.05, 0, 'sine', 0.07, 420);
        break;
      case 'splash':
        playTone(380, 0.18, 0, 'sine', 0.12, 140);
        break;
      case 'hit':
        playTone(150, 0.18, 0, 'sawtooth', 0.14, 55);
        break;
      case 'success':
        playTone(523.25, 0.12, 0, 'sine', 0.12);
        playTone(659.25, 0.12, 0.07, 'sine', 0.12);
        playTone(783.99, 0.16, 0.14, 'sine', 0.13);
        break;
      case 'error':
        playTone(220, 0.1, 0, 'triangle', 0.12, 180);
        playTone(175, 0.12, 0.08, 'triangle', 0.12, 140);
        break;
      case 'victory':
        playTone(523.25, 0.14, 0, 'triangle', 0.13);
        playTone(659.25, 0.14, 0.08, 'triangle', 0.13);
        playTone(783.99, 0.16, 0.16, 'triangle', 0.13);
        playTone(1046.5, 0.28, 0.24, 'triangle', 0.15);
        break;
      case 'heartbeat':
        playTone(175, 0.11, 0, 'triangle', 0.28, 115);
        playTone(350, 0.06, 0, 'sine', 0.16, 220);
        playTone(150, 0.12, 0.145, 'triangle', 0.24, 95);
        playTone(300, 0.06, 0.145, 'sine', 0.14, 190);
        break;
      case 'envelope': {
        const dur = 0.2;
        if (!cachedCardNoiseBuffer) {
          const sampleCount = Math.floor(webAudioCtx.sampleRate * 0.12);
          const noiseBuf = webAudioCtx.createBuffer(1, sampleCount, webAudioCtx.sampleRate);
          const data = noiseBuf.getChannelData(0);
          for (let i = 0; i < sampleCount; i++) data[i] = Math.random() * 2 - 1;
          cachedCardNoiseBuffer = noiseBuf;
        }
        playTone(420, 0.04, 0, 'sine', 0.1, 260);
        const src = webAudioCtx.createBufferSource();
        src.buffer = cachedCardNoiseBuffer;
        const filter = webAudioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.4, now);
        filter.frequency.setValueAtTime(1000, now);
        filter.frequency.exponentialRampToValueAtTime(2800, now + 0.09);
        const gain = webAudioCtx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(webAudioCtx.destination);
        src.start(now);
        src.stop(now + dur + 0.01);
        break;
      }
      case 'cute':
        playTone(680, 0.09, 0, 'sine', 0.14, 1020);
        playTone(880, 0.11, 0.085, 'sine', 0.15, 1280);
        break;
      case 'tick':
        playTone(1420, 0.03, 0, 'triangle', 0.1, 860);
        break;
    }
  } catch {
    // Ignorar fallos de Web Audio
  }
}

/**
 * Precarga la preferencia y todos los players nativos al abrir Juegos
 * para eliminar latencia en el primer toque.
 */
export function preloadGameSounds(): void {
  if (!loadedPreference) {
    void loadGameSoundsPreference();
  }
  if (preloaded) return;
  preloaded = true;

  if (Platform.OS === 'web') return;
  if (!ExpoAudio || typeof ExpoAudio.createAudioPlayer !== 'function') return;

  if (typeof ExpoAudio.setAudioModeAsync === 'function') {
    void ExpoAudio.setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    }).catch(() => {});
  }

  for (const effect of ALL_GAME_SOUNDS) {
    if (!nativePlayers.has(effect)) {
      try {
        const asset = getNativeSoundAsset(effect);
        if (asset) {
          nativePlayers.set(effect, ExpoAudio.createAudioPlayer(asset));
        }
      } catch {
        // Ignorar fallos individuales de precarga
      }
    }
  }
}

/**
 * Reproduce un efecto de sonido corto de forma inmediata (sin awaits en la ruta crítica).
 * 100% seguro en iOS, Android, Web y entornos de pruebas Node.
 */
export function playGameSound(effect: GameSoundEffect): void {
  if (!loadedPreference) {
    void loadGameSoundsPreference();
  }
  if (!soundsEnabled) return;

  if (Platform.OS === 'web') {
    playWebAudioTone(effect);
    return;
  }

  if (!ExpoAudio || typeof ExpoAudio.createAudioPlayer !== 'function') {
    return;
  }

  try {
    let player = nativePlayers.get(effect);
    if (!player) {
      const asset = getNativeSoundAsset(effect);
      if (!asset) return;
      player = ExpoAudio.createAudioPlayer(asset);
      nativePlayers.set(effect, player);
    }
    if (typeof player.seekTo === 'function' && (player.currentTime ?? 0) > 0) {
      void player.seekTo(0);
    }
    if (typeof player.play === 'function') {
      player.play();
    }
  } catch {
    // Silencioso si el dispositivo no puede reproducir audio
  }
}
