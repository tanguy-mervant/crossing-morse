import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { TraversalScene } from './scenes/TraversalScene';

/**
 * Conteneur React de la zone de jeu. Phaser ne gere que le rendu de la
 * traversee ; toute l'interface (inventaire, clavier, HUD) reste en React.
 */
export function PhaserGame(): React.ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    let game: Phaser.Game | null = null;
    let cancelled = false;

    /**
     * La creation est repoussee d'une frame : en mode strict, React monte,
     * demonte puis remonte l'effet dans la meme tache. Sans ce report, un
     * premier jeu Phaser serait cree puis detruit trop tot pour que Phaser
     * traite sa destruction — laissant un canvas orphelin et une scene
     * fantome toujours abonnee au store.
     */
    const frame = requestAnimationFrame(() => {
      if (cancelled) return;
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent,
        backgroundColor: '#0b1610',
        pixelArt: true,
        roundPixels: true,
        scale: {
          mode: Phaser.Scale.RESIZE,
          autoCenter: Phaser.Scale.NO_CENTER,
          width: parent.clientWidth || 360,
          height: parent.clientHeight || 480,
        },
        scene: [TraversalScene],
      });
      // Acces a la scene depuis la console, en developpement seulement.
      if (import.meta.env.DEV) Object.assign(window, { phaserGame: game });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (!game) return;

      const teardown = (instance: Phaser.Game) => {
        // La destruction d'un jeu Phaser est differee d'une frame : on coupe
        // l'abonnement de la scene tout de suite pour qu'elle ne reagisse plus.
        (instance.scene.getScene('traversal') as TraversalScene | null)?.dispose();
        instance.destroy(true);
      };

      const instance = game;
      game = null;
      if (instance.isBooted) teardown(instance);
      else instance.events.once(Phaser.Core.Events.READY, () => teardown(instance));
    };
  }, []);

  return <div className="phaser-host" ref={containerRef} aria-hidden="true" />;
}
