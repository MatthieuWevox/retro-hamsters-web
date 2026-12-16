import { useState, type CSSProperties } from 'react'
import type { Player, State } from '../../shared/contract'
import type { Link, LinkView } from '../net/link'
import { Badge, colors, Digits, Modal, names, Portrait, sizes } from './common'
import { Icon } from './Icons'
import { Chat, Message } from './Social'
import { SoundButton } from './Options'
import { sound } from '../sound'

function PlayerSlot({ player, order, me }: { player: Player; order: number; me: boolean }) {
  return (
    <li
      className={'slot' + (me ? ' own' : '')}
      style={{ '--player': colors[player.color] } as CSSProperties}
    >
      <Portrait player={player} />
      <div className="identity">
        <strong>
          <Badge player={player} />
          <span title={player.name}>{player.name}</span>
          {me && <small>Toi</small>}
        </strong>
        <span>
          {order === 0 ? (
            <>
              <Icon name="crown" />
              Créateur
            </>
          ) : order === 1 ? (
            'Successeur'
          ) : (
            'Joueur'
          )}
        </span>
      </div>
      <div className={'lobby-status' + (player.ready ? ' ready' : '')}>
        {player.ready ? (
          <>
            <Icon name="ready" />
            Prêt
          </>
        ) : (
          <>En attente</>
        )}
      </div>
    </li>
  )
}

function Invite({
  view,
  link,
  host,
  state,
}: {
  view: LinkView
  link: Link
  host: boolean
  state: State
}) {
  const [edit, setEdit] = useState(false)
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  return (
    <>
      <div className="invite row">
        <div>
          <span>ID de partie</span>
          <strong data-testid="game-id">{state.gameId}</strong>
        </div>
        {host ? (
          <div>
            <span>Code privé</span>
            <strong data-testid="password">{shown ? view.privateCode : '••••'}</strong>
            <button
              className="square"
              title={shown ? 'Masquer' : 'Afficher'}
              aria-label={shown ? 'Masquer' : 'Afficher'}
              onClick={() => setShown(!shown)}
            >
              <Icon name="eye" />
            </button>
            <button
              onClick={() => {
                setEdit(true)
                setPassword('')
              }}
            >
              <Icon name="edit" />
              Modifier
            </button>
          </div>
        ) : (
          <span>
            {view.session.role === 'spectator' ? 'Vue spectateur' : 'Partie de ' + state.players[0].name}
          </span>
        )}
      </div>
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
            <Digits hidden label="Nouveau code" value={password} change={setPassword} />
            <button className="primary wide">Enregistrer</button>
          </form>
        </Modal>
      )}
    </>
  )
}

function Settings({ link, state, host }: { link: Link; state: State; host: boolean }) {
  const { settings } = state
  const map = state.rules.maps.find((m) => m.size === settings.map)!
  return (
    <div className="settings">
      <h2>
        <Icon name="gear" />
        Réglages
      </h2>
      <div className="map-preview">
        <strong>{state.rules.theme}</strong>
        <span>
          {map.width} × {map.height}
        </span>
      </div>
      <fieldset disabled={!host}>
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
      <fieldset disabled={!host}>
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
      <fieldset disabled={!host}>
        <legend>Accès spectateur</legend>
        <button
          aria-pressed={settings.spectators === 'public'}
          onClick={() => link.settings({ spectators: 'public' })}
        >
          <Icon name="eye" />
          Public
        </button>
        <button
          aria-pressed={settings.spectators === 'private'}
          onClick={() => link.settings({ spectators: 'private' })}
        >
          <Icon name="shield" />
          Privé
        </button>
      </fieldset>
    </div>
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
  const { players } = state
  const me = players.find((p) => p.seat === view.session.seat)
  const host = me?.seat === state.host
  const ready = players.length >= 2 && players.every((p) => p.ready)
  const readyCount = players.filter((p) => p.ready).length
  return (
    <main className="lobby">
      <section className="panel dashboard">
        <header className="row">
          <button onClick={leave}>
            <Icon name="exit" reverse />
            Quitter
          </button>
          <h1>Lobby</h1>
          <div className="row">
            <span className="spectators">
              <Icon name="eye" />
              {state.spectators}
              <span className="sr"> spectateurs</span>
            </span>
            {me && <Chat link={link} live={view.stream === 'live' && !view.offline} />}
            <SoundButton />
          </div>
        </header>
        {me && <Message message={view.message} state={state} />}
        <Invite {...{ view, link, host, state }} />
        <div className="lobby-columns">
          <div className="roster">
            <h2>
              Joueurs <span>{players.length}/4</span>
            </h2>
            <ul className="slots">
              {players.map((p, i) => (
                <PlayerSlot key={p.seat} player={p} me={p === me} order={i} />
              ))}
              {Array.from({ length: 4 - players.length }, (_, i) => (
                <li className="slot empty" key={i}>
                  <Icon name="plus" />
                  Place libre
                </li>
              ))}
            </ul>
            {me && (
              <div className="palette" role="group" aria-label="Ta couleur">
                <span>Ta couleur</span>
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
                    {c === me.color ? (
                      <Icon name="ready" />
                    ) : players.some((p) => p !== me && p.color === c) ? (
                      '×'
                    ) : (
                      ''
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Settings {...{ link, state, host }} />
        </div>
        <footer className="row">
          <span aria-live="polite">
            {players.length < 2
              ? 'En attente d’un adversaire'
              : ready
                ? 'Tout le monde est prêt !'
                : readyCount + ' / ' + players.length + ' prêts'}
          </span>
          {me ? (
            <button
              className={me.ready ? '' : 'primary'}
              onClick={() => {
                if (!me.ready) sound('ready')
                void link.me({ ready: !me.ready })
              }}
            >
              {me.ready ? (
                'Annuler ma confirmation'
              ) : (
                <>
                  <Icon name="ready" />
                  Je suis prêt
                </>
              )}
            </button>
          ) : (
            <span>Lecture seule</span>
          )}
          {host && (
            <button disabled={!ready} className="primary" onClick={() => link.launch()}>
              <Icon name="play" />
              Lancer la partie
            </button>
          )}
        </footer>
      </section>
    </main>
  )
}
