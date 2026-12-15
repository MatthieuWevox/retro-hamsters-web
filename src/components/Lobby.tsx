import { useState } from 'react'
import type { Player, State } from '../../shared/contract'
import type { Link, LinkView } from '../net/link'
import { Badge, colors, Digits, Modal, names, sizes } from './common'

function PlayerSlot({ player, order, me }: { player: Player; order: number; me: boolean }) {
  return (
    <li className={'slot' + (me ? ' own' : '')}>
      <Badge player={player} />
      <div className="identity">
        <strong>
          {player.name}
          {me ? ' · toi' : ''}
        </strong>
        <small>{order === 0 ? 'Créateur' : order === 1 ? 'Successeur' : 'Joueur'}</small>
      </div>
      <span className={player.ready ? 'ready' : ''}>{player.ready ? '✓ Prêt' : 'En attente'}</span>
    </li>
  )
}

export function Lobby({
  link,
  view,
  state,
  leave,
}: {
  link: Link
  view: LinkView
  state: State
  leave: () => void
}) {
  const { players, host, settings } = state
  const me = players.find((p) => p.seat === view.session.seat)
  const admin = me?.seat === host
  const [edit, setEdit] = useState(false)
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const ready = players.length >= 2 && players.every((p) => p.ready)
  return (
    <main className="lobby">
      <section className="panel dashboard">
        <header className="row">
          <button onClick={leave}>‹ Quitter</button>
          <h1>Lobby</h1>
          <span>
            {state.spectators} spectateur{state.spectators > 1 ? 's' : ''}
          </span>
        </header>
        <div className="invite row">
          <p>
            ID de partie <strong data-testid="game-id">{state.gameId}</strong>
          </p>
          {admin && (
            <div className="row">
              <span>
                Code <strong data-testid="password">{shown ? view.privateCode : '••••'}</strong>
              </span>
              <button onClick={() => setShown(!shown)}>{shown ? 'Masquer' : 'Afficher'}</button>
              <button
                onClick={() => {
                  setEdit(true)
                  setPassword('')
                }}
              >
                Modifier
              </button>
            </div>
          )}
        </div>
        <div className="lobby-columns">
          <div>
            <h2>
              Joueurs <span>{players.length}/4</span>
            </h2>
            <ul className="slots">
              {players.map((p, i) => (
                <PlayerSlot key={p.seat} player={p} me={p === me} order={i} />
              ))}
              {Array.from({ length: 4 - players.length }, (_, i) => (
                <li className="slot empty" key={i}>
                  + Place libre
                </li>
              ))}
            </ul>
            {me && (
              <div className="palette" role="group" aria-label="Ta couleur">
                {state.rules.palette.map((c) => (
                  <button
                    key={c}
                    title={names[c]}
                    aria-label={names[c]}
                    style={{ background: colors[c], color: c === 'black' ? 'white' : '#201032' }}
                    aria-pressed={c === me.color}
                    disabled={players.some((p) => p !== me && p.color === c)}
                    onClick={() => link.me({ color: c })}
                  >
                    {c === me.color ? '✓' : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="settings">
            <h2>Réglages</h2>
            <fieldset disabled={!admin}>
              <legend>Hamsters par équipe</legend>
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  aria-pressed={n === settings.hamsters}
                  onClick={() => link.settings({ hamsters: n })}
                >
                  {n}
                </button>
              ))}
            </fieldset>
            <fieldset disabled={!admin}>
              <legend>Taille de la carte</legend>
              {state.rules.maps.map(({ size }) => (
                <button
                  key={size}
                  aria-pressed={size === settings.map}
                  onClick={() => link.settings({ map: size })}
                >
                  {sizes[size]}
                </button>
              ))}
            </fieldset>
            <fieldset disabled={!admin}>
              <legend>Accès spectateur</legend>
              <button
                aria-pressed={settings.spectators === 'public'}
                onClick={() => link.settings({ spectators: 'public' })}
              >
                Public
              </button>
              <button
                aria-pressed={settings.spectators === 'private'}
                onClick={() => link.settings({ spectators: 'private' })}
              >
                Privé
              </button>
            </fieldset>
          </div>
        </div>
        <footer className="row">
          <span>
            {players.length < 2
              ? 'En attente d’un adversaire'
              : ready
                ? 'Tout le monde est prêt !'
                : players.filter((p) => p.ready).length + ' / ' + players.length + ' prêts'}
          </span>
          {me ? (
            <button className={me.ready ? '' : 'primary'} onClick={() => link.me({ ready: !me.ready })}>
              {me.ready ? 'Annuler ma confirmation' : 'Je suis prêt'}
            </button>
          ) : (
            <span>Vue spectateur</span>
          )}
          {admin && (
            <button disabled={!ready} className="primary" onClick={() => link.launch()}>
              Lancer la partie
            </button>
          )}
        </footer>
      </section>
      {edit && (
        <Modal title="Modifier le code" close={() => setEdit(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (await link.settings({ password })) {
                setShown(false)
                setEdit(false)
              }
            }}
          >
            <Digits label="Nouveau code" value={password} change={setPassword} />
            <button className="primary wide">Enregistrer</button>
          </form>
        </Modal>
      )}
    </main>
  )
}
