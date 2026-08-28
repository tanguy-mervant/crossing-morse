import { isHapticsSupported } from '@/core/haptics';
import type { KeyboardLayout } from '@/core/types';
import {
  CHAR_WPM_MAX,
  CHAR_WPM_MIN,
  EFFECTIVE_WPM_MIN,
  useSettingsStore,
} from '@/store/settingsStore';
import { useUiStore } from '@/store/uiStore';
import { Screen, Segmented, Slider, Toggle } from '../components/Controls';

const LAYOUT_OPTIONS = [
  { value: 'azerty' as const, label: 'AZERTY' },
  { value: 'qwerty' as const, label: 'QWERTY' },
];

/** Contenu des paramètres, partagé entre l'écran dédié et l'overlay en partie. */
export function SettingsPanel(): React.ReactElement {
  const settings = useSettingsStore();
  const hapticsSupported = isHapticsSupported();

  return (
    <div className="params">
      <Slider
        label="Volume"
        value={Math.round(settings.volume * 100)}
        min={0}
        max={100}
        format={(value) => `${value} %`}
        onChange={(value) => settings.setVolume(value / 100)}
      />

      <Toggle
        label="Vibration"
        hint={hapticsSupported ? 'Retour haptique sur mobile' : 'Non disponible sur cet appareil'}
        checked={settings.vibration && hapticsSupported}
        disabled={!hapticsSupported}
        onChange={settings.setVibration}
      />

      <Segmented<KeyboardLayout>
        legend="Type de clavier"
        options={LAYOUT_OPTIONS}
        value={settings.keyboardLayout}
        onChange={settings.setKeyboardLayout}
      />

      <Slider
        label="Vitesse des caractères"
        value={settings.charWpm}
        min={CHAR_WPM_MIN}
        max={CHAR_WPM_MAX}
        format={(value) => `${value} mots/min`}
        onChange={settings.setCharWpm}
      />
      <p className="params__note">
        La méthode Koch demande une vitesse de caractère élevée dès le départ : c’est la vitesse
        effective ci-dessous qu’on abaisse pour laisser le temps de réfléchir.
      </p>

      <Slider
        label="Vitesse effective (Farnsworth)"
        value={settings.effectiveWpm}
        min={EFFECTIVE_WPM_MIN}
        max={settings.charWpm}
        format={(value) => `${value} mots/min`}
        onChange={settings.setEffectiveWpm}
      />

      <Toggle
        label="Afficher le code morse en mode écoute"
        hint="Désactivé, l’exercice reste une vraie écoute"
        checked={settings.showMorseInListen}
        onChange={settings.setShowMorseInListen}
      />
    </div>
  );
}

export function SettingsScreen(): React.ReactElement {
  const goTo = useUiStore((state) => state.goTo);
  return (
    <Screen title="Paramètres" onBack={() => goTo('menu')}>
      <SettingsPanel />
    </Screen>
  );
}
