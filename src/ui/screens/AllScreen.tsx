import { useState } from 'react';
import { FINAL_LESSON } from '@/core/koch';
import { useUiStore } from '@/store/uiStore';
import { Screen } from '../components/Controls';
import { CommonParamsFields, DEFAULT_COMMON_PARAMS, type CommonParams } from '../components/CommonParams';
import { startGame } from '../startGame';

/** Mode All : la leçon 25 avec la ponctuation activée d'office. */
export function AllScreen(): React.ReactElement {
  const goTo = useUiStore((state) => state.goTo);
  const [params, setParams] = useState<CommonParams>({ ...DEFAULT_COMMON_PARAMS, punctuation: true });

  return (
    <Screen title="Nouvelle partie — All" onBack={() => goTo('menu')}>
      <p className="screen__intro">
        La traversée complète : les 26 lettres de la dernière leçon, ponctuation comprise.
      </p>

      <div className="lesson-detail">
        <p className="lesson-detail__letters">{FINAL_LESSON.letters.join(' ')}</p>
        <p className="lesson-detail__meta">
          26 lettres · 5 caractères de ponctuation · {FINAL_LESSON.steps} étapes
        </p>
      </div>

      <CommonParamsFields
        value={{ ...params, punctuation: true }}
        onChange={setParams}
        lockPunctuation
      />

      <button
        type="button"
        className="primary-button"
        onClick={() =>
          startGame({
            params: { ...params, punctuation: true },
            letters: FINAL_LESSON.letters,
            presetKind: 'all',
            presetLabel: 'All',
            steps: FINAL_LESSON.steps,
          })
        }
      >
        Commencer la traversée
      </button>
    </Screen>
  );
}
