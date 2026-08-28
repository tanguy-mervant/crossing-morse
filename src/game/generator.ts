import { createRng, pick, randomInt, randomSeed, shuffle, type Rng } from '@/core/rng';
import type {
  ActionMode,
  EventKind,
  GameConfig,
  GameDefinition,
  ItemId,
  LandmarkKind,
  PathDef,
  PathEvent,
  StepDef,
} from '@/core/types';
import { EVENT_KINDS, getEvent } from './events';
import { ITEMS } from './items';

const LANDMARKS: readonly LandmarkKind[] = ['tree', 'rock', 'stream', 'cave', 'mushroom', 'log'];

/**
 * Repartit `total` occurrences sur `values` de la maniere la plus equilibree
 * possible ; le reliquat est comble par des valeurs tirees au hasard.
 */
export function balancedPool<T>(rng: Rng, values: readonly T[], total: number): Map<T, number> {
  const counts = new Map<T, number>();
  const base = Math.floor(total / values.length);
  values.forEach((value) => counts.set(value, base));

  let remainder = total - base * values.length;
  const fillers = shuffle(rng, values);
  let cursor = 0;
  while (remainder > 0) {
    const value = fillers[cursor % fillers.length];
    counts.set(value, (counts.get(value) ?? 0) + 1);
    cursor += 1;
    remainder -= 1;
  }
  return counts;
}

/**
 * Nombre maximum de fois qu'une meme lettre peut apparaitre sur une etape.
 * Le cahier des charges interdit les doublons, sauf quand la partie ne
 * comporte qu'une ou deux lettres.
 */
export function maxRepeatsPerStep(letterCount: number): number {
  if (letterCount <= 1) return 3;
  if (letterCount === 2) return 2;
  return 1;
}

/** Retire une occurrence du pool en privilegiant les valeurs les plus restantes. */
function drawFromPool<T>(rng: Rng, counts: Map<T, number>, allowed: (value: T) => boolean): T | null {
  let best: T[] = [];
  let bestCount = 0;
  counts.forEach((count, value) => {
    if (count <= 0 || !allowed(value)) return;
    if (count > bestCount) {
      bestCount = count;
      best = [value];
    } else if (count === bestCount) {
      best.push(value);
    }
  });
  if (best.length === 0) return null;
  const chosen = pick(rng, best);
  counts.set(chosen, (counts.get(chosen) ?? 0) - 1);
  return chosen;
}

/**
 * Distribue les lettres de la partie sur les 3 chemins de chaque etape :
 * repartition equilibree sur l'ensemble de la traversee et contrainte
 * anti-doublon a l'interieur d'une etape.
 */
export function assignPathLetters(rng: Rng, letters: readonly string[], stepCount: number): string[][] {
  const counts = balancedPool(rng, letters, stepCount * 3);
  const maxRepeats = maxRepeatsPerStep(letters.length);
  const steps: string[][] = [];

  for (let step = 0; step < stepCount; step += 1) {
    const chosen: string[] = [];
    for (let slot = 0; slot < 3; slot += 1) {
      const occurrences = (letter: string) => chosen.filter((item) => item === letter).length;
      const letter =
        drawFromPool(rng, counts, (candidate) => occurrences(candidate) < maxRepeats) ??
        drawFromPool(rng, counts, () => true) ??
        pick(rng, letters);
      chosen.push(letter);
    }
    steps.push(shuffle(rng, chosen));
  }

  return steps;
}

/** Un evenement par chemin, equilibre sur les 6 types, sauf sur la derniere etape. */
function assignPathEvents(rng: Rng, stepCount: number): (PathEvent | null)[][] {
  const eventSlots = Math.max(0, stepCount - 1) * 3;
  const counts = balancedPool<EventKind>(rng, EVENT_KINDS, eventSlots);
  const steps: (PathEvent | null)[][] = [];

  for (let step = 0; step < stepCount; step += 1) {
    if (step === stepCount - 1) {
      steps.push([null, null, null]);
      continue;
    }
    const row: (PathEvent | null)[] = [];
    for (let slot = 0; slot < 3; slot += 1) {
      const kind = drawFromPool(rng, counts, () => true) ?? pick(rng, EVENT_KINDS);
      const def = getEvent(kind);
      const event: PathEvent = { kind, flavor: pick(rng, def.flavors) };
      if (def.numberSource === 'random') event.digit = randomInt(rng, 0, 9);
      row.push(event);
    }
    steps.push(row);
  }

  return steps;
}

/**
 * Caractere porte par chaque item : fixe si la ponctuation est activee, sinon
 * une lettre de la partie tiree au hasard (stable pour toute la partie).
 */
function assignItemChars(rng: Rng, config: GameConfig): Record<ItemId, string> {
  const result = {} as Record<ItemId, string>;
  if (config.punctuation) {
    ITEMS.forEach((item) => {
      result[item.id] = item.punctuationChar;
    });
    return result;
  }
  const pool = shuffle(rng, config.letters);
  ITEMS.forEach((item, index) => {
    result[item.id] = pool[index % pool.length];
  });
  return result;
}

/**
 * Mode de chaque chemin. En mode "Les deux", on repartit ecoute et ecriture a
 * parts egales sur l'ensemble de la traversee.
 */
function assignPathModes(rng: Rng, config: GameConfig, stepCount: number): ActionMode[][] {
  if (config.mode !== 'both') {
    const mode: ActionMode = config.mode;
    return Array.from({ length: stepCount }, () => [mode, mode, mode]);
  }
  const counts = balancedPool<ActionMode>(rng, ['listen', 'write'], stepCount * 3);
  return Array.from({ length: stepCount }, () =>
    Array.from({ length: 3 }, () => drawFromPool(rng, counts, () => true) ?? 'listen'),
  );
}

export function generateGame(config: GameConfig, stepCount: number, seed = randomSeed()): GameDefinition {
  if (config.letters.length === 0) throw new Error('Une partie necessite au moins une lettre.');
  const rng = createRng(seed);

  const letterRows = assignPathLetters(rng, config.letters, stepCount);
  const eventRows = assignPathEvents(rng, stepCount);
  const modeRows = assignPathModes(rng, config, stepCount);

  const steps: StepDef[] = letterRows.map((letters, index) => {
    const paths: PathDef[] = letters.map((letter, slot) => ({
      index: slot,
      letter,
      mode: modeRows[index][slot],
      event: eventRows[index][slot],
    }));
    return { index, landmark: pick(rng, LANDMARKS), paths };
  });

  return { seed, config, steps, itemChars: assignItemChars(rng, config) };
}
