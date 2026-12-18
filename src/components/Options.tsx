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
          <p>Maintiens Tirer pour charger (1,5 s au maximum). Glisse hors du bouton pour annuler.</p>
          <p>
            La dernière équipe en vie gagne. Tu as 10 balles. Chaque impact repousse la cible. Roquettes
            et grenades sont illimitées. Le vent dévie la roquette. Elle creuse le sol à l’impact. La
            grenade rebondit, roule et creuse le sol à la fin du décompte.
          </p>
          <p>
            Attention au souffle ! Une chute de 4 hauteurs de hamster ou plus te coûte des PV. Pour
            sortir d’un terrier, tire à 90° à pleine puissance puis saute au tour suivant.
          </p>
        </>
      )}
      <p>Clique sur une équipe pour repérer ses hamsters.</p>
    </div>
  )
}
