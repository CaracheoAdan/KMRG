/**
 * Presets de física de resorte y tiempos para microinteracciones fluidas a 60/120fps.
 * Módulo puro (sin dependencias nativas) para compatibilidad total con tests y SSR.
 */

export const SPRINGS = {
  snappy: { damping: 20, stiffness: 320, mass: 0.8 },
  gentle: { damping: 18, stiffness: 180, mass: 1 },
  bouncy: { damping: 11, stiffness: 220, mass: 0.9 },
} as const;

export const DURATIONS = {
  fast: 160,
  base: 240,
  slow: 360,
} as const;

export const PRESS_SCALE = 0.97;
export const STAGGER_MS = 45;
