import { formatRatio, ratio } from '@/core/types';
import { LESSONS } from '@/core/koch';
import { useProfileStore } from '@/store/profileStore';
import { useUiStore } from '@/store/uiStore';

export function MainMenuScreen(): React.ReactElement {
  const goTo = useUiStore((state) => state.goTo);
  const stats = useProfileStore((state) => state.stats);
  const gamesPlayed = useProfileStore((state) => state.gamesPlayed);
  const highestLesson = useProfileStore((state) => state.highestLessonCompleted);

  const nextLesson = Math.min(LESSONS.length, highestLesson + 1);

  return (
    <div className="menu">
      <header className="menu__top">
        <button
          type="button"
          className="icon-button"
          onClick={() => goTo('profile')}
          aria-label="Mon profil"
          title="Mon profil"
        >
          👤
        </button>
        <h1 className="menu__title">Crossing Morse</h1>
        <button
          type="button"
          className="icon-button"
          onClick={() => goTo('settings')}
          aria-label="Paramètres"
          title="Paramètres"
        >
          ⚙
        </button>
      </header>

      <section className="stats-panel" aria-label="Statistiques">
        <div className="stat">
          <span className="stat__value">{formatRatio(ratio(stats.write))}</span>
          <span className="stat__label">Réussite écriture</span>
        </div>
        <div className="stat">
          <span className="stat__value">{formatRatio(ratio(stats.listen))}</span>
          <span className="stat__label">Réussite écoute</span>
        </div>
        <div className="stat">
          <span className="stat__value">{gamesPlayed}</span>
          <span className="stat__label">Traversées</span>
        </div>
      </section>

      <nav className="menu__actions" aria-label="Nouvelle partie">
        <button type="button" className="big-button" onClick={() => goTo('new-lesson')}>
          <span className="big-button__title">Leçon</span>
          <span className="big-button__hint">
            Progression Koch — prochaine leçon conseillée : {nextLesson}
          </span>
        </button>
        <button type="button" className="big-button" onClick={() => goTo('new-all')}>
          <span className="big-button__title">All</span>
          <span className="big-button__hint">Les 26 lettres et la ponctuation, 130 étapes</span>
        </button>
        <button type="button" className="big-button" onClick={() => goTo('new-custom')}>
          <span className="big-button__title">Personnalisée</span>
          <span className="big-button__hint">Choisis toi-même les lettres à travailler</span>
        </button>
      </nav>
    </div>
  );
}
