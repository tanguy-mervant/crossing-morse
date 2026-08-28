import { create } from 'zustand';
import { createRng, randomSeed } from '@/core/rng';
import { isMorsePrefixOf, toMorse } from '@/core/morse';
import {
  emptyStats,
  type ActionMode,
  type GameAction,
  type GameConfig,
  type GameDefinition,
  type ItemId,
  type PathDef,
  type StepDef,
  type Stats,
} from '@/core/types';
import { ModePicker, buildEventActions, buildPathAction, buildStartActions, companionsAfter } from '@/game/actions';
import { generateGame } from '@/game/generator';
import { getEvent } from '@/game/events';
import { useProfileStore } from './profileStore';

/** Duree de l'animation de deplacement le long d'un chemin, partagee avec Phaser. */
export const TRAVEL_MS = 900;

export type GamePhase =
  /** Aucune partie en cours. */
  | 'idle'
  /** Une action est en attente (ecouter/selectionner ou ecrire). */
  | 'action'
  /** Le joueur doit choisir un des trois chemins. */
  | 'choosing'
  /** La luciole se deplace : aucune saisie acceptee. */
  | 'traveling'
  /** Traversee terminee, ecran de bilan. */
  | 'finished';

export type AnswerResult = 'correct' | 'wrong' | 'ignored';

export interface GameStoreState {
  definition: GameDefinition | null;
  phase: GamePhase;
  currentStep: number;
  chosenPath: number | null;
  queue: GameAction[];
  queueIndex: number;
  /** Assistance utilisee sur l'action courante. */
  assisted: boolean;
  companions: number;
  unlockedItems: ItemId[];
  stats: Stats;
  /** Compteur et cible de la derniere erreur, pour l'animation rouge. */
  errorToken: number;
  errorChar: string | null;
  /** Saisie morse en cours (mode ecriture). */
  morseInput: string;

  startGame: (config: GameConfig, stepCount: number, seed?: number) => void;
  choosePath: (index: number) => void;
  answerChar: (char: string) => AnswerResult;
  pushMorseSymbol: (symbol: '.' | '-') => AnswerResult;
  resetMorseInput: () => void;
  useAssist: () => void;
  quit: () => void;
}

/** Etat non serialisable, recree a chaque partie. */
let picker: ModePicker | null = null;
let travelTimer: number | null = null;
/** Derniere etape dont l'animation de deplacement a deja ete jouee. */
let traveledStep = -1;

function clearTravelTimer(): void {
  if (travelTimer !== null) {
    window.clearTimeout(travelTimer);
    travelTimer = null;
  }
}

export const useGameStore = create<GameStoreState>()((set, get) => {
  /** Enchainement apres la derniere action de la file courante. */
  function afterQueueDrained(): void {
    const state = get();
    const definition = state.definition;
    if (!definition) return;

    if (state.chosenPath === null) {
      // Fin des actions de depart : on passe au choix du premier chemin.
      set({ phase: 'choosing' });
      return;
    }

    if (traveledStep !== state.currentStep) {
      startTravel();
      return;
    }

    // La file qui vient de se vider etait celle de l'evenement.
    advanceStep();
  }

  /** Enregistre le resultat d'une action terminee puis passe a la suivante. */
  function completeAction(mode: ActionMode): void {
    const state = get();
    const stats: Stats = {
      ...state.stats,
      [mode]: {
        ...state.stats[mode],
        successes: state.assisted ? state.stats[mode].successes : state.stats[mode].successes + 1,
        assisted: state.assisted ? state.stats[mode].assisted + 1 : state.stats[mode].assisted,
      },
    };

    const nextIndex = state.queueIndex + 1;
    if (nextIndex < state.queue.length) {
      set({ stats, queueIndex: nextIndex, assisted: false, morseInput: '' });
      return;
    }

    set({ stats, queue: [], queueIndex: 0, assisted: false, morseInput: '' });
    afterQueueDrained();
  }

  function startTravel(): void {
    const state = get();
    traveledStep = state.currentStep;
    set({ phase: 'traveling' });
    clearTravelTimer();
    travelTimer = window.setTimeout(() => {
      travelTimer = null;
      resolveEvent();
    }, TRAVEL_MS);
  }

  function resolveEvent(): void {
    const state = get();
    const definition = state.definition;
    if (!definition || state.chosenPath === null) return;

    const path: PathDef = definition.steps[state.currentStep].paths[state.chosenPath];
    if (!path.event) {
      finish();
      return;
    }

    const def = getEvent(path.event.kind);
    const companions = companionsAfter(path.event, state.companions);
    const unlockedItems =
      def.item && !state.unlockedItems.includes(def.item)
        ? [...state.unlockedItems, def.item]
        : state.unlockedItems;

    const actions = buildEventActions(
      path.event,
      companions,
      definition.itemChars,
      definition.config,
      picker as ModePicker,
    );

    set({ companions, unlockedItems, queue: actions, queueIndex: 0, assisted: false, morseInput: '' });
    if (actions.length === 0) {
      // Chiffres desactives et evenement sans item : rien a representer.
      advanceStep();
      return;
    }
    set({ phase: 'action' });
  }

  function advanceStep(): void {
    const state = get();
    const definition = state.definition;
    if (!definition) return;
    const next = state.currentStep + 1;
    if (next >= definition.steps.length) {
      finish();
      return;
    }
    set({ currentStep: next, chosenPath: null, phase: 'choosing', queue: [], queueIndex: 0 });
  }

  function finish(): void {
    const definition = get().definition;
    if (!definition) return;
    set({ phase: 'finished', queue: [], queueIndex: 0 });
    useProfileStore.getState().recordGame(
      {
        playedAt: Date.now(),
        presetLabel: definition.config.presetLabel,
        steps: definition.steps.length,
        letters: definition.config.letters.length,
        stats: get().stats,
      },
      definition.config.lessonId,
    );
  }

  function registerError(mode: ActionMode, char: string | null): void {
    const state = get();
    set({
      stats: {
        ...state.stats,
        [mode]: { ...state.stats[mode], errors: state.stats[mode].errors + 1 },
      },
      errorToken: state.errorToken + 1,
      errorChar: char,
    });
  }

  return {
    definition: null,
    phase: 'idle',
    currentStep: 0,
    chosenPath: null,
    queue: [],
    queueIndex: 0,
    assisted: false,
    companions: 0,
    unlockedItems: [],
    stats: emptyStats(),
    errorToken: 0,
    errorChar: null,
    morseInput: '',

    startGame: (config, stepCount, seed = randomSeed()) => {
      clearTravelTimer();
      traveledStep = -1;
      const definition = generateGame(config, stepCount, seed);
      picker = new ModePicker(config.mode, createRng(seed ^ 0x9e3779b9));
      const startActions = buildStartActions(config, picker);
      set({
        definition,
        phase: startActions.length > 0 ? 'action' : 'choosing',
        currentStep: 0,
        chosenPath: null,
        queue: startActions,
        queueIndex: 0,
        assisted: false,
        companions: 0,
        unlockedItems: [],
        stats: emptyStats(),
        errorToken: 0,
        errorChar: null,
        morseInput: '',
      });
    },

    choosePath: (index) => {
      const state = get();
      if (state.phase !== 'choosing' || !state.definition || !picker) return;
      const path = state.definition.steps[state.currentStep].paths[index];
      if (!path) return;
      set({
        chosenPath: index,
        phase: 'action',
        queue: [buildPathAction(path.letter, path.mode)],
        queueIndex: 0,
        assisted: false,
        morseInput: '',
      });
    },

    answerChar: (char) => {
      const state = get();
      const action = state.queue[state.queueIndex];
      if (state.phase !== 'action' || !action || action.mode !== 'listen') return 'ignored';
      if (char.toUpperCase() === action.char.toUpperCase()) {
        completeAction('listen');
        return 'correct';
      }
      registerError('listen', char);
      return 'wrong';
    },

    pushMorseSymbol: (symbol) => {
      const state = get();
      const action = state.queue[state.queueIndex];
      if (state.phase !== 'action' || !action || action.mode !== 'write') return 'ignored';

      const next = state.morseInput + symbol;
      if (!isMorsePrefixOf(next, action.char)) {
        // Des que la saisie diverge, on signale l'erreur et le joueur recommence.
        // Pas de caractere cible : seule la touche morse doit clignoter.
        registerError('write', null);
        set({ morseInput: '' });
        return 'wrong';
      }
      if (next === toMorse(action.char)) {
        completeAction('write');
        return 'correct';
      }
      set({ morseInput: next });
      return 'ignored';
    },

    resetMorseInput: () => set({ morseInput: '' }),

    useAssist: () => {
      const state = get();
      if (state.phase !== 'action' || state.queue.length === 0) return;
      set({ assisted: true });
    },

    quit: () => {
      clearTravelTimer();
      traveledStep = -1;
      picker = null;
      set({
        definition: null,
        phase: 'idle',
        currentStep: 0,
        chosenPath: null,
        queue: [],
        queueIndex: 0,
        assisted: false,
        companions: 0,
        unlockedItems: [],
        stats: emptyStats(),
        errorChar: null,
        morseInput: '',
      });
    },
  };
});

/** Action en cours, ou null si aucune saisie n'est attendue. */
export function selectCurrentAction(state: GameStoreState): GameAction | null {
  if (state.phase !== 'action') return null;
  return state.queue[state.queueIndex] ?? null;
}

/** Etape courante de la traversee. */
export function selectCurrentStep(state: GameStoreState): StepDef | null {
  if (!state.definition) return null;
  return state.definition.steps[state.currentStep] ?? null;
}
