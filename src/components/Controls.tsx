import { useEffect, useRef, useState } from 'react'
import type { Player, State } from '../../shared/contract'
import type { Link } from '../net/link'
import { Icon, Item } from './Icons'

export type Aim = { direction: 'left' | 'right'; angle: number }
type Props = {
  enabled: boolean
  link: Link
  state: State
  team: Player
  aim: Aim
  aimAt: (aim: Aim) => void
}

function Walk({ left, move }: { left?: boolean; move: (direction: Aim['direction']) => void }) {
  const timer = useRef<number>(undefined)
  const current = useRef(move)
  useEffect(() => {
    current.current = move
  }, [move])
  const stop = () => window.clearTimeout(timer.current)
  useEffect(() => stop, [])
  const side = left ? 'left' : 'right'
  return (
    <button
      className="walk"
      aria-label={'Déplacer à ' + (left ? 'gauche' : 'droite')}
      onClick={(e) => {
        if (e.detail === 0) move(side)
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        stop()
        e.currentTarget.setPointerCapture(e.pointerId)
        move(side)
        const repeat = () => {
          current.current(side)
          timer.current = window.setTimeout(repeat, 185)
        }
        timer.current = window.setTimeout(repeat, 385)
      }}
      onLostPointerCapture={stop}
      onPointerCancel={stop}
      onPointerUp={stop}
    >
      <Icon name="arrow" reverse={left} />
    </button>
  )
}

export function Controls({ enabled, link, state, team, aim, aimAt }: Props) {
  const { minPower, maxPower } = state.rules.rocket
  const [power, setPower] = useState(Math.max(minPower, Math.min(70, maxPower)))
  const [rocket, setRocket] = useState(false)
  const busy = useRef(false)
  const nextStep = useRef(0)
  const { direction, angle } = aim
  const move = (side: Aim['direction']) => {
    if (!enabled || busy.current) return
    aimAt({ ...aim, direction: side })
    busy.current = true
    void link
      .act({ kind: 'move', direction: side, steps: Math.min(2, state.rules.maxSteps) })
      .finally(() => (busy.current = false))
  }
  const finish = (pass = false) => {
    if (!enabled || busy.current) return
    busy.current = true
    void link
      .act(
        pass
          ? { kind: 'pass' }
          : rocket
            ? { kind: 'rocket', angle, direction, power }
            : { kind: 'pistol', angle, direction },
      )
      .finally(() => (busy.current = false))
  }
  const flip = () => aimAt({ ...aim, direction: direction === 'right' ? 'left' : 'right' })
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
      if (
        e.target instanceof HTMLInputElement &&
        (e.target.type !== 'range' || e.key.startsWith('Arrow'))
      )
        return
      if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible') && e.key === ' ')
        return
      if (!enabled) return
      const key = e.code === 'Digit1' ? '1' : e.code === 'Digit2' ? '2' : e.key.toLowerCase()
      switch (key) {
        case 'arrowleft':
        case 'arrowright':
          // La répétition du système peut dépasser 30 Hz. Laisser passer les frappes
          // individuelles et cadencer uniquement le maintien, comme sur les boutons.
          if (!e.repeat || performance.now() >= nextStep.current) {
            nextStep.current = performance.now() + 185
            move(key === 'arrowright' ? 'right' : 'left')
          }
          break
        case 'arrowup':
          aimAt({ ...aim, angle: Math.min(90, angle + 1) })
          break
        case 'arrowdown':
          aimAt({ ...aim, angle: Math.max(-90, angle - 1) })
          break
        case 'x':
          flip()
          break
        case '1':
          setRocket(false)
          break
        case '2':
          if (team.inventory.rocket) setRocket(true)
          break
        case '+':
        case '=':
          setPower((n) => Math.min(maxPower, n + 1))
          break
        case '-':
          setPower((n) => Math.max(minPower, n - 1))
          break
        case ' ':
          if (!e.repeat) finish()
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
    <fieldset disabled={!enabled} className="controls" aria-label="Commandes de jeu">
      <div className="control-group">
        <small>Déplacement</small>
        <div>
          <Walk left move={move} />
          <Walk move={move} />
        </div>
      </div>
      <div className="control-group inventory">
        <small>Inventaire d’équipe</small>
        <div>
          <button
            aria-pressed={!rocket}
            onClick={() => setRocket(false)}
            aria-label="Pistolet"
            title="Pistolet · 1 · Trajet rectiligne"
          >
            <Item rocket={false} />
            <span>Pistolet</span>
            <b>∞</b>
          </button>
          <button
            aria-pressed={rocket}
            disabled={!team.inventory.rocket}
            onClick={() => setRocket(true)}
            aria-label="Lance-roquettes"
            title="Lance-roquettes · 2 · Sensible au vent"
          >
            <Item rocket />
            <span>Roquette</span>
            <b>×{team.inventory.rocket}</b>
          </button>
        </div>
      </div>
      <div className="control-group aim">
        <small>
          <span>Visée</span> <b>{angle}°</b>
        </small>
        <div>
          <button aria-label="Changer de direction" title="Se retourner · X" onClick={flip}>
            <Icon name="arrow" reverse={direction === 'left'} />
          </button>
          <input
            aria-label="Angle"
            type="range"
            min={-90}
            max={90}
            value={angle}
            onChange={(e) => aimAt({ ...aim, angle: +e.target.value })}
          />
        </div>
      </div>
      <div className={'control-group power' + (rocket ? '' : ' inactive')}>
        <small>
          <span>Puissance</span> <b>{rocket ? power : '—'}</b>
        </small>
        <div>
          <input
            aria-label="Puissance"
            type="range"
            min={minPower}
            max={maxPower}
            disabled={!rocket}
            value={rocket ? power : minPower}
            onChange={(e) => setPower(+e.target.value)}
          />
        </div>
      </div>
      <div className="trigger">
        <button className="primary" onClick={() => finish()} title="Tirer · Espace">
          <Icon name="target" />
          Tirer
        </button>
        <button className="pass" onClick={() => finish(true)} title="Terminer le tour">
          <Icon name="skip" />
          Passer
        </button>
      </div>
    </fieldset>
  )
}
