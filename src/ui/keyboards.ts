import type { KeyboardLayout } from '@/core/types';

/**
 * Dispositions du clavier de jeu. Les rangees sont toujours affichees en
 * entier : les touches hors configuration sont grisees et verrouillees, pour
 * que le clavier ne bouge jamais d'une partie a l'autre.
 */
const LETTER_ROWS: Record<KeyboardLayout, string[]> = {
  azerty: ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'],
  qwerty: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
};

const DIGIT_ROW = '1234567890';
const PUNCTUATION_ROW = ',.?/=';

export interface KeyboardRow {
  id: string;
  keys: string[];
}

export function keyboardRows(layout: KeyboardLayout): KeyboardRow[] {
  return [
    { id: 'digits', keys: DIGIT_ROW.split('') },
    ...LETTER_ROWS[layout].map((row, index) => ({ id: `letters-${index}`, keys: row.split('') })),
    { id: 'punctuation', keys: PUNCTUATION_ROW.split('') },
  ];
}

/** Ensemble des caracteres actifs pour une configuration de partie donnee. */
export function activeChars(letters: readonly string[], digits: boolean, punctuation: boolean): Set<string> {
  const set = new Set(letters.map((letter) => letter.toUpperCase()));
  if (digits) DIGIT_ROW.split('').forEach((digit) => set.add(digit));
  if (punctuation) PUNCTUATION_ROW.split('').forEach((char) => set.add(char));
  return set;
}
