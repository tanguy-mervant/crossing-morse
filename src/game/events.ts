import type { EventKind, ItemId } from '@/core/types';

/** Ce que demande la seconde action d'un evenement. */
export type EventNumberSource =
  /** Le nombre de compagnons actuellement dans le groupe. */
  | 'companions'
  /** Un chiffre tire au hasard entre 0 et 9 a la generation de la partie. */
  | 'random';

export interface EventDef {
  kind: EventKind;
  label: string;
  /** Item de l'inventaire dont il faut representer le caractere, si applicable. */
  item: ItemId | null;
  numberSource: EventNumberSource;
  /** Variantes narratives, tirees a la generation. */
  flavors: readonly string[];
}

export const EVENTS: readonly EventDef[] = [
  {
    kind: 'meeting',
    label: 'Rencontre',
    item: null,
    numberSource: 'companions',
    flavors: ['une luciole egaree', 'une luciole blessee', 'une luciole voyageuse'],
  },
  {
    kind: 'thirst',
    label: 'Soif',
    item: 'water',
    numberSource: 'companions',
    flavors: ['la gorge seche', 'une longue traversee sans eau'],
  },
  {
    kind: 'hunger',
    label: 'Faim',
    item: 'food',
    numberSource: 'companions',
    flavors: ['le ventre vide', 'plus une miette depuis des heures'],
  },
  {
    kind: 'blocked',
    label: 'Bloque',
    item: 'fist',
    numberSource: 'random',
    flavors: ['une branche', 'une roche', 'un feuillage'],
  },
  {
    kind: 'attacked',
    label: 'Attaque',
    item: 'shield',
    numberSource: 'random',
    flavors: ['une araignee', 'un oiseau', 'un rongeur'],
  },
  {
    kind: 'wounded',
    label: 'Blesse',
    item: 'bandage',
    numberSource: 'companions',
    flavors: ['une aile froissee', 'une egratignure'],
  },
];

export const EVENT_KINDS: readonly EventKind[] = EVENTS.map((event) => event.kind);

export function getEvent(kind: EventKind): EventDef {
  const found = EVENTS.find((event) => event.kind === kind);
  if (!found) throw new Error(`Evenement inconnu : ${kind}`);
  return found;
}
