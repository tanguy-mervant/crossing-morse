/**
 * Table du morse international (ITU-R M.1677-1) restreinte au perimetre du jeu :
 * les 26 lettres, les 10 chiffres et les 5 caracteres de ponctuation des items.
 */
export const MORSE_TABLE: Readonly<Record<string, string>> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
  ',': '--..--',
  '.': '.-.-.-',
  '?': '..--..',
  '/': '-..-.',
  '=': '-...-',
};

/** Les 5 caracteres de ponctuation utilises par les items de l'inventaire. */
export const PUNCTUATION_CHARS = [',', '.', '?', '/', '='] as const;

/** Les 10 chiffres. */
export const DIGIT_CHARS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/** Les 26 lettres, dans l'ordre alphabetique. */
export const ALPHABET_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const REVERSE_TABLE: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(MORSE_TABLE).map(([char, code]) => [code, char]),
);

/** Code morse d'un caractere, ou chaine vide si hors perimetre. */
export function toMorse(char: string): string {
  return MORSE_TABLE[char.toUpperCase()] ?? '';
}

/** Caractere correspondant a une suite de points/traits, ou null. */
export function fromMorse(code: string): string | null {
  return REVERSE_TABLE[code] ?? null;
}

/** Vrai si `code` est un debut valide du code morse de `char` (saisie en cours). */
export function isMorsePrefixOf(code: string, char: string): boolean {
  const target = toMorse(char);
  return target.length > 0 && target.startsWith(code);
}

/** Rendu lisible d'un code morse : points et tirets typographiques espaces. */
export function prettyMorse(code: string): string {
  return code
    .split('')
    .map((symbol) => (symbol === '.' ? '•' : '–'))
    .join(' ');
}

/** Duree d'une unite morse en millisecondes pour une vitesse en mots/minute (PARIS). */
export function unitMs(wpm: number): number {
  return 1200 / wpm;
}
