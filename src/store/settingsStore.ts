import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { KeyboardLayout } from '@/core/types';
import { setHapticsEnabled } from '@/core/haptics';

/** Bornes Koch : sous 15 mots/minute, l'oreille se met a compter les points. */
export const CHAR_WPM_MIN = 15;
export const CHAR_WPM_MAX = 35;
export const EFFECTIVE_WPM_MIN = 4;

export interface SettingsState {
  volume: number;
  vibration: boolean;
  keyboardLayout: KeyboardLayout;
  /** Vitesse de formation d'un caractere (methode Koch). */
  charWpm: number;
  /** Vitesse effective, espacement Farnsworth entre caracteres. */
  effectiveWpm: number;
  /**
   * Affiche le code morse en clair pendant les actions d'ecoute.
   * Desactive par defaut : sinon l'exercice d'ecoute devient de la lecture.
   */
  showMorseInListen: boolean;
  setVolume: (value: number) => void;
  setVibration: (value: boolean) => void;
  setKeyboardLayout: (value: KeyboardLayout) => void;
  setCharWpm: (value: number) => void;
  setEffectiveWpm: (value: number) => void;
  setShowMorseInListen: (value: boolean) => void;
  reset: () => void;
}

const DEFAULTS = {
  volume: 0.7,
  vibration: true,
  keyboardLayout: 'azerty' as KeyboardLayout,
  charWpm: 20,
  effectiveWpm: 8,
  showMorseInListen: false,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      setVolume: (value) => set({ volume: clamp(value, 0, 1) }),
      setVibration: (value) => {
        setHapticsEnabled(value);
        set({ vibration: value });
      },
      setKeyboardLayout: (value) => set({ keyboardLayout: value }),
      setCharWpm: (value) => {
        const charWpm = clamp(Math.round(value), CHAR_WPM_MIN, CHAR_WPM_MAX);
        set({ charWpm, effectiveWpm: Math.min(get().effectiveWpm, charWpm) });
      },
      setEffectiveWpm: (value) =>
        set({ effectiveWpm: clamp(Math.round(value), EFFECTIVE_WPM_MIN, get().charWpm) }),
      setShowMorseInListen: (value) => set({ showMorseInListen: value }),
      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: 'crossing-morse.settings',
      version: 1,
      onRehydrateStorage: () => (state) => {
        if (state) setHapticsEnabled(state.vibration);
      },
    },
  ),
);

/** Selecteur pratique pour les appels audio. */
export function playbackOptions(state: SettingsState) {
  return {
    volume: state.volume,
    charWpm: state.charWpm,
    effectiveWpm: state.effectiveWpm,
  };
}
