import type { PlayMode } from '@/core/types';
import { Segmented, Toggle } from './Controls';

export interface CommonParams {
  mode: PlayMode;
  punctuation: boolean;
  digits: boolean;
}

export const DEFAULT_COMMON_PARAMS: CommonParams = {
  mode: 'listen',
  punctuation: false,
  digits: true,
};

const MODE_OPTIONS = [
  { value: 'listen' as const, label: 'Écoute', hint: 'Reconnaître le code et choisir le caractère' },
  { value: 'write' as const, label: 'Écriture', hint: 'Saisir le code morse du caractère' },
  { value: 'both' as const, label: 'Les deux', hint: 'Les deux modes dans une même partie' },
];

interface Props {
  value: CommonParams;
  onChange: (value: CommonParams) => void;
  /** Le mode All impose la ponctuation : la case est alors verrouillée. */
  lockPunctuation?: boolean;
}

export function CommonParamsFields({ value, onChange, lockPunctuation }: Props): React.ReactElement {
  const patch = (partial: Partial<CommonParams>) => onChange({ ...value, ...partial });

  return (
    <div className="params">
      <Segmented<PlayMode>
        legend="Niveau de jeu"
        options={MODE_OPTIONS}
        value={value.mode}
        onChange={(mode) => patch({ mode })}
      />

      <Toggle
        label="Caractères de ponctuation"
        hint="Ajoute , . ? / = et fixe le caractère de chaque item"
        checked={value.punctuation}
        disabled={lockPunctuation}
        onChange={(punctuation) => patch({ punctuation })}
      />

      <Toggle
        label="Chiffres 0-9"
        hint="Désactivés, les actions demandant un chiffre sont ignorées"
        checked={value.digits}
        onChange={(digits) => patch({ digits })}
      />
    </div>
  );
}
