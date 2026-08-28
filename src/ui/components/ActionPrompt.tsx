import { useEffect, useRef } from 'react';
import { prettyMorse, toMorse } from '@/core/morse';
import type { GameAction } from '@/core/types';
import { useSettingsStore } from '@/store/settingsStore';
import type { GamePhase } from '@/store/gameStore';
import { usePlayMorse } from '../hooks';

interface Props {
  phase: GamePhase;
  action: GameAction | null;
  assisted: boolean;
  stepLabel: string;
}

/**
 * Panneau central de la zone de jeu : ce que le joueur doit « représenter ».
 * En mode écoute, rien de lisible n'est affiché — c'est le son qui porte
 * l'information, sauf si le joueur demande l'assistance.
 */
export function ActionPrompt({ phase, action, assisted, stepLabel }: Props): React.ReactElement {
  const playMorse = usePlayMorse();
  const showMorseInListen = useSettingsStore((state) => state.showMorseInListen);
  const lastPlayed = useRef<string | null>(null);

  // Le son part automatiquement à chaque nouvelle action d'écoute.
  useEffect(() => {
    if (!action || action.mode !== 'listen') {
      lastPlayed.current = null;
      return;
    }
    if (lastPlayed.current === action.id) return;
    lastPlayed.current = action.id;
    void playMorse(action.char);
  }, [action, playMorse]);

  if (phase === 'choosing') {
    return (
      <div className="prompt prompt--idle">
        <p className="prompt__label">{stepLabel}</p>
        <p className="prompt__hint">Choisis un chemin</p>
      </div>
    );
  }

  if (phase === 'traveling' || !action) {
    return (
      <div className="prompt prompt--idle">
        <p className="prompt__label">{stepLabel}</p>
      </div>
    );
  }

  const morse = toMorse(action.char);
  const isListen = action.mode === 'listen';
  const revealChar = !isListen || assisted;
  const revealMorse = assisted || (isListen && showMorseInListen);

  return (
    <div className={`prompt prompt--${action.mode}${assisted ? ' is-assisted' : ''}`}>
      <p className="prompt__label">{action.label}</p>

      <div className="prompt__row">
        <div className="prompt__figure">
          {revealChar ? (
            <span className="prompt__char">{action.char}</span>
          ) : (
            <span className="prompt__wave" aria-label="Écoute le code morse">
              <i />
              <i />
              <i />
            </span>
          )}
          {revealMorse ? <span className="prompt__morse">{prettyMorse(morse)}</span> : null}
        </div>

        {isListen ? (
          <button
            type="button"
            className="prompt__replay"
            onClick={() => void playMorse(action.char)}
            aria-label="Réécouter le code morse"
            title="Réécouter"
          >
            ▶
          </button>
        ) : null}
      </div>
    </div>
  );
}
