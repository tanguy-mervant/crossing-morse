/**
 * Progression Koch du cahier des charges : chaque lecon ajoute des lettres et
 * allonge la traversee de 5 etapes.
 */
export interface Lesson {
  /** Numero de lecon, a partir de 1. */
  id: number;
  /** Lettres introduites par cette lecon. */
  added: string[];
  /** Toutes les lettres disponibles jusqu'a cette lecon incluse. */
  letters: string[];
  /** Nombre d'etapes de la traversee. */
  steps: number;
}

const LESSON_ADDITIONS: readonly string[] = [
  'KM',
  'R',
  'S',
  'U',
  'A',
  'P',
  'T',
  'L',
  'O',
  'W',
  'I',
  'N',
  'J',
  'E',
  'F',
  'Y',
  'V',
  'G',
  'Q',
  'Z',
  'H',
  'B',
  'C',
  'D',
  'X',
];

/**
 * Nombre d'etapes deduit du nombre de lettres.
 * Le tableau des lecons donne 10 etapes pour 2 lettres et +5 par lettre
 * supplementaire, soit exactement 5 etapes par lettre.
 */
export function stepsForLetterCount(letterCount: number): number {
  return Math.max(5, letterCount * 5);
}

export const LESSONS: readonly Lesson[] = LESSON_ADDITIONS.reduce<Lesson[]>((acc, addition, index) => {
  const added = addition.split('');
  const letters = [...(acc[index - 1]?.letters ?? []), ...added];
  acc.push({
    id: index + 1,
    added,
    letters,
    steps: stepsForLetterCount(letters.length),
  });
  return acc;
}, []);

/** Derniere lecon : les 26 lettres. Sert de base au mode "All". */
export const FINAL_LESSON: Lesson = LESSONS[LESSONS.length - 1];

export function getLesson(id: number): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}
