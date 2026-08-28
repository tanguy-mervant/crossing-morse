import { prettyMorse, toMorse } from '@/core/morse';
import type { GameDefinition, ItemId } from '@/core/types';
import { ITEMS } from '@/game/items';

const ITEM_GLYPH: Record<ItemId, string> = {
  water: '💧',
  food: '🍃',
  fist: '✊',
  shield: '🛡',
  bandage: '🩹',
};

interface Props {
  definition: GameDefinition;
  unlocked: ItemId[];
  /** Item mis en avant par l'action en cours. */
  highlighted: ItemId | null;
  assisted: boolean;
  canAssist: boolean;
  onAssist: () => void;
}

/**
 * Inventaire vertical, sans interaction directe : c'est un pense-bête qui
 * rappelle quel caractère porte chaque item. Les items se débloquent au fil
 * des événements qui les mettent en jeu.
 */
export function Inventory({
  definition,
  unlocked,
  highlighted,
  assisted,
  canAssist,
  onAssist,
}: Props): React.ReactElement {
  const showMorse = definition.config.mode === 'listen';

  return (
    <aside className="inventory" aria-label="Inventaire">
      <ul className="inventory__list">
        {ITEMS.map((item) => {
          const isUnlocked = unlocked.includes(item.id);
          const char = definition.itemChars[item.id];
          return (
            <li
              key={item.id}
              className={[
                'inventory__item',
                isUnlocked ? '' : 'is-locked',
                highlighted === item.id ? 'is-highlighted' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={item.label}
            >
              <span className="inventory__glyph" aria-hidden="true">
                {ITEM_GLYPH[item.id]}
              </span>
              <span className="inventory__char">
                {!isUnlocked ? '?' : showMorse ? prettyMorse(toMorse(char)) : char}
              </span>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        className={`assist-button${assisted ? ' is-active' : ''}`}
        onClick={onAssist}
        disabled={!canAssist || assisted}
        title="Assistance : révèle la réponse, l'action ne comptera pas dans le ratio"
      >
        <span aria-hidden="true">💡</span>
        <span className="assist-button__label">Aide</span>
      </button>
    </aside>
  );
}
