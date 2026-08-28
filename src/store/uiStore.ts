import { create } from 'zustand';

export type ScreenId =
  | 'loading'
  | 'menu'
  | 'settings'
  | 'profile'
  | 'new-lesson'
  | 'new-all'
  | 'new-custom'
  | 'game';

interface UiState {
  screen: ScreenId;
  /** Panneau des parametres ouvert par-dessus la partie. */
  settingsOverlay: boolean;
  /** Confirmation avant d'abandonner la traversee. */
  quitConfirm: boolean;
  loadingProgress: number;
  goTo: (screen: ScreenId) => void;
  setLoadingProgress: (value: number) => void;
  openSettingsOverlay: () => void;
  closeSettingsOverlay: () => void;
  setQuitConfirm: (value: boolean) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  screen: 'loading',
  settingsOverlay: false,
  quitConfirm: false,
  loadingProgress: 0,
  goTo: (screen) => set({ screen, settingsOverlay: false, quitConfirm: false }),
  setLoadingProgress: (value) => set({ loadingProgress: Math.max(0, Math.min(1, value)) }),
  openSettingsOverlay: () => set({ settingsOverlay: true }),
  closeSettingsOverlay: () => set({ settingsOverlay: false }),
  setQuitConfirm: (value) => set({ quitConfirm: value }),
}));
