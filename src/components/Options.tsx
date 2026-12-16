import { useSyncExternalStore } from 'react'
import { preferences, updatePreference, watchPreferences } from '../sound'
import { Icon } from './Icons'

export function SoundButton() {
  const sound = useSyncExternalStore(watchPreferences, () => preferences.sound)
  const title = sound ? 'Couper le son' : 'Activer le son'
  return (
    <button
      className="square"
      title={title}
      aria-label={title}
      onClick={() => {
        updatePreference('sound', !sound)
      }}
    >
      <Icon name={sound ? 'sound' : 'mute'} />
    </button>
  )
}

export function Options({ spectator = false }: { spectator?: boolean }) {
  const sound = useSyncExternalStore(watchPreferences, () => preferences.sound)
  const motion = useSyncExternalStore(watchPreferences, () => preferences.motion)
  return (
    <div className="options">
      <label>
        <input
          type="checkbox"
          checked={sound}
          onChange={() => {
            updatePreference('sound', !sound)
          }}
        />{' '}
        Effets sonores
      </label>
      <label>
        <input
          type="checkbox"
          checked={motion}
          onChange={() => {
            updatePreference('motion', !motion)
          }}
        />{' '}
        Animations
      </label>
      <h3>{spectator ? 'Observation en lecture seule' : 'Commandes'}</h3>
      <dl>
        {!spectator && (
          <>
            <dt>← →</dt>
            <dd>Déplacer le hamster</dd>
            <dt>↑ ↓</dt>
            <dd>Viser ou cliquer sur la carte</dd>
            <dt>X</dt>
            <dd>Se retourner</dd>
            <dt>1 · 2</dt>
            <dd>Changer d’objet</dd>
            <dt>− +</dt>
            <dd>Régler la puissance</dd>
            <dt>Espace</dt>
            <dd>Tirer et terminer le tour</dd>
          </>
        )}
        <dt>V · F</dt>
        <dd>Vue globale · Centrer</dd>
      </dl>
      {!spectator && (
        <p>
          La dernière équipe en vie gagne. Un tir termine ton tour. Le vent agit sur les roquettes,
          partagées par toute l’équipe.
        </p>
      )}
      <p>Choisis une équipe dans le bandeau des scores pour repérer ses hamsters.</p>
    </div>
  )
}
