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
            <dd>Marcher</dd>
            <dt>Maj + ← →</dt>
            <dd>Sauter à gauche ou à droite</dd>
            <dt>↑ ↓</dt>
            <dd>Viser ou cliquer sur la carte</dd>
            <dt>X</dt>
            <dd>Se retourner</dd>
            <dt>1 · 2 · 3</dt>
            <dd>Lance-roquettes · Grenade · Pistolet</dd>
            <dt>Espace</dt>
            <dd>Maintenir pour charger, relâcher pour tirer. Le pistolet tire dès l’appui.</dd>
            <dt>Échap</dt>
            <dd>Annuler la charge</dd>
          </>
        )}
        <dt>V · F</dt>
        <dd>Vue globale · Centrer</dd>
      </dl>
      {!spectator && (
        <>
          <p>
            Maintiens aussi le bouton Tirer pour charger. Glisse hors du bouton pour annuler. La
            puissance atteint son maximum en 1,5 s.
          </p>
          <p>
            La dernière équipe en vie gagne. L’équipe a 10 balles de pistolet. Roquettes et grenades sont
            illimitées. Le vent dévie les roquettes. Les grenades rebondissent.
          </p>
          <p>
            Seul le lance-roquettes creuse le sol. Dans un terrier, vise le plafond à 90° puis saute
            quand ce hamster rejoue. L’explosion peut aussi te toucher.
          </p>
        </>
      )}
      <p>Choisis une équipe dans le bandeau des scores pour repérer ses hamsters.</p>
    </div>
  )
}
