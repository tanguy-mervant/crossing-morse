import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { useGameStore } from './store/gameStore';
import { useUiStore } from './store/uiStore';
import { useSettingsStore } from './store/settingsStore';
import './styles/global.less';

const container = document.getElementById('root');
if (!container) throw new Error('Element racine introuvable');

// Acces aux stores depuis la console du navigateur, en developpement seulement.
if (import.meta.env.DEV) {
  Object.assign(window, {
    crossingMorse: { game: useGameStore, ui: useUiStore, settings: useSettingsStore },
  });
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
