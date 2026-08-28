import { shuffle, type Rng } from '@/core/rng';
import type { ActionMode, GameAction, GameConfig, ItemId, PathEvent, PlayMode } from '@/core/types';
import { getEvent } from './events';
import { getItem } from './items';

/**
 * Choisit le mode de chaque action. En mode "Les deux", on pioche dans un sac
 * de 2 elements remelange a chaque vidage : l'alternance reste aleatoire mais
 * les deux competences restent equilibrees sur la duree.
 */
export class ModePicker {
  private bag: ActionMode[] = [];

  constructor(
    private readonly mode: PlayMode,
    private readonly rng: Rng,
  ) {}

  next(): ActionMode {
    if (this.mode !== 'both') return this.mode;
    if (this.bag.length === 0) this.bag = shuffle(this.rng, ['listen', 'write'] as ActionMode[]);
    return this.bag.pop() as ActionMode;
  }
}

let actionCounter = 0;
function nextActionId(): string {
  actionCounter += 1;
  return `action-${actionCounter}`;
}

/**
 * Un nombre se represente chiffre par chiffre : 12 demande "1" puis "2",
 * comme en transmission morse reelle.
 */
function digitsOf(value: number): string[] {
  return Math.max(0, Math.trunc(value)).toString().split('');
}

function numberActions(
  value: number,
  label: string,
  config: GameConfig,
  picker: ModePicker,
): GameAction[] {
  if (!config.digits) return [];
  const digits = digitsOf(value);
  return digits.map((digit, index) => ({
    id: nextActionId(),
    char: digit,
    mode: picker.next(),
    source: 'event' as const,
    label: digits.length > 1 ? `${label} (${index + 1}/${digits.length})` : label,
  }));
}

/** Action d'ouverture : representer le chiffre 0. */
export function buildStartActions(config: GameConfig, picker: ModePicker): GameAction[] {
  if (!config.digits) return [];
  return [
    {
      id: nextActionId(),
      char: '0',
      mode: picker.next(),
      source: 'start',
      label: 'Depart : aucun compagnon pour l’instant',
    },
  ];
}

/** Action d'emprunt d'un chemin ; le mode a ete fixe a la generation. */
export function buildPathAction(letter: string, mode: ActionMode): GameAction {
  return {
    id: nextActionId(),
    char: letter,
    mode,
    source: 'path',
    label: 'Emprunter ce chemin',
  };
}

/**
 * Actions d'un evenement : d'abord le caractere de l'item concerne (sauf pour
 * la rencontre), puis le nombre demande.
 */
export function buildEventActions(
  event: PathEvent,
  companionsAfterEvent: number,
  itemChars: Record<ItemId, string>,
  config: GameConfig,
  picker: ModePicker,
): GameAction[] {
  const def = getEvent(event.kind);
  const actions: GameAction[] = [];

  if (def.item) {
    actions.push({
      id: nextActionId(),
      char: itemChars[def.item],
      mode: picker.next(),
      source: 'event',
      label: `${def.label} : utiliser ${getItem(def.item).label.toLowerCase()}`,
      itemId: def.item,
    });
  }

  if (def.numberSource === 'companions') {
    actions.push(
      ...numberActions(
        companionsAfterEvent,
        event.kind === 'meeting'
          ? 'Rencontre : representer la taille du groupe'
          : `${def.label} : representer la taille du groupe`,
        config,
        picker,
      ),
    );
  } else {
    actions.push(...numberActions(event.digit ?? 0, `${def.label} : franchir l’obstacle`, config, picker));
  }

  return actions;
}

/** Nombre de compagnons apres resolution de l'evenement. */
export function companionsAfter(event: PathEvent, companions: number): number {
  return event.kind === 'meeting' ? companions + 1 : companions;
}
