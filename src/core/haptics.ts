/** Retour haptique mobile, silencieux si l'API n'existe pas ou si l'option est coupee. */
let enabled = true;

export function setHapticsEnabled(value: boolean): void {
  enabled = value;
}

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function vibrate(pattern: number | number[]): void {
  if (!enabled || !isHapticsSupported()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* certains navigateurs refusent la vibration hors geste utilisateur */
  }
}

export const HAPTIC = {
  tap: 12,
  success: [0, 30, 40, 30] as number[],
  error: [0, 90] as number[],
  keyPress: 8,
} as const;
