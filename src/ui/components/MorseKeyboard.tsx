import { useEffect, useRef, useState } from 'react';
import { HAPTIC, vibrate } from '@/core/haptics';
import { useKeyListener, usePlayMorse } from '../hooks';
import { activeChars, keyboardRows } from '../keyboards';
import type { KeyboardLayout } from '@/core/types';

interface Props {
  layout: KeyboardLayout;
  letters: readonly string[];
  digits: boolean;
  punctuation: boolean;
  /** Faux pendant les déplacements : le clavier reste visible mais inerte. */
  enabled: boolean;
  errorToken: number;
  errorChar: string | null;
  onSelect: (char: string) => void;
}

/**
 * Clavier de jeu. Toutes les touches restent affichées quelle que soit la
 * configuration : celles qui ne font pas partie de la partie sont verrouillées
 * et grisées, ce qui met en avant les caractères actifs.
 */
export function MorseKeyboard({
  layout,
  letters,
  digits,
  punctuation,
  enabled,
  errorToken,
  errorChar,
  onSelect,
}: Props): React.ReactElement {
  const playMorse = usePlayMorse();
  const [shaken, setShaken] = useState<string | null>(null);
  const lastToken = useRef(errorToken);
  const active = activeChars(letters, digits, punctuation);

  useEffect(() => {
    if (errorToken === lastToken.current) return;
    lastToken.current = errorToken;
    if (!errorChar) return;
    setShaken(errorChar.toUpperCase());
    const timer = window.setTimeout(() => setShaken(null), 420);
    return () => window.clearTimeout(timer);
  }, [errorToken, errorChar]);

  const press = (char: string) => {
    if (!enabled || !active.has(char)) return;
    vibrate(HAPTIC.keyPress);
    // Le son part à chaque sélection, bonne réponse ou non.
    void playMorse(char);
    onSelect(char);
  };

  useKeyListener((event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const char = event.key.toUpperCase();
    if (char.length !== 1 || !active.has(char)) return;
    event.preventDefault();
    press(char);
  }, enabled);

  return (
    <div className={`keyboard${enabled ? '' : ' is-disabled'}`} role="group" aria-label="Clavier">
      {keyboardRows(layout).map((row) => (
        <div className="keyboard__row" key={row.id}>
          {row.keys.map((char) => {
            const isActive = active.has(char);
            return (
              <button
                key={char}
                type="button"
                className={[
                  'key',
                  isActive ? '' : 'key--locked',
                  shaken === char ? 'key--error' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                disabled={!isActive || !enabled}
                aria-disabled={!isActive}
                onPointerDown={(event) => {
                  event.preventDefault();
                  press(char);
                }}
              >
                {char}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
