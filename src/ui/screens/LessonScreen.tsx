import { useState } from 'react';
import { LESSONS } from '@/core/koch';
import { useProfileStore } from '@/store/profileStore';
import { useUiStore } from '@/store/uiStore';
import { Screen } from '../components/Controls';
import { CommonParamsFields, DEFAULT_COMMON_PARAMS, type CommonParams } from '../components/CommonParams';
import { startGame } from '../startGame';

export function LessonScreen(): React.ReactElement {
  const goTo = useUiStore((state) => state.goTo);
  const highestLesson = useProfileStore((state) => state.highestLessonCompleted);
  const [params, setParams] = useState<CommonParams>(DEFAULT_COMMON_PARAMS);
  const [selected, setSelected] = useState(() => Math.min(LESSONS.length, highestLesson + 1));

  const lesson = LESSONS[selected - 1];

  return (
    <Screen title="Nouvelle partie — Leçon" onBack={() => goTo('menu')}>
      <p className="screen__intro">
        Chaque leçon ajoute de nouvelles lettres à celles déjà apprises et allonge la traversée.
      </p>

      <ul className="lesson-grid" role="radiogroup" aria-label="Leçon">
        {LESSONS.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              role="radio"
              aria-checked={entry.id === selected}
              className={[
                'lesson-card',
                entry.id === selected ? 'is-active' : '',
                entry.id <= highestLesson ? 'is-done' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setSelected(entry.id)}
            >
              <span className="lesson-card__id">{entry.id}</span>
              <span className="lesson-card__added">{entry.added.join(' ')}</span>
              <span className="lesson-card__steps">{entry.steps} étapes</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="lesson-detail">
        <h3 className="section-title">Leçon {lesson.id}</h3>
        <p className="lesson-detail__letters">{lesson.letters.join(' ')}</p>
        <p className="lesson-detail__meta">
          {lesson.letters.length} lettres · {lesson.steps} étapes
        </p>
      </div>

      <CommonParamsFields value={params} onChange={setParams} />

      <button
        type="button"
        className="primary-button"
        onClick={() =>
          startGame({
            params,
            letters: lesson.letters,
            presetKind: 'lesson',
            presetLabel: `Leçon ${lesson.id}`,
            lessonId: lesson.id,
            steps: lesson.steps,
          })
        }
      >
        Commencer la traversée
      </button>
    </Screen>
  );
}
