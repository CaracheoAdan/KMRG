export type CoupleFeatureKey =
  | 'daily_question'
  | 'coupons'
  | 'date_roulette'
  | 'napkin_doodle'
  | 'first_times'
  | 'today_song'
  | 'quiz'
  | 'gratitude'
  | 'events'
  | 'important_dates'
  | 'savings'
  | 'security'
  | 'backup'
  | 'global_search'
  | 'pochito_achievements'
  | 'help_guide';

export const MAX_FEATURE_STACK_DEPTH = 8;

/**
 * Inserta una feature en la pila de navegación evitando duplicados consecutivos
 * y acotando la profundidad máxima para prevenir ciclos infinitos.
 */
export function pushFeatureToStack(
  stack: CoupleFeatureKey[],
  key: CoupleFeatureKey,
): CoupleFeatureKey[] {
  if (stack.length > 0 && stack[stack.length - 1] === key) {
    return stack;
  }
  const withoutExisting = stack.filter((item) => item !== key);
  const next = [...withoutExisting, key];
  return next.slice(-MAX_FEATURE_STACK_DEPTH);
}

/**
 * Quita la feature superior de la pila (navegación "Atrás").
 */
export function popFeatureFromStack(stack: CoupleFeatureKey[]): CoupleFeatureKey[] {
  if (stack.length <= 1) return [];
  return stack.slice(0, -1);
}

export function getActiveFeatureFromStack(
  stack: CoupleFeatureKey[],
): CoupleFeatureKey | null {
  return stack.length > 0 ? stack[stack.length - 1] : null;
}

export function canGoBackInFeatureStack(stack: CoupleFeatureKey[]): boolean {
  return stack.length > 1;
}
