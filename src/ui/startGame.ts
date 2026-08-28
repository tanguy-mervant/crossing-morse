import { morseAudio } from '@/core/audio';
import { stepsForLetterCount } from '@/core/koch';
import type { GameConfig, PresetKind } from '@/core/types';
import { useGameStore } from '@/store/gameStore';
import { useUiStore } from '@/store/uiStore';
import type { CommonParams } from './components/CommonParams';

interface StartOptions {
  params: CommonParams;
  letters: string[];
  presetKind: PresetKind;
  presetLabel: string;
  lessonId?: number;
  /** Nombre d'étapes imposé ; sinon déduit du nombre de lettres. */
  steps?: number;
}

/**
 * Point d'entrée unique pour lancer une partie : construit la configuration,
 * débloque l'audio (nous sommes dans un geste utilisateur) et bascule sur
 * l'écran de jeu.
 */
export function startGame({ params, letters, presetKind, presetLabel, lessonId, steps }: StartOptions): void {
  const config: GameConfig = {
    mode: params.mode,
    letters,
    punctuation: params.punctuation,
    digits: params.digits,
    presetKind,
    presetLabel,
    lessonId,
  };

  void morseAudio.unlock();
  useGameStore.getState().startGame(config, steps ?? stepsForLetterCount(letters.length));
  useUiStore.getState().goTo('game');
}
