import { useState } from 'react';
import { HAPTIC, vibrate } from '@/core/haptics';
import { formatRatio, ratio } from '@/core/types';
import { PhaserGame } from '@/phaser/PhaserGame';
import { selectCurrentAction, useGameStore, type AnswerResult } from '@/store/gameStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUiStore } from '@/store/uiStore';
import { Modal } from '../components/Controls';
import { ActionPrompt } from '../components/ActionPrompt';
import { Inventory } from '../components/Inventory';
import { MorseKeyboard } from '../components/MorseKeyboard';
import { MorseKeyButton } from '../components/MorseKeyButton';
import { SettingsPanel } from './SettingsScreen';

function feedback(result: AnswerResult): void {
  if (result === 'correct') vibrate(HAPTIC.success);
  else if (result === 'wrong') vibrate(HAPTIC.error);
}

export function GameScreen(): React.ReactElement | null {
  const game = useGameStore();
  const action = selectCurrentAction(game);
  const layout = useSettingsStore((state) => state.keyboardLayout);
  const goTo = useUiStore((state) => state.goTo);
  const settingsOverlay = useUiStore((state) => state.settingsOverlay);
  const openSettings = useUiStore((state) => state.openSettingsOverlay);
  const closeSettings = useUiStore((state) => state.closeSettingsOverlay);
  const quitConfirm = useUiStore((state) => state.quitConfirm);
  const setQuitConfirm = useUiStore((state) => state.setQuitConfirm);
  const [menuOpen, setMenuOpen] = useState(false);

  const definition = game.definition;
  if (!definition) return null;

  const totalSteps = definition.steps.length;
  const showKeyboard = definition.config.mode !== 'write';
  const showMorseKey = definition.config.mode !== 'listen';
  const finished = game.phase === 'finished';

  const leaveGame = () => {
    useGameStore.getState().quit();
    goTo('menu');
  };

  return (
    <div className="game">
      <header className="game__top">
        <button
          type="button"
          className="icon-button"
          onClick={() => setMenuOpen(true)}
          aria-label="Menu de la partie"
        >
          ☰
        </button>
        <div className="game__progress">
          <div className="game__progress-bar">
            <div
              className="game__progress-fill"
              style={{ width: `${((game.currentStep + (finished ? 1 : 0)) / totalSteps) * 100}%` }}
            />
          </div>
          <span className="game__progress-label">
            Étape {Math.min(game.currentStep + 1, totalSteps)} / {totalSteps}
          </span>
        </div>
        <span className="game__preset">{definition.config.presetLabel}</span>
      </header>

      <div className="game__stage">
        <PhaserGame />

        <div className="game__overlay">
          <ActionPrompt
            phase={game.phase}
            action={action}
            assisted={game.assisted}
            stepLabel={`Étape ${Math.min(game.currentStep + 1, totalSteps)}`}
          />
        </div>

        <Inventory
          definition={definition}
          unlocked={game.unlockedItems}
          highlighted={action?.itemId ?? null}
          assisted={game.assisted}
          canAssist={game.phase === 'action'}
          onAssist={() => useGameStore.getState().useAssist()}
        />
      </div>

      <div className="game__panel">
        {showKeyboard ? (
          <MorseKeyboard
            layout={layout}
            letters={definition.config.letters}
            digits={definition.config.digits}
            punctuation={definition.config.punctuation}
            enabled={action?.mode === 'listen'}
            errorToken={game.errorToken}
            errorChar={game.errorChar}
            onSelect={(char) => feedback(useGameStore.getState().answerChar(char))}
          />
        ) : null}

        {showMorseKey ? (
          <MorseKeyButton
            enabled={action?.mode === 'write'}
            input={game.morseInput}
            errorToken={game.errorToken}
            onSymbol={(symbol) => feedback(useGameStore.getState().pushMorseSymbol(symbol))}
          />
        ) : null}
      </div>

      {menuOpen ? (
        <Modal
          title="Menu"
          onClose={() => setMenuOpen(false)}
          footer={
            <button type="button" className="ghost-button" onClick={() => setMenuOpen(false)}>
              Reprendre
            </button>
          }
        >
          <div className="menu-list">
            <button
              type="button"
              className="big-button"
              onClick={() => {
                setMenuOpen(false);
                openSettings();
              }}
            >
              <span className="big-button__title">Paramètres</span>
            </button>
            <button
              type="button"
              className="big-button big-button--danger"
              onClick={() => {
                setMenuOpen(false);
                setQuitConfirm(true);
              }}
            >
              <span className="big-button__title">Quitter la partie</span>
            </button>
          </div>
        </Modal>
      ) : null}

      {settingsOverlay ? (
        <Modal title="Paramètres" onClose={closeSettings}>
          <SettingsPanel />
        </Modal>
      ) : null}

      {quitConfirm ? (
        <Modal
          title="Quitter la traversée ?"
          onClose={() => setQuitConfirm(false)}
          footer={
            <>
              <button type="button" className="ghost-button" onClick={() => setQuitConfirm(false)}>
                Continuer
              </button>
              <button type="button" className="danger-button" onClick={leaveGame}>
                Retour au menu
              </button>
            </>
          }
        >
          <p>La progression de cette partie sera perdue et ne comptera pas dans tes statistiques.</p>
        </Modal>
      ) : null}

      {finished ? (
        <Modal
          title="Traversée terminée"
          wide
          footer={
            <button type="button" className="primary-button" onClick={leaveGame}>
              Retour au menu principal
            </button>
          }
        >
          <p className="result__intro">
            {totalSteps} étapes franchies, {game.companions} compagnon
            {game.companions > 1 ? 's' : ''} rassemblé{game.companions > 1 ? 's' : ''}.
          </p>
          <div className="stats-panel">
            <div className="stat">
              <span className="stat__value">{formatRatio(ratio(game.stats.listen))}</span>
              <span className="stat__label">Réussite écoute</span>
            </div>
            <div className="stat">
              <span className="stat__value">{formatRatio(ratio(game.stats.write))}</span>
              <span className="stat__label">Réussite écriture</span>
            </div>
          </div>
          <ul className="result__detail">
            <li>
              Écoute : {game.stats.listen.successes} réussites · {game.stats.listen.errors} erreurs ·{' '}
              {game.stats.listen.assisted} assistées
            </li>
            <li>
              Écriture : {game.stats.write.successes} réussites · {game.stats.write.errors} erreurs ·{' '}
              {game.stats.write.assisted} assistées
            </li>
          </ul>
        </Modal>
      ) : null}
    </div>
  );
}
