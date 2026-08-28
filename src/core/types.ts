/** Mode choisi a la creation de la partie. */
export type PlayMode = 'listen' | 'write' | 'both';

/** Mode effectif d'une action donnee ("both" est resolu action par action). */
export type ActionMode = 'listen' | 'write';

export type KeyboardLayout = 'azerty' | 'qwerty';

export type ItemId = 'water' | 'food' | 'fist' | 'shield' | 'bandage';

export type EventKind = 'meeting' | 'thirst' | 'hunger' | 'blocked' | 'attacked' | 'wounded';

export type LandmarkKind = 'tree' | 'rock' | 'stream' | 'cave' | 'mushroom' | 'log';

export type PresetKind = 'lesson' | 'all' | 'custom';

export interface GameConfig {
  mode: PlayMode;
  /** Lettres A-Z retenues pour la partie (au moins une). */
  letters: string[];
  /** Active les 5 caracteres de ponctuation des items : , . ? / = */
  punctuation: boolean;
  /** Active les chiffres 0-9 ; sinon toute action chiffree est ignoree. */
  digits: boolean;
  presetKind: PresetKind;
  presetLabel: string;
  lessonId?: number;
}

/** Un evenement place sur un chemin, avec ses parametres tires a la generation. */
export interface PathEvent {
  kind: EventKind;
  /** Chiffre impose par les evenements "Bloque" et "Attaque". */
  digit?: number;
  /** Variante narrative (araignee, branche, ...) pour l'affichage. */
  flavor?: string;
}

export interface PathDef {
  index: number;
  letter: string;
  /**
   * Mode de l'action d'emprunt, fixe des la generation : le chemin peut ainsi
   * afficher la lettre (ecriture) ou rester muet (ecoute) sans rien devoiler.
   */
  mode: ActionMode;
  /** Null uniquement apres la derniere etape : la partie s'arrete la. */
  event: PathEvent | null;
}

export interface StepDef {
  index: number;
  landmark: LandmarkKind;
  paths: PathDef[];
}

export interface GameDefinition {
  seed: number;
  config: GameConfig;
  steps: StepDef[];
  /** Caractere porte par chaque item, fixe pour toute la partie. */
  itemChars: Record<ItemId, string>;
}

export type ActionSource = 'start' | 'path' | 'event';

/** Une action a realiser : "representer" un caractere, ecoute ou ecriture. */
export interface GameAction {
  id: string;
  char: string;
  mode: ActionMode;
  source: ActionSource;
  /** Texte affiche au joueur pour situer l'action. */
  label: string;
  /** Item de l'inventaire a mettre en avant, le cas echeant. */
  itemId?: ItemId;
}

export interface ModeStats {
  successes: number;
  errors: number;
  assisted: number;
}

export interface Stats {
  listen: ModeStats;
  write: ModeStats;
}

export function emptyModeStats(): ModeStats {
  return { successes: 0, errors: 0, assisted: 0 };
}

export function emptyStats(): Stats {
  return { listen: emptyModeStats(), write: emptyModeStats() };
}

/**
 * Ratio de reussite : une action assistee compte pour 0 mais reste au
 * denominateur, comme demande dans le cahier des charges.
 */
export function ratio(stats: ModeStats): number | null {
  const total = stats.successes + stats.errors + stats.assisted;
  return total === 0 ? null : stats.successes / total;
}

export function formatRatio(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)} %`;
}

export function mergeModeStats(a: ModeStats, b: ModeStats): ModeStats {
  return {
    successes: a.successes + b.successes,
    errors: a.errors + b.errors,
    assisted: a.assisted + b.assisted,
  };
}

export function mergeStats(a: Stats, b: Stats): Stats {
  return {
    listen: mergeModeStats(a.listen, b.listen),
    write: mergeModeStats(a.write, b.write),
  };
}
