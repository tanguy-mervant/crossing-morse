import { useState } from 'react';
import { formatRatio, ratio } from '@/core/types';
import { useProfileStore } from '@/store/profileStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUiStore } from '@/store/uiStore';
import { Modal, Screen } from '../components/Controls';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export function ProfileScreen(): React.ReactElement {
  const goTo = useUiStore((state) => state.goTo);
  const profile = useProfileStore();
  const resetSettings = useSettingsStore((state) => state.reset);
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <Screen title="Mon profil" onBack={() => goTo('menu')}>
      <p className="profile__notice">
        Tu joues en utilisateur anonyme : progression, statistiques et réglages sont stockés
        uniquement dans ce navigateur. La liaison à un compte SSO viendra dans une version
        ultérieure.
      </p>

      <label className="field">
        <span className="field__label">Nom affiché</span>
        <input
          type="text"
          value={profile.displayName}
          maxLength={24}
          onChange={(event) => profile.setDisplayName(event.target.value)}
        />
      </label>

      <section className="stats-panel" aria-label="Statistiques cumulées">
        <div className="stat">
          <span className="stat__value">{formatRatio(ratio(profile.stats.write))}</span>
          <span className="stat__label">Réussite écriture</span>
        </div>
        <div className="stat">
          <span className="stat__value">{formatRatio(ratio(profile.stats.listen))}</span>
          <span className="stat__label">Réussite écoute</span>
        </div>
        <div className="stat">
          <span className="stat__value">{profile.highestLessonCompleted || '—'}</span>
          <span className="stat__label">Leçon la plus avancée</span>
        </div>
        <div className="stat">
          <span className="stat__value">{profile.totalSteps}</span>
          <span className="stat__label">Étapes parcourues</span>
        </div>
      </section>

      <h3 className="section-title">Dernières traversées</h3>
      {profile.history.length === 0 ? (
        <p className="empty">Aucune partie terminée pour l’instant.</p>
      ) : (
        <ul className="history">
          {profile.history.map((entry) => (
            <li key={entry.playedAt} className="history__item">
              <span className="history__preset">{entry.presetLabel}</span>
              <span className="history__meta">
                {entry.steps} étapes · {entry.letters} lettres · {dateFormatter.format(entry.playedAt)}
              </span>
              <span className="history__ratios">
                écoute {formatRatio(ratio(entry.stats.listen))} · écriture{' '}
                {formatRatio(ratio(entry.stats.write))}
              </span>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="danger-button" onClick={() => setConfirmClear(true)}>
        Vider mes données locales
      </button>

      {confirmClear ? (
        <Modal
          title="Vider les données ?"
          onClose={() => setConfirmClear(false)}
          footer={
            <>
              <button type="button" className="ghost-button" onClick={() => setConfirmClear(false)}>
                Annuler
              </button>
              <button
                type="button"
                className="danger-button"
                onClick={() => {
                  profile.clear();
                  resetSettings();
                  setConfirmClear(false);
                }}
              >
                Tout effacer
              </button>
            </>
          }
        >
          <p>
            Statistiques, historique et réglages seront définitivement supprimés de ce navigateur.
            Cette action est irréversible.
          </p>
        </Modal>
      ) : null}
    </Screen>
  );
}
