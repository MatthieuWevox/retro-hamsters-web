import { useEffect, useRef, type ReactNode } from 'react'
import type { Color, MapSize, Player } from '../../shared/contract'

import { colors, sprite } from '../art/hamster'
export { colors }
export function Portrait({ player }: { player: Pick<Player, 'seat' | 'color'> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.clearRect(0, 0, 40, 36)
    ctx.drawImage(sprite(player.seat, player.color), 0, 0)
  }, [player.seat, player.color])
  return <canvas aria-hidden className="portrait" ref={ref} width={40} height={36} />
}
export const names: Record<Color, string> = {
  red: 'Rouge',
  blue: 'Bleu',
  green: 'Vert',
  white: 'Blanc',
  black: 'Noir',
  yellow: 'Jaune',
  orange: 'Orange',
}
export const sizes: Record<MapSize, string> = {
  small: 'Petite',
  medium: 'Moyenne',
  large: 'Grande',
  giant: 'Géante',
}
export function Badge({ player }: { player: Player }) {
  return (
    <span
      className="badge"
      aria-label={'Équipe ' + player.seat + ', ' + names[player.color]}
      style={{ background: colors[player.color], color: player.color === 'black' ? 'white' : '#1d1036' }}
    >
      {player.seat}
    </span>
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      className="panel modal"
    >
      <div className="row heading">
        <h2>{title}</h2>
        <button className="icon-btn" type="button" aria-label="Fermer" onClick={close}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function Digits({
  id = false,
  label,
  value,
  change,
  optional = false,
  hidden = false,
}: {
  id?: boolean
  label: string
  value: string
  change: (v: string) => void
  optional?: boolean
  hidden?: boolean
}) {
  const n = id ? 6 : 4
  return (
    <label className="field">
      {label}
      <input
        required={!optional}
        inputMode="numeric"
        autoComplete="off"
        type={hidden ? 'password' : 'text'}
        value={value}
        onChange={(e) => change(e.target.value.replace(/[^0-9]/g, '').slice(0, n))}
        pattern={'[0-9]{' + n + '}'}
        maxLength={n}
        minLength={n}
        placeholder={id ? '000000' : '0000'}
      />
    </label>
  )
}
