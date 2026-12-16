import type { State } from '../../shared/contract'
import { colors } from '../art/hamster'
import { type Camera, point, selected, width } from './coordinates'

const w = 308,
  h = 60

// En bord de carte, le bandeau ne doit pas recouvrir le saut du hamster actif.
export function overviewBounds(actorX: number) {
  const left = (actorX < w + 110 ? width - w - 25 : 25) - 6
  const top = 145 - 6
  return { left, top, right: left + w + 12, bottom: top + h + 12 }
}

// Bandeau de repérage en vue rapprochée. Les éventuels tunnels restent visibles sur la scène.
export function overview(c: CanvasRenderingContext2D, state: State, camera: Camera) {
  const terrain = state.terrain!
  const scale = w / terrain.width
  const vertical = h / terrain.height
  const xAt = (x: number) => Math.round((x + 0.5) * scale)
  const yAt = (y: number) => Math.round((y + 0.5) * vertical)
  c.save()
  const actor = selected(state)
  const bounds = overviewBounds(actor ? point(camera, actor).x : width / 2)
  c.translate(bounds.left + 6, bounds.top + 6)
  c.fillStyle = '#100923'
  c.fillRect(-6, -6, w + 12, h + 12)
  c.fillStyle = '#9370be'
  c.fillRect(-3, -3, w + 6, h + 6)
  c.fillStyle = '#1b102d'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#614179'
  for (const [y, row] of terrain.rows.entries()) {
    for (const [x, count] of row)
      c.fillRect(
        Math.floor(x * scale),
        Math.floor(y * vertical),
        Math.ceil(count * scale),
        Math.ceil(vertical),
      )
  }
  const left = Math.round((-camera.dx * scale) / camera.size)
  const right = Math.round(((width - camera.dx) * scale) / camera.size)
  c.fillStyle = '#4cf7c322'
  c.fillRect(left, 0, right - left, h)
  c.strokeStyle = '#7affa9'
  c.lineWidth = 2
  c.strokeRect(left, 0, right - left, h)
  for (const p of state.players) {
    for (const unit of p.hamsters) {
      if (!unit.hp) continue
      const x = xAt(unit.x),
        y = yAt(unit.y) - 3
      c.fillStyle = p.color === 'black' ? 'white' : '#1c1029'
      c.fillRect(x - 5, y - 5, 10, 10)
      c.fillStyle = colors[p.color]
      c.fillRect(x - 3, y - 3, 6, 6)
      if (state.turn?.seat === p.seat && state.turn.hamster === unit.number) {
        c.fillStyle = '#ffdc42'
        c.fillRect(x - 5, y - 13, 10, 3)
        c.fillRect(x - 2, y - 10, 4, 3)
      }
    }
  }
  c.restore()
}
