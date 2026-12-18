import { useEffect, useEffectEvent, useRef } from 'react'
import type { Player, State } from '../../shared/contract'
import type { Intent, Link } from '../net/link'
import { useShot } from './useShot'
import { Icon, Item } from './Icons'

export type Aim = { direction: 'left' | 'right'; angle: number }
type Weapon = keyof Player['inventory']
const weapons = [
  {
    kind: 'rocket',
    name: 'Lance-roquettes',
    label: 'Roquette',
    tip: 'Explose au contact · sensible au vent',
  },
  {
    kind: 'grenade',
    name: 'Grenade',
    label: 'Grenade',
    tip: 'Rebondit, roule et creuse le sol en explosant à la fin de la mèche',
  },
  { kind: 'pistol', name: 'Pistolet', label: 'Pistolet', tip: 'Tir direct · repousse la cible' },
] as const

type Props = {
  enabled: boolean
  connected: boolean
  charge?: number
  displayCharge: (value?: number) => void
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

function Walk({
  left,
  move,
  disabled,
}: {
  left?: boolean
  disabled: boolean
  move: (direction: Aim['direction']) => void
}) {
  const timer = useRef<number>(undefined)
  const current = useRef(move)
  useEffect(() => {
    current.current = move
  }, [move])
  const stop = () => window.clearTimeout(timer.current)
  useEffect(() => stop, [disabled])
  const side = left ? 'left' : 'right'
  return (
    <button
      className="walk"
      disabled={disabled}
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

export function Controls({
  enabled,
  connected,
  charge,
  displayCharge,
  link,
  state,
  team,
  aim,
  aimAt,
  weapon,
  selectWeapon,
}: Props) {
  const rules = state.rules[weapon]
  const limits = 'minPower' in rules ? rules : undefined
  const charging = charge !== undefined
  const empty = team.inventory[weapon] === 0
  const busy = useRef(false)
  const nextStep = useRef(0)
  const { direction, angle } = aim
  const act = (intent: Intent) => {
    if (!enabled || busy.current || link.get().state?.turn?.id !== state.turn?.id) return
    if (charging && (intent.kind === 'move' || intent.kind === 'jump' || intent.kind === 'pass')) return
    if (intent.kind === 'move' || intent.kind === 'jump') aimAt({ ...aim, direction: intent.direction })
    busy.current = true
    // Une commande de fin de tour acceptée reste verrouillée jusqu'au prochain
    // tour, y compris si l'accusé HTTP précède l'événement de la passerelle.
    void link.act(intent).then((accepted) => {
      if (!accepted || intent.kind === 'move' || intent.kind === 'jump') busy.current = false
    })
  }
  const move = (side: Aim['direction']) =>
    act({ kind: 'move', direction: side, steps: Math.min(2, state.rules.maxSteps) })
  const jump = (side: Aim['direction']) => act({ kind: 'jump', direction: side })
  const shot = useShot({
    enabled: enabled && !empty,
    connected,
    limits,
    display: displayCharge,
    fire(power) {
      if (weapon === 'pistol') act({ kind: weapon, angle, direction })
      else if (power !== undefined) act({ kind: weapon, angle, direction, power })
    },
  })
  const flip = () => aimAt({ ...aim, direction: direction === 'right' ? 'left' : 'right' })
  const keyDown = useEffectEvent((e: KeyboardEvent) => {
    if (
      !enabled ||
      e.isComposing ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      document.querySelector('dialog[open]')
    )
      return
    if (
      e.target instanceof Element &&
      e.target.closest('form, input:not([type=range]), textarea, [contenteditable=true]')
    )
      return
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat && !busy.current) shot.press('Space')
      return
    }
    if (charging) {
      if (e.key === 'Escape') shot.cancel()
      if (e.key.startsWith('Arrow') || e.key === 'Escape') e.preventDefault()
      return
    }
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
      default:
        return
    }
    e.preventDefault()
  })
  const keyUp = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === ' ' || e.code === 'Space') shot.release('Space')
    if (e.key === 'Enter') shot.release('Enter')
  })
  useEffect(() => {
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
    }
  }, [])
  return (
    <fieldset disabled={!enabled} className="controls" aria-label="Commandes de jeu">
      <div className="control-group">
        <small>Marcher</small>
        <div>
          <Walk left move={move} disabled={charging} />
          <Walk move={move} disabled={charging} />
        </div>
      </div>
      <div className="control-group">
        <small>Sauter</small>
        <div>
          <button
            className="jump"
            disabled={charging}
            aria-label="Sauter à gauche"
            aria-keyshortcuts="Shift+ArrowLeft"
            title="Sauter à gauche · Maj + ←"
            onClick={() => jump('left')}
          >
            <Icon name="jump" reverse />
          </button>
          <button
            className="jump"
            disabled={charging}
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
                disabled={charging || count === 0}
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
          <button
            disabled={charging}
            aria-label="Changer de direction"
            title="Se retourner · X"
            onClick={flip}
          >
            <Icon name="arrow" reverse={direction === 'left'} />
          </button>
          <input
            disabled={charging}
            aria-label="Angle"
            type="range"
            min={-90}
            max={90}
            value={angle}
            onChange={(e) => aimAt({ ...aim, angle: +e.target.value })}
          />
        </div>
      </div>
      <div className="control-group power">
        <small>
          <span>Puissance</span>
          <b>{!limits ? '—' : charge === limits.maxPower ? 'MAX' : ''}</b>
        </small>
        <div className="power-detail">
          <span
            className="power-track"
            role="meter"
            aria-label="Puissance"
            aria-disabled={!limits}
            aria-valuemin={0}
            aria-valuemax={limits?.maxPower ?? 100}
            aria-valuenow={charge ?? 0}
            aria-valuetext={limits ? (charge ?? 0) + ' sur ' + limits.maxPower : 'Tir immédiat'}
          >
            {limits && (
              <i
                style={{ clipPath: `inset(0 ${100 - ((charge ?? 0) / limits.maxPower) * 100}% 0 0)` }}
              />
            )}
          </span>
          {!limits ? (
            'Tir direct'
          ) : (
            <>
              <span className="key-hint">{charging ? 'Échap · annuler' : 'Tenir Espace'}</span>
              <span className="touch-hint">{charging ? 'Glisser dehors' : 'Appui long'}</span>
            </>
          )}
        </div>
      </div>
      <div className="trigger">
        <button
          className={'primary fire' + (charging ? ' charging' : '')}
          disabled={empty}
          aria-label="Tirer"
          aria-keyshortcuts="Space"
          title={limits ? 'Maintenir le bouton ou Espace, puis relâcher pour tirer' : 'Tirer · Espace'}
          aria-description={
            limits ? 'Maintenir pour charger, relâcher pour tirer. Échap pour annuler.' : 'Tir immédiat'
          }
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary || busy.current) return
            e.currentTarget.setPointerCapture(e.pointerId)
            shot.press(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!charging || !e.currentTarget.hasPointerCapture(e.pointerId)) return
            const box = e.currentTarget.getBoundingClientRect()
            const { clientX: x, clientY: y } = e
            // Une petite marge tolère le tremblement du doigt pendant l'appui long.
            if (x < box.left - 10 || x > box.right + 10 || y < box.top - 10 || y > box.bottom + 10)
              shot.cancel(e.pointerId)
          }}
          onPointerUp={(e) => shot.release(e.pointerId)}
          onPointerCancel={(e) => shot.cancel(e.pointerId)}
          onLostPointerCapture={(e) => shot.cancel(e.pointerId)}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            if (!e.repeat && !busy.current) shot.press('Enter')
          }}
          onClick={(e) => {
            // Les technologies d’assistance peuvent activer le bouton sans appui physique.
            if (e.detail === 0 && !busy.current && !charging) {
              shot.press('Enter')
              shot.release('Enter')
            }
          }}
        >
          <Icon name="target" />
          {charging ? 'Lâcher' : 'Tirer'}
        </button>
        <button
          className="pass"
          disabled={charging}
          onClick={() => act({ kind: 'pass' })}
          title="Terminer le tour"
        >
          <Icon name="skip" />
          Passer
        </button>
      </div>
    </fieldset>
  )
}
