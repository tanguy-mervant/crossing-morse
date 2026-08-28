/**
 * Test de fumee de la logique de jeu, executable hors navigateur :
 *   npm run smoke
 *
 * Il couvre la table morse, le tableau des lecons, la generation d'une partie
 * (repartition des lettres, contrainte anti-doublon, placement des evenements)
 * et le deroulement complet d'une traversee via le store.
 */

// --- Prothèses navigateur minimales ------------------------------------------
const store = new Map<string, string>();
const memoryStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
};
const nativeSetTimeout = globalThis.setTimeout.bind(globalThis);
const nativeClearTimeout = globalThis.clearTimeout.bind(globalThis);

Object.assign(globalThis, {
  localStorage: memoryStorage,
  window: {
    localStorage: memoryStorage,
    // Les temporisations sont ramenees a zero pour ne pas attendre les animations.
    setTimeout: (fn: () => void) => nativeSetTimeout(fn, 0),
    clearTimeout: nativeClearTimeout,
    addEventListener: () => {},
    removeEventListener: () => {},
  },
});

const { MORSE_TABLE, fromMorse, toMorse } = await import('../src/core/morse');
const { LESSONS, stepsForLetterCount } = await import('../src/core/koch');
const { generateGame, maxRepeatsPerStep } = await import('../src/game/generator');
const { EVENT_KINDS, getEvent } = await import('../src/game/events');
const { useGameStore } = await import('../src/store/gameStore');
const { useProfileStore } = await import('../src/store/profileStore');
const { ratio } = await import('../src/core/types');
import type { GameConfig, PlayMode } from '../src/core/types';

let failures = 0;
function check(label: string, condition: boolean, detail = ''): void {
  if (condition) {
    console.log(`  ok   ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string): void {
  console.log(`\n${title}`);
}

// --- Table morse -------------------------------------------------------------

section('Table morse');
check('41 caracteres definis', Object.keys(MORSE_TABLE).length === 41, `${Object.keys(MORSE_TABLE).length}`);
check(
  'aller-retour caractere <-> code',
  Object.keys(MORSE_TABLE).every((char) => fromMorse(toMorse(char)) === char),
);
check('codes uniques', new Set(Object.values(MORSE_TABLE)).size === Object.keys(MORSE_TABLE).length);
check('K = -.-', toMorse('K') === '-.-');
check('virgule = --..--', toMorse(',') === '--..--');

// --- Tableau des lecons ------------------------------------------------------

section('Lecons Koch');
check('25 lecons', LESSONS.length === 25);
check('lecon 1 = K M, 10 etapes', LESSONS[0].letters.join('') === 'KM' && LESSONS[0].steps === 10);
check('lecon 25 = 26 lettres, 130 etapes', LESSONS[24].letters.length === 26 && LESSONS[24].steps === 130);
check(
  'progression de 5 etapes par lecon',
  LESSONS.every((lesson, index) => lesson.steps === 10 + index * 5),
);
check('lettres sans doublon', new Set(LESSONS[24].letters).size === 26);
check('1 lettre -> 5 etapes', stepsForLetterCount(1) === 5);

// --- Generation d'une partie -------------------------------------------------

section('Generation de partie');

function makeConfig(letters: string[], mode: PlayMode = 'listen'): GameConfig {
  return {
    mode,
    letters,
    punctuation: true,
    digits: true,
    presetKind: 'custom',
    presetLabel: 'Test',
  };
}

let balanceOk = true;
let duplicateOk = true;
let eventPlacementOk = true;
let modeBalanceOk = true;

for (let trial = 0; trial < 60; trial += 1) {
  const letterCount = 1 + (trial % 26);
  const letters = LESSONS[24].letters.slice(0, letterCount);
  const steps = stepsForLetterCount(letterCount);
  const definition = generateGame(makeConfig(letters, 'both'), steps, 1000 + trial);

  // Repartition equilibree : au plus une unite d'ecart entre les lettres.
  const counts = new Map<string, number>();
  definition.steps.forEach((step) =>
    step.paths.forEach((path) => counts.set(path.letter, (counts.get(path.letter) ?? 0) + 1)),
  );
  const values = letters.map((letter) => counts.get(letter) ?? 0);
  if (Math.max(...values) - Math.min(...values) > 1) balanceOk = false;

  // Contrainte anti-doublon a l'interieur d'une etape.
  const maxRepeats = maxRepeatsPerStep(letterCount);
  definition.steps.forEach((step) => {
    const perLetter = new Map<string, number>();
    step.paths.forEach((path) => perLetter.set(path.letter, (perLetter.get(path.letter) ?? 0) + 1));
    perLetter.forEach((count) => {
      if (count > maxRepeats) duplicateOk = false;
    });
  });

  // Un evenement par chemin partout sauf sur la derniere etape.
  definition.steps.forEach((step, index) => {
    const isLast = index === definition.steps.length - 1;
    step.paths.forEach((path) => {
      if (isLast ? path.event !== null : path.event === null) eventPlacementOk = false;
      if (path.event) {
        const def = getEvent(path.event.kind);
        if (def.numberSource === 'random' && (path.event.digit === undefined || path.event.digit > 9)) {
          eventPlacementOk = false;
        }
      }
    });
  });

  // Mode "Les deux" : ecoute et ecriture a parts egales sur les chemins.
  const listen = definition.steps.flatMap((step) => step.paths).filter((path) => path.mode === 'listen').length;
  const total = definition.steps.length * 3;
  if (Math.abs(listen - (total - listen)) > 1) modeBalanceOk = false;
}

check('lettres reparties equitablement', balanceOk);
check('pas de doublon interdit sur une etape', duplicateOk);
check('evenements sur tous les chemins sauf la derniere etape', eventPlacementOk);
check('modes equilibres en mode "Les deux"', modeBalanceOk);

const singleLetter = generateGame(makeConfig(['E']), 5, 7);
check(
  'une seule lettre : 3 chemins identiques autorises',
  singleLetter.steps.every((step) => step.paths.every((path) => path.letter === 'E')),
);

const twoLetters = generateGame(makeConfig(['E', 'T']), 10, 9);
check(
  'deux lettres : jamais 3 fois la meme sur une etape',
  twoLetters.steps.every((step) => {
    const first = step.paths[0].letter;
    return !step.paths.every((path) => path.letter === first);
  }),
);

const noPunctuation = generateGame(
  { ...makeConfig(['K', 'M', 'R']), punctuation: false },
  15,
  11,
);
check(
  'sans ponctuation : les items portent des lettres de la partie',
  Object.values(noPunctuation.itemChars).every((char) => ['K', 'M', 'R'].includes(char)),
);
check(
  'avec ponctuation : eau = virgule',
  generateGame(makeConfig(['K', 'M']), 10, 13).itemChars.water === ',',
);

check('tous les types d evenements existent', EVENT_KINDS.length === 6);

// --- Deroulement complet -----------------------------------------------------

section('Deroulement d une traversee');

const tick = () => new Promise<void>((resolve) => nativeSetTimeout(resolve, 0));

interface PlayResult {
  steps: number;
  actions: number;
  errors: number;
}

/**
 * Joue une partie entiere en repondant toujours correctement, sauf toutes les
 * `errorEvery` actions ou l'on se trompe volontairement une fois.
 */
async function playThrough(config: GameConfig, steps: number, errorEvery = 0): Promise<PlayResult> {
  const game = useGameStore.getState();
  game.startGame(config, steps, 4242);

  let actions = 0;
  let errors = 0;
  let guard = 0;

  while (guard < 200000) {
    guard += 1;
    const state = useGameStore.getState();

    if (state.phase === 'finished') break;
    if (state.phase === 'traveling') {
      await tick();
      continue;
    }
    if (state.phase === 'choosing') {
      state.choosePath(guard % 3);
      continue;
    }

    const action = state.queue[state.queueIndex];
    if (!action) {
      await tick();
      continue;
    }

    if (errorEvery > 0 && actions > 0 && actions % errorEvery === 0 && errors < actions / errorEvery) {
      errors += 1;
      if (action.mode === 'listen') {
        state.answerChar(action.char === 'E' ? 'T' : 'E');
      } else {
        // Un symbole qui ne peut pas commencer le code attendu.
        state.pushMorseSymbol(toMorse(action.char).startsWith('.') ? '-' : '.');
      }
      continue;
    }

    actions += 1;
    if (action.mode === 'listen') {
      state.answerChar(action.char);
    } else {
      toMorse(action.char)
        .split('')
        .forEach((symbol) => useGameStore.getState().pushMorseSymbol(symbol as '.' | '-'));
    }
  }

  return { steps, actions, errors };
}

useProfileStore.getState().clear();

const listenRun = await playThrough(makeConfig(LESSONS[1].letters, 'listen'), LESSONS[1].steps);
let final = useGameStore.getState();
check('partie terminee', final.phase === 'finished');
check('toutes les etapes parcourues', final.currentStep === LESSONS[1].steps - 1);
check('aucune erreur enregistree', final.stats.listen.errors === 0 && final.stats.write.errors === 0);
check('ratio d ecoute a 100 %', ratio(final.stats.listen) === 1);
check('actions effectuees', listenRun.actions === final.stats.listen.successes, `${listenRun.actions}`);
check('compagnons rencontres', final.companions > 0, `${final.companions}`);
check('items debloques', final.unlockedItems.length > 0);
check('partie enregistree au profil', useProfileStore.getState().gamesPlayed === 1);

const bothRun = await playThrough(makeConfig(LESSONS[4].letters, 'both'), LESSONS[4].steps, 7);
final = useGameStore.getState();
check('partie mixte terminee', final.phase === 'finished');
check(
  'les deux modes ont ete sollicites',
  final.stats.listen.successes > 0 && final.stats.write.successes > 0,
);
check(
  'erreurs comptabilisees',
  final.stats.listen.errors + final.stats.write.errors === bothRun.errors,
  `attendu ${bothRun.errors}, obtenu ${final.stats.listen.errors + final.stats.write.errors}`,
);
check('ratio degrade par les erreurs', (ratio(final.stats.listen) ?? 1) < 1);

// Chiffres desactives : aucune action ne doit porter sur un chiffre.
const noDigitsConfig: GameConfig = { ...makeConfig(LESSONS[0].letters, 'listen'), digits: false };
useGameStore.getState().startGame(noDigitsConfig, LESSONS[0].steps, 99);
check(
  'chiffres desactives : pas d action de depart',
  useGameStore.getState().phase === 'choosing' && useGameStore.getState().queue.length === 0,
);

let sawDigit = false;
await (async () => {
  let guard = 0;
  while (guard < 200000) {
    guard += 1;
    const state = useGameStore.getState();
    if (state.phase === 'finished') break;
    if (state.phase === 'traveling') {
      await tick();
      continue;
    }
    if (state.phase === 'choosing') {
      state.choosePath(guard % 3);
      continue;
    }
    const action = state.queue[state.queueIndex];
    if (!action) {
      await tick();
      continue;
    }
    if (/[0-9]/.test(action.char)) sawDigit = true;
    state.answerChar(action.char);
  }
})();
check('chiffres desactives : aucune action chiffree', !sawDigit);
check('partie sans chiffres terminee', useGameStore.getState().phase === 'finished');

// --- Rendu des ecrans --------------------------------------------------------

section('Rendu des ecrans');

const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');

const screens: Array<[string, () => unknown]> = [
  ['menu principal', (await import('../src/ui/screens/MainMenuScreen')).MainMenuScreen],
  ['parametres', (await import('../src/ui/screens/SettingsScreen')).SettingsScreen],
  ['profil', (await import('../src/ui/screens/ProfileScreen')).ProfileScreen],
  ['lecons', (await import('../src/ui/screens/LessonScreen')).LessonScreen],
  ['all', (await import('../src/ui/screens/AllScreen')).AllScreen],
  ['personnalisee', (await import('../src/ui/screens/CustomScreen')).CustomScreen],
];

for (const [label, Component] of screens) {
  try {
    const html = renderToStaticMarkup(createElement(Component as never));
    check(`ecran ${label} rendu`, html.length > 200, `${html.length} caracteres`);
  } catch (error) {
    check(`ecran ${label} rendu`, false, (error as Error).message);
  }
}

// --- Bilan -------------------------------------------------------------------

console.log(`\n${failures === 0 ? 'Tout est vert.' : `${failures} verification(s) en echec.`}`);
process.exit(failures === 0 ? 0 : 1);
