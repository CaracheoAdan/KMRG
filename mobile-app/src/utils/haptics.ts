import { Platform } from 'react-native';

let HapticsMod: any = null;
try {
  HapticsMod = require('expo-haptics');
} catch {
  HapticsMod = null;
}

function canVibrate(): boolean {
  return Platform.OS !== 'web' && Boolean(HapticsMod);
}

/** Toque ligero al interactuar con controles clave. */
export function triggerLightTap(): void {
  if (!canVibrate()) return;
  try {
    void HapticsMod.impactAsync(HapticsMod.ImpactFeedbackStyle.Light);
  } catch {}
}

/** Feedback sutil de selección para chips, tabs y controles segmentados. */
export function triggerSelection(): void {
  if (!canVibrate()) return;
  try {
    void HapticsMod.selectionAsync();
  } catch {}
}

/** Advertencia táctil sutil para acciones de atención o error. */
export function triggerWarning(): void {
  if (!canVibrate()) return;
  try {
    void HapticsMod.notificationAsync(HapticsMod.NotificationFeedbackType.Warning);
  } catch {}
}

/** Confirmación suave al completar una acción (ej. abrir sobre, guardar o alimentar a Pochito). */
export function triggerSoftSuccess(): void {
  if (!canVibrate()) return;
  try {
    void HapticsMod.notificationAsync(HapticsMod.NotificationFeedbackType.Success);
  } catch {}
}

/** Doble pulso orgánico ("lub-dub") al enviar un latido "Pensando en ti". */
export function triggerHeartbeatHaptic(): void {
  if (!canVibrate()) return;
  try {
    void HapticsMod.impactAsync(HapticsMod.ImpactFeedbackStyle.Medium);
    setTimeout(() => {
      try {
        void HapticsMod.impactAsync(HapticsMod.ImpactFeedbackStyle.Heavy);
      } catch {}
    }, 115);
  } catch {}
}

/** Celebración especial cuando hay Match en Cine o se desbloquea un logro. */
export function triggerCelebrationHaptic(): void {
  if (!canVibrate()) return;
  try {
    void HapticsMod.notificationAsync(HapticsMod.NotificationFeedbackType.Success);
    setTimeout(() => {
      try {
        void HapticsMod.impactAsync(HapticsMod.ImpactFeedbackStyle.Light);
      } catch {}
    }, 160);
  } catch {}
}
