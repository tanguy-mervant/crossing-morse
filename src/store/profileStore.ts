import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { emptyStats, mergeStats, type Stats } from '@/core/types';

export interface GameSummary {
  playedAt: number;
  presetLabel: string;
  steps: number;
  letters: number;
  stats: Stats;
}

export interface ProfileState {
  /** Utilisateur anonyme : tout est stocke en local, aucun compte. */
  displayName: string;
  createdAt: number;
  gamesPlayed: number;
  totalSteps: number;
  stats: Stats;
  history: GameSummary[];
  /** Derniere lecon terminee, pour proposer la suite au menu. */
  highestLessonCompleted: number;
  setDisplayName: (name: string) => void;
  recordGame: (summary: GameSummary, lessonId?: number) => void;
  clear: () => void;
}

const HISTORY_LIMIT = 20;

function initialState() {
  return {
    displayName: 'Luciole anonyme',
    createdAt: Date.now(),
    gamesPlayed: 0,
    totalSteps: 0,
    stats: emptyStats(),
    history: [] as GameSummary[],
    highestLessonCompleted: 0,
  };
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set, get) => ({
      ...initialState(),
      setDisplayName: (name) => set({ displayName: name.trim() || 'Luciole anonyme' }),
      recordGame: (summary, lessonId) => {
        const state = get();
        set({
          gamesPlayed: state.gamesPlayed + 1,
          totalSteps: state.totalSteps + summary.steps,
          stats: mergeStats(state.stats, summary.stats),
          history: [summary, ...state.history].slice(0, HISTORY_LIMIT),
          highestLessonCompleted: lessonId
            ? Math.max(state.highestLessonCompleted, lessonId)
            : state.highestLessonCompleted,
        });
      },
      clear: () => set({ ...initialState() }),
    }),
    { name: 'crossing-morse.profile', version: 1 },
  ),
);
