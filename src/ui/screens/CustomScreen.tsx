import { useMemo, useState } from 'react';
import { FINAL_LESSON, stepsForLetterCount } from '@/core/koch';
import { prettyMorse, toMorse } from '@/core/morse';
import { useUiStore } from '@/store/uiStore';
import { Screen } from '../components/Controls';
import { CommonParamsFields, DEFAULT_COMMON_PARAMS, type CommonParams } from '../components/CommonParams';
import { startGame } from '../startGame';

/** Les lettres sont proposées dans l'ordre Koch : c'est l'ordre d'apprentissage. */
const LETTER_ORDER = FINAL_LESSON.letters;

export function CustomScreen(): React.ReactElement {
  const goTo = useUiStore((state) => state.goTo);
  const [params, setParams] = useState<CommonParams>(DEFAULT_COMMON_PARAMS);
  const [selected, setSelected] = useState<string[]>(['K', 'M']);

  const steps = useMemo(() => stepsForLetterCount(selected.length), [selected.length]);

  const toggle = (letter: string) =>
    setSelected((current) =>
      current.includes(letter) ? current.filter((item) => item !== letter) : [...current, letter],
    );

  return (
    <Screen title="Nouvelle partie — Personnalisée" onBack={() => goTo('menu')}>
      <p className="screen__intro">
        Choisis les lettres à travailler (au moins une). Le nombre d’étapes suit le tableau des
        leçons : 5 étapes par lettre.
      </p>

      <div className="letter-grid" role="group" aria-label="Lettres de la partie">
        {LETTER_ORDER.map((letter) => (
          <button
            key={letter}
            type="button"
            aria-pressed={selected.includes(letter)}
            className={`letter-chip${selected.includes(letter) ? ' is-active' : ''}`}
            onClick={() => toggle(letter)}
          >
            <span className="letter-chip__letter">{letter}</span>
            <span className="letter-chip__morse">{prettyMorse(toMorse(letter))}</span>
          </button>
        ))}
      </div>

      <div className="letter-grid__actions">
        <button type="button" className="ghost-button" onClick={() => setSelected([...LETTER_ORDER])}>
          Tout sélectionner
        </button>
        <button type="button" className="ghost-button" onClick={() => setSelected([])}>
          Tout désélectionner
        </button>
      </div>

      <p className="lesson-detail__meta">
        {selected.length} lettre{selected.length > 1 ? 's' : ''} · {steps} étapes
      </p>

      <CommonParamsFields value={params} onChange={setParams} />

      <button
        type="button"
        className="primary-button"
        disabled={selected.length === 0}
        onClick={() =>
          startGame({
            params,
            // On garde l'ordre Koch plutôt que l'ordre de clic.
            letters: LETTER_ORDER.filter((letter) => selected.includes(letter)),
            presetKind: 'custom',
            presetLabel: 'Personnalisée',
            steps,
          })
        }
      >
        Commencer la traversée
      </button>
    </Screen>
  );
}
