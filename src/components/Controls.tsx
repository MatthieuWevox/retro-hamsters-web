import { useEffect, useRef, useState } from 'react'
import type { Player, State } from '../../shared/contract'
import type { Intent, Link } from '../net/link'
import { Icon, Item } from './Icons'

export type Aim = { direction: 'left' | 'right'; angle: number }
type Weapon = keyof Player['inventory']
const weapons = [
  { kind: 'rocket', name: 'Lance-roquettes', label: 'Roquette', tip: 'Sensible au vent' },
  { kind: 'grenade', name: 'Grenade', label: 'Grenade', tip: 'Rebondit sur le terrain' },
  { kind: 'pistol', name: 'Pistolet', label: 'Pistolet', tip: 'Trajet rectiligne' },
] as const

type Props = {
  enabled: boolean
  link: Link
  state: State
  team: Player
  aim: Aim
  aimAt: (aim: Aim) => void
  weapon: Weapon
  selectWeapon: (weapon: Weapon) => void
}

function Stock({ item, team }: { item: (typeof weapons)[number]; team: Player }) {
  const count = team.inventory[item.kind]
  return (
    <>
      <Item weapon={item.kind} />
      <span>{item.label}</span>
      <b>{count === null ? '∞' : '×' + count}</b>
    </>
  )
}

export function WatchBar({ player }: { player: Player }) {
  return (
    <div className="watch-bar">
      <strong>
        <Icon name="eye" /> Spectateur
      </strong>
      {weapons.map((item) => (
        <span key={item.kind} title={item.name}>
          <Stock item={item} team={player} />
        </span>
      ))}
    </div>
  )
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
      aria-keyshortcuts={left ? 'ArrowLeft' : 'ArrowRight'}
      title={left ? 'Marcher à gauche · ←' : 'Marcher à droite · →'}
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

export function Controls({ enabled, link, state, team, aim, aimAt, weapon, selectWeapon }: Props) {
  const powered = weapon !== 'pistol'
  const { minPower, maxPower } = powered ? state.rules[weapon] : state.rules.rocket
  const [requestedPower, setPower] = useState(70)
  const power = Math.max(minPower, Math.min(requestedPower, maxPower))
  const empty = team.inventory[weapon] === 0
  const busy = useRef(false)
  const nextStep = useRef(0)
  const { direction, angle } = aim
  const act = (intent: Intent) => {
    if (!enabled || busy.current) return
    if (intent.kind === 'move' || intent.kind === 'jump') aimAt({ ...aim, direction: intent.direction })
    busy.current = true
    void link.act(intent).finally(() => (busy.current = false))
  }
  const move = (side: Aim['direction']) =>
    act({ kind: 'move', direction: side, steps: Math.min(2, state.rules.maxSteps) })
  const jump = (side: Aim['direction']) => act({ kind: 'jump', direction: side })
  const shoot = () => {
    if (empty) return
    act(powered ? { kind: weapon, angle, direction, power } : { kind: weapon, angle, direction })
  }
  const flip = () => aimAt({ ...aim, direction: direction === 'right' ? 'left' : 'right' })
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
      if (
        e.target instanceof HTMLInputElement &&
        (e.target.type !== 'range' || (!e.shiftKey && e.key.startsWith('Arrow')))
      )
        return
      if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible') && e.key === ' ')
        return
      if (!enabled) return
      // Inclure les touches de la rangée numérique des claviers AZERTY sans Maj.
      const key = /^Digit[123]$/.test(e.code) ? e.code.slice(-1) : e.key.toLowerCase()
      switch (key) {
        case 'arrowleft':
        case 'arrowright':
          if (e.shiftKey) {
            if (!e.repeat) jump(key === 'arrowright' ? 'right' : 'left')
            break
          }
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
        case '2':
        case '3': {
          const { kind } = weapons[Number(key) - 1]
          if (team.inventory[kind] !== 0) selectWeapon(kind)
          break
        }
        case '+':
        case '=':
          if (powered) setPower(Math.min(maxPower, power + 1))
          break
        case '-':
          if (powered) setPower(Math.max(minPower, power - 1))
          break
        case ' ':
          if (!e.repeat) shoot()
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
    <fieldset
      disabled={!enabled}
      className="controls"
      aria-label="Commandes de jeu"
      onClick={(e) => {
        // Après un clic sur un objet, Espace tire. Après Tab, il active le bouton ciblé.
        if (e.detail && e.target instanceof Element) e.target.closest('button')?.blur()
      }}
    >
      <div className="control-group">
        <small>Marcher</small>
        <div>
          <Walk left move={move} />
          <Walk move={move} />
        </div>
      </div>
      <div className="control-group">
        <small>Sauter</small>
        <div>
          <button
            className="jump"
            aria-label="Sauter à gauche"
            aria-keyshortcuts="Shift+ArrowLeft"
            title="Sauter à gauche · Maj + ←"
            onClick={() => jump('left')}
          >
            <Icon name="jump" reverse />
          </button>
          <button
            className="jump"
            aria-label="Sauter à droite"
            aria-keyshortcuts="Shift+ArrowRight"
            title="Sauter à droite · Maj + →"
            onClick={() => jump('right')}
          >
            <Icon name="jump" />
          </button>
        </div>
      </div>
      <div className="control-group inventory">
        <small>
          Inventaire d’équipe <span>1 · 2 · 3</span>
        </small>
        <div>
          {weapons.map((item, index) => {
            const count = team.inventory[item.kind]
            const stock =
              count === null ? 'Stock illimité' : count + (count === 1 ? ' balle' : ' balles')
            return (
              <button
                key={item.kind}
                aria-pressed={weapon === item.kind}
                disabled={count === 0}
                onClick={() => selectWeapon(item.kind)}
                aria-label={item.name}
                aria-keyshortcuts={String(index + 1)}
                aria-description={stock + ' · ' + item.tip}
                title={[item.name, index + 1, stock, item.tip].join(' · ')}
              >
                <Stock item={item} team={team} />
              </button>
            )
          })}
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
      <div className={'control-group power' + (powered ? '' : ' inactive')}>
        <small>
          <span>Puissance</span> <b>{powered ? power : '—'}</b>
        </small>
        <div>
          <input
            aria-label="Puissance"
            type="range"
            min={minPower}
            max={maxPower}
            disabled={!powered}
            value={powered ? power : minPower}
            onChange={(e) => setPower(+e.target.value)}
          />
        </div>
      </div>
      <div className="trigger">
        <button className="primary" disabled={empty} onClick={shoot} title="Tirer · Espace">
          <Icon name="target" />
          Tirer
        </button>
        <button className="pass" onClick={() => act({ kind: 'pass' })} title="Terminer le tour">
          <Icon name="skip" />
          Passer
        </button>
      </div>
    </fieldset>
  )
}
