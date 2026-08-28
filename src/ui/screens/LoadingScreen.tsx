import { useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';

/**
 * Écran de chargement : on précharge réellement le moteur Phaser (le plus gros
 * morceau du bundle) et on bascule sur le menu une fois prêt.
 */
export function LoadingScreen(): React.ReactElement {
  const progress = useUiStore((state) => state.loadingProgress);
  const setProgress = useUiStore((state) => state.setLoadingProgress);
  const goTo = useUiStore((state) => state.goTo);

  useEffect(() => {
    let cancelled = false;
    let value = 0;
    const ticker = window.setInterval(() => {
      // Progression optimiste plafonnée à 90 % tant que le chargement n'est pas fini.
      value = Math.min(0.9, value + 0.07);
      if (!cancelled) setProgress(value);
    }, 90);

    void import('phaser').then(() => {
      window.clearInterval(ticker);
      if (cancelled) return;
      setProgress(1);
      window.setTimeout(() => {
        if (!cancelled) goTo('menu');
      }, 320);
    });

    return () => {
      cancelled = true;
      window.clearInterval(ticker);
    };
  }, [goTo, setProgress]);

  return (
    <div className="loading">
      <h1 className="loading__title">Crossing Morse</h1>
      <p className="loading__subtitle">Apprendre le morse international — méthode Koch</p>
      <div className="loading__bar" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
        <div className="loading__fill" style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="loading__percent">{Math.round(progress * 100)} %</p>
    </div>
  );
}
