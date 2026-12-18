import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { physicsSettings } from '../net/http'
import type { Physics, Player, State } from '../../shared/contract'
import type { Link, LinkView } from '../net/link'
import type { mount, SceneView } from '../game/scene'
import { aimAt, height, selected, type Focus, width } from '../game/coordinates'
import { pitExit, solid } from '../game/ground'
import { Badge, colors, Modal, Portrait } from './common'
import { Icon, Item } from './Icons'
import { Controls, WatchBar, type Aim } from './Controls'
import { Options, SoundButton } from './Options'
import { Chat, Message } from './Social'

function Stage({
  view,
  aim,
  onPaint,
}: {
  view: SceneView
  aim: (aim: Aim) => void
  onPaint: (state: State) => void
}) {
  const element = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof mount>>(undefined)
  const current = useRef(view)
  useEffect(() => {
    current.current = view
    scene.current?.render(view)
  }, [view])
  useEffect(() => {
    let mounted = true
    void import('../game/scene').then(({ mount }) => {
      if (mounted && element.current) scene.current = mount(element.current, current.current, onPaint)
    })
    return () => {
      mounted = false
      scene.current?.destroy()
    }
  }, [onPaint])
  function target(e: PointerEvent<HTMLDivElement>) {
    if (!view.canAim || view.charge !== undefined || e.button !== 0) return
    const box = e.currentTarget.getBoundingClientRect()
    aim(
      aimAt(
        view.state,
        view.focus,
        ((e.clientX - box.x) * width) / box.width,
        ((e.clientY - box.y) * height) / box.height,
        scene.current?.camera(),
      ),
    )
  }
  return (
    <div
      ref={element}
      onPointerDown={target}
      className={'stage' + (view.canAim ? ' aiming' : '')}
      role="img"
      aria-busy="true"
      aria-label="Le bureau · terrain de jeu"
    />
  )
}

function Timer({ state, offset, fuseEnd }: { state: State; offset: number; fuseEnd?: number }) {
  const [, paint] = useState(0)
  useEffect(() => {
    if (state.phase !== 'playing' && !fuseEnd) return
    const timer = setInterval(() => paint((x) => x + 1), 200)
    return () => clearInterval(timer)
  }, [state.phase, fuseEnd])
  const turn = state.turn!
  if (fuseEnd && fuseEnd > Date.now() + offset) {
    const seconds = Math.max(0, Math.ceil((fuseEnd - Date.now() - offset) / 1000))
    return (
      <div
        className={'clock-box hud-box' + (seconds <= 1 ? ' urgent' : '')}
        role="timer"
        aria-label="Mèche de la grenade"
      >
        <span>
          <Icon name="clock" />
          <strong>{seconds} s</strong>
        </span>
        <small>Grenade</small>
      </div>
    )
  }
  if (state.result) {
    const sec = Math.floor(state.elapsedMs / 1000)
    return (
      <div className="clock-box hud-box">
        <span>
          <Icon name="clock" />
          <strong>
            {Math.floor(sec / 60)}′{String(sec % 60).padStart(2, '0')}
          </strong>
        </span>
        <small>Durée</small>
      </div>
    )
  }
  const seconds = Math.max(
    0,
    Math.ceil((turn.deadline === null ? turn.remainingMs : turn.deadline - Date.now() - offset) / 1000),
  )
  const extra = turn.deadline === null ? 0 : Date.now() + offset - state.serverTime
  const sudden = state.elapsedMs + extra >= state.rules.suddenDeathMs
  return (
    <div className={'clock-box hud-box' + (seconds <= 10 ? ' urgent' : '')}>
      <span>
        <Icon name={state.phase === 'paused' ? 'pause' : 'clock'} />
        <strong data-testid="seconds">{seconds} s</strong>
      </span>
      <small>{sudden ? 'Mort subite' : 'Tour ' + turn.id}</small>
    </div>
  )
}

function Board({
  players,
  active,
  focus,
  onFocus,
}: {
  players: Player[]
  active: number
  focus: Focus
  onFocus: (target: Focus) => void
}) {
  function find(player: Player) {
    const alive = player.hamsters.filter((h) => h.hp)
    const previous = typeof focus === 'object' && focus.seat === player.seat ? focus.hamster : 0
    const next = alive.find((h) => h.number > previous) ?? alive[0]
    if (next) onFocus({ seat: player.seat, hamster: next.number })
  }
  return (
    <aside aria-label="Équipes" className="teams">
      {players.map((p) => {
        const health = p.hamsters.reduce((n, h) => n + h.hp, 0)
        return (
          <button
            key={p.seat}
            title={'Repérer les hamsters de ' + p.name}
            onClick={() => find(p)}
            style={{ '--team': p.color === 'black' ? '#d7ccea' : colors[p.color] } as CSSProperties}
            disabled={!health}
            className={
              'team-button' +
              (active === p.seat ? ' active' : '') +
              (p.color === 'black' ? ' black' : '')
            }
            aria-label={'Repérer ' + p.name}
          >
            <Badge player={p} />
            <span className="team-vitals">
              <span>
                <b>{p.name}</b> {health === 0 ? 'Éliminé' : p.connected ? health + ' PV' : 'Absent'}
              </span>
              <span className="life">
                {p.hamsters.map((h) => (
                  <span key={h.number}>
                    <i style={{ width: h.hp + '%' }} />
                  </span>
                ))}
              </span>
            </span>
          </button>
        )
      })}
    </aside>
  )
}

function BurrowHint({ state }: { state: State }) {
  const { x, y } = selected(state)!
  const terrain = state.terrain!
  const { rules } = state
  const roof = terrain.rows.some((_, row) => row <= y - rules.height && solid(terrain, { x, y: row }))
  const exit = pitExit(terrain, { x, y }, rules.climb, rules.rocket.crater)
  if (!roof && !exit) return null
  return (
    <p className="burrow-hint hud-box" role="status">
      {roof ? (
        <>
          <Item weapon="rocket" />
          <span>
            Vise le plafond à <b>90°</b>. Charge la roquette à <b>100 %</b> pour sortir sans perdre de
            PV.
          </span>
        </>
      ) : (
        <>
          <Icon name="jump" />
          <span>
            Pour sortir du trou, <b>saute</b>{' '}
            {exit === 'left' ? 'à gauche' : exit === 'right' ? 'à droite' : 'à gauche ou à droite'}.
          </span>
        </>
      )}
    </p>
  )
}

function End({ state, home }: { state: State; home: () => void }) {
  const result = state.result!
  const winner = result.kind === 'winner' ? state.players.find((p) => p.seat === result.seat) : undefined
  return (
    <section className="panel overlay final" role="status">
      <span className="medal">
        <Icon name="trophy" />
      </span>
      {winner && <Portrait player={winner} />}
      <h1 data-testid="winner">
        {result.kind === 'draw' ? 'Égalité !' : 'Victoire de ' + result.name + ' !'}
      </h1>
      <p>
        {state.turn!.id} tour{state.turn!.id > 1 ? 's' : ''} · {Math.floor(state.elapsedMs / 60000)} min{' '}
        {Math.floor(state.elapsedMs / 1000) % 60} s
      </p>
      <button className="primary" onClick={home}>
        Retour à l’accueil
      </button>
    </section>
  )
}

export function Play({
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
  const turn = state.turn!
  const team = state.players.find((p) => p.seat === turn.seat)!
  const active = selected(state)!
  const [physics, setPhysics] = useState<Physics>()
  useEffect(() => {
    let current = true
    // Le contrat V2 permet de jouer même si les paramètres visuels manquent.
    void physicsSettings()
      .then((value) => {
        if (current) setPhysics(value)
      })
      .catch(() => {})
    return () => {
      current = false
    }
  }, [])
  // Pendant le vol, les PV du bandeau doivent rester ceux des personnages à l'écran.
  // Le temps, le stock et les autorisations suivent immédiatement la décision du serveur.
  const [painted, setPainted] = useState(state)
  const vitals = state.phase === 'resolving' && painted.turn?.id === turn.id ? painted : state
  const spectator = view.session.role === 'spectator'
  const mine = team.seat === view.session.seat
  const enabled = mine && state.phase === 'playing' && !view.offline
  const [focus, setFocus] = useState<Focus>('all')
  const [help, setHelp] = useState(false)
  const [full, setFull] = useState(Boolean(document.fullscreenElement))
  const [aim, setAim] = useState<Aim>({ direction: 'right', angle: 0 })
  const [weapon, selectWeapon] = useState<keyof Player['inventory']>(state.rules.defaultWeapon)
  const [charge, setCharge] = useState<number>()
  const [turnId, setTurnId] = useState(0)
  if (turnId !== turn.id) {
    setTurnId(turn.id)
    setCharge(undefined)
    if (typeof focus === 'object') setFocus('all')
    selectWeapon(state.rules.defaultWeapon)
    setAim({ direction: active.x < state.terrain!.width / 2 ? 'right' : 'left', angle: 0 })
  } else if (charge !== undefined && typeof focus === 'object') {
    // Si on observait un autre hamster, suivre le tireur puis son tir.
    setFocus('active')
  }
  useEffect(() => {
    const onFull = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFull)
    return () => document.removeEventListener('fullscreenchange', onFull)
  }, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return
      if (e.key.toLowerCase() === 'v') setFocus('all')
      if (e.key.toLowerCase() === 'f') setFocus('active')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const fullscreen = async () => {
    try {
      if (full) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      link.notify('Plein écran non disponible.')
    }
  }
  const status = state.result
    ? 'Partie terminée'
    : state.phase === 'paused'
      ? 'En pause'
      : state.phase === 'resolving'
        ? 'Résolution…'
        : mine
          ? 'À toi de jouer'
          : 'Tour adverse'
  const scene = {
    state,
    physics,
    ...aim,
    weapon,
    focus,
    canAim: enabled,
    charge: enabled ? charge : undefined,
    change: view.change,
    effect: view.effect,
  }
  return (
    <main className="play">
      <div className="arena">
        <Stage view={scene} aim={setAim} onPaint={setPainted} />
        <div className="shade" />
        <header className="game-top">
          <div className="active-player hud-box" data-testid="active">
            <Portrait player={team} />
            <div className="active-name">
              <small>{spectator && state.phase === 'playing' ? 'En jeu' : status}</small>
              <strong>
                <Badge player={team} />
                <span title={team.name}>{team.name}</span>
              </strong>
            </div>
            <div className="unit-health">
              <small>Hamster nº {active.number}</small>
              <strong>
                <Icon name="heart" /> {selected(vitals)!.hp} PV
              </strong>
            </div>
          </div>
          <div className="conditions">
            <Timer state={state} offset={view.offset} fuseEnd={view.fuseEnd} />
            <div className="wind hud-box">
              <span>
                <Icon name="wind" reverse={turn.wind < 0} />
                {Math.abs(turn.wind)}
              </span>
              <small>Vent {turn.wind === 0 ? 'nul' : turn.wind < 0 ? '←' : '→'}</small>
            </div>
          </div>
          <div className="play-tools">
            <button
              onClick={() => setFocus(focus === 'all' ? 'active' : 'all')}
              title="Centrer (F) ou voir toute la carte (V)"
            >
              <Icon name={focus === 'all' ? 'focus' : 'map'} />
              {focus === 'all' ? 'Centrer' : 'Vue globale'}
            </button>
            {!spectator && !state.result && (
              <Chat link={link} live={view.stream === 'live' && !view.offline} />
            )}
            <SoundButton />
            {document.fullscreenEnabled && (
              <button
                className="square"
                title={full ? 'Réduire' : 'Plein écran'}
                aria-label={full ? 'Réduire' : 'Plein écran'}
                onClick={fullscreen}
              >
                <Icon name="fullscreen" />
              </button>
            )}
            <button
              className="square"
              aria-label="Aide"
              title="Aide et options"
              onClick={() => setHelp(true)}
            >
              <Icon name="help" />
            </button>
            <button
              className="square"
              aria-label="Quitter"
              title="Quitter"
              onClick={state.result ? link.leave : leave}
            >
              <Icon name="exit" />
            </button>
          </div>
        </header>
        {!spectator && <Message message={view.message} state={state} />}
        <footer className="game-bottom">
          <div className="game-info">
            <Board players={vitals.players} active={team.seat} focus={focus} onFocus={setFocus} />
            {enabled && <BurrowHint state={state} />}
          </div>
          {spectator ? (
            <WatchBar player={team} />
          ) : (
            <Controls
              key={turn.id}
              enabled={enabled}
              connected={view.stream === 'live'}
              charge={charge}
              displayCharge={setCharge}
              link={link}
              state={state}
              team={team}
              aim={aim}
              aimAt={setAim}
              weapon={weapon}
              selectWeapon={selectWeapon}
            />
          )}
        </footer>
        {state.phase === 'paused' && (
          <section className="panel overlay pause" role="status">
            <span className="medal">
              <Icon name="pause" />
            </span>
            <h2>Partie en pause</h2>
            <p>
              En attente de <strong>{team.name}</strong> · équipe {team.seat}
            </p>
            <p>Temps gelé · {Math.ceil(turn.remainingMs / 1000)} s</p>
          </section>
        )}
        {state.result && <End state={state} home={link.leave} />}
        {help && (
          <Modal title="Aide et options" close={() => setHelp(false)}>
            <Options spectator={spectator} />
          </Modal>
        )}
      </div>
    </main>
  )
}
