import { useCallback, useEffect, useRef, useState } from 'react';
import { morseAudio } from '@/core/audio';
import { HAPTIC, vibrate } from '@/core/haptics';
import { prettyMorse, unitMs } from '@/core/morse';
import { useSettingsStore } from '@/store/settingsStore';
import { useKeyListener, useKeyUpListener } from '../hooks';

interface Props {
  enabled: boolean;
  /** Saisie morse en cours, affichée au-dessus du bouton. */
  input: string;
  errorToken: number;
  onSymbol: (symbol: '.' | '-') => void;
}

/**
 * Touche morse : un appui court produit un point, un appui long un trait.
 * Le seuil est fixé à 2 unités, soit exactement entre la durée d'un point
 * (1 unité) et celle d'un trait (3 unités) à la vitesse configurée.
 */
export function MorseKeyButton({ enabled, input, errorToken, onSymbol }: Props): React.ReactElement {
  const volume = useSettingsStore((state) => state.volume);
  const charWpm = useSettingsStore((state) => state.charWpm);
  const unit = unitMs(charWpm);

  const [pressed, setPressed] = useState(false);
  const [errorFlash, setErrorFlash] = useState(false);
  const pressStart = useRef<number | null>(null);
  const lastToken = useRef(errorToken);

  useEffect(() => {
    if (errorToken === lastToken.current) return;
    lastToken.current = errorToken;
    // En mode « Les deux », une erreur de clavier ne doit pas faire clignoter
    // la touche morse : seule la touche active reagit.
    if (!enabled) return;
    setErrorFlash(true);
    vibrate(HAPTIC.error);
    const timer = window.setTimeout(() => setErrorFlash(false), 420);
    return () => window.clearTimeout(timer);
  }, [errorToken, enabled]);

  const begin = useCallback(() => {
    if (!enabled || pressStart.current !== null) return;
    pressStart.current = performance.now();
    setPressed(true);
    vibrate(HAPTIC.tap);
    void morseAudio.startTone(volume);
  }, [enabled, volume]);

  const end = useCallback(() => {
    const start = pressStart.current;
    if (start === null) return;
    pressStart.current = null;
    setPressed(false);
    morseAudio.stopTone();
    const duration = performance.now() - start;
    onSymbol(duration < unit * 2 ? '.' : '-');
  }, [onSymbol, unit]);

  useEffect(() => () => morseAudio.stopTone(), []);

  useKeyListener((event) => {
    if (event.code !== 'Space' || event.repeat) return;
    event.preventDefault();
    begin();
  }, enabled);

  useKeyUpListener((event) => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    end();
  }, enabled);

  return (
    <div className="morse-key">
      <div className="morse-key__input" aria-live="polite">
        {input ? prettyMorse(input) : <span className="morse-key__placeholder">appui court = point, appui long = trait</span>}
      </div>
      <button
        type="button"
        className={[
          'morse-key__button',
          pressed ? 'is-pressed' : '',
          errorFlash ? 'is-error' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        disabled={!enabled}
        onPointerDown={(event) => {
          event.preventDefault();
          begin();
        }}
        onPointerUp={end}
        onPointerLeave={end}
        onPointerCancel={end}
        onContextMenu={(event) => event.preventDefault()}
      >
        Écrire en morse
      </button>
      <p className="morse-key__hint">Barre d’espace possible</p>
    </div>
  );
}
