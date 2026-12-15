import { useEffect, useRef, useState } from 'react'
import type { State } from '../../shared/contract'
import type { Link, LinkView } from '../net/link'
import type { mount, SceneView } from '../game/scene'
import { Badge } from './common'

function Stage({ view }: { view: SceneView }) {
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
      if (mounted && element.current) scene.current = mount(element.current, current.current)
    })
    return () => {
      mounted = false
      scene.current?.destroy()
    }
  }, [])
  return <div ref={element} className="stage" aria-label="Le bureau · terrain de jeu" />
}

function Timer({ state, offset }: { state: State; offset: number }) {
  const [, paint] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => paint((x) => x + 1), 150)
    return () => clearInterval(timer)
  }, [])
  const turn = state.turn!
  const seconds = Math.max(
    0,
    Math.ceil((turn.deadline === null ? turn.remainingMs : turn.deadline - Date.now() - offset) / 1000),
  )
  return (
    <strong className={'timer' + (seconds <= 10 ? ' urgent' : '')} data-testid="seconds">
      {seconds} s
    </strong>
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
  const { turn, terrain } = state
  const team = state.players.find((p) => p.seat === turn!.seat)!
  const active = team.hamsters.find((h) => h.number === turn!.hamster)!
  const spectator = view.session.role === 'spectator'
  const mine = team.seat === view.session.seat
  const enabled = mine && state.phase === 'playing' && !view.offline
  const [global, setGlobal] = useState(true)
  const [angle, setAngle] = useState(0)
  const [power, setPower] = useState(70)
  const [rocket, setRocket] = useState(false)
  const facing = active.x < terrain!.width / 2 ? 'right' : 'left'
  const [direction, face] = useState<'right' | 'left'>(facing)
  const busy = useRef(false)
  useEffect(() => {
    face(facing)
    setAngle(0)
    setRocket(false)
  }, [turn!.id])
  const move = (side: 'right' | 'left') => {
    if (!enabled || busy.current) return
    face(side)
    busy.current = true
    void link.act({ kind: 'move', direction: side, steps: 2 }).finally(() => (busy.current = false))
  }
  const fire = () => {
    if (!enabled || busy.current) return
    busy.current = true
    void link
      .act(rocket ? { kind: 'rocket', angle, direction, power } : { kind: 'pistol', angle, direction })
      .finally(() => (busy.current = false))
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return
      if (e.key.toLowerCase() === 'v') setGlobal(true)
      if (e.key.toLowerCase() === 'f') setGlobal(false)
      if (!enabled) return
      switch (e.key) {
        case 'ArrowLeft':
          move('left')
          break
        case 'ArrowRight':
          move('right')
          break
        case 'ArrowUp':
          setAngle((n) => Math.min(90, n + 1))
          break
        case 'ArrowDown':
          setAngle((n) => Math.max(-90, n - 1))
          break
        case '1':
          setRocket(false)
          break
        case '2':
          if (team.inventory.rocket) setRocket(true)
          break
        case ' ':
          if (!e.repeat) fire()
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <main className="play">
      <div className="arena">
        <Stage view={{ state, angle, direction, global }} />
        <header className="game-top row">
          <div className="row" data-testid="active">
            <Badge player={team} />
            <strong>{team.name}</strong> · Hamster nº {active.number} · {active.hp} PV
          </div>
          <Timer state={state} offset={view.offset} />
          <span>
            Vent {turn!.wind < 0 ? '←' : '→'} {Math.abs(turn!.wind)}
          </span>
          <button onClick={() => setGlobal(!global)}>{global ? 'Centrer' : 'Vue globale'}</button>
          <button onClick={leave}>Quitter</button>
        </header>
        <aside className="score">
          {state.players.map((p) => (
            <div key={p.seat} className="row">
              <Badge player={p} />
              {p.name} · {p.hamsters.reduce((n, h) => n + h.hp, 0)} PV
            </div>
          ))}
        </aside>
        <footer className="game-bottom">
          <div className="row">
            <strong>
              {spectator
                ? 'Spectateur'
                : state.phase === 'resolving'
                  ? 'Résolution…'
                  : mine
                    ? 'À toi de jouer'
                    : 'Tour de ' + team.name}
            </strong>
            <span>Pistolet ∞</span>
            <span>Roquettes × {team.inventory.rocket}</span>
          </div>
          {!spectator && (
            <fieldset disabled={!enabled} className="row controls">
              <button aria-label="Déplacer à gauche" onClick={() => move('left')}>
                ←
              </button>
              <button aria-label="Déplacer à droite" onClick={() => move('right')}>
                →
              </button>
              <button aria-pressed={!rocket} onClick={() => setRocket(false)}>
                Pistolet
              </button>
              <button
                aria-pressed={rocket}
                disabled={!team.inventory.rocket}
                onClick={() => setRocket(true)}
              >
                Lance-roquettes
              </button>
              <button
                aria-label="Changer de direction"
                onClick={() => face(direction === 'right' ? 'left' : 'right')}
              >
                {direction === 'right' ? 'Visée →' : '← Visée'}
              </button>
              <label>
                Angle {angle}°{' '}
                <input
                  type="range"
                  min={-90}
                  max={90}
                  value={angle}
                  onChange={(e) => setAngle(+e.target.value)}
                />
              </label>
              {rocket && (
                <label>
                  Puissance {power}{' '}
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={power}
                    onChange={(e) => setPower(+e.target.value)}
                  />
                </label>
              )}
              <button className="primary" onClick={fire}>
                Tirer
              </button>
              <button onClick={() => link.act({ kind: 'pass' })}>Passer</button>
            </fieldset>
          )}
        </footer>
        {state.phase === 'paused' && (
          <section className="panel overlay pause">
            <h2>Partie en pause</h2>
            <p>
              En attente de {team.name} · équipe {team.seat}
            </p>
            <p>Temps gelé · {Math.ceil(turn!.remainingMs / 1000)} s</p>
          </section>
        )}
        {state.result && (
          <section className="panel overlay final">
            <h1 data-testid="winner">
              {state.result.kind === 'draw' ? 'Égalité !' : 'Victoire de ' + state.result.name + ' !'}
            </h1>
            <button className="primary" onClick={link.leave}>
              Retour à l’accueil
            </button>
          </section>
        )}
      </div>
    </main>
  )
}
