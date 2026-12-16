import type { Hamster, Player, State } from '../../shared/contract'
import { colors, sprite, type Pose } from '../art/hamster'
import { numberOf, point, type Camera, width } from './coordinates'
import { layoutLabels, type Anchor, type Label } from './labels'
import type { Flight } from './effects'

type Pen = CanvasRenderingContext2D
const ink = '#150c2c'

type Tag = Anchor & { team: Player; unit: Hamster }

function pieceLabel(c: Pen, label: Label<Tag>, bob: number) {
  const { team, unit: h, x, active, tight, w, left, top } = label
  const color = colors[team.color]
  c.fillStyle = ink
  c.fillRect(left - 3, top, w + 6, 30)
  c.fillRect(left, top - 3, w, 36)
  const trim = team.color === 'black' ? '#f9f1ff' : color
  c.fillStyle = trim
  c.fillRect(left, top + 27, w, 3)
  c.fillStyle = color
  c.fillRect(left, top, 42, 26)
  c.textAlign = 'center'
  c.font = '600 19px "IBM Plex Mono", monospace'
  c.fillStyle = team.color === 'black' ? 'white' : ink
  c.fillText(team.seat + '·' + h.number, left + 21, top + 20)
  if (!tight) {
    c.fillStyle = '#ff5374'
    c.fillRect(left + 48, top + 9, 13, 7)
    c.fillRect(left + 49, top + 7, 4, 2)
    c.fillRect(left + 56, top + 7, 4, 2)
    c.fillRect(left + 50, top + 16, 9, 2)
    c.fillRect(left + 52, top + 18, 5, 2)
    c.fillStyle = h.hp <= 20 ? '#ff808b' : '#fff7dd'
    c.fillText(String(h.hp), left + 84, top + 20)
  } else {
    c.fillStyle = '#463556'
    c.fillRect(left + 45, top, 9, 25)
    const hp = Math.ceil((25 * h.hp) / 100)
    c.fillStyle = h.hp <= 20 ? '#ff5a78' : '#4df9b9'
    c.fillRect(left + 45, top + 25 - hp, 9, hp)
  }
  if (active) {
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ink
      c.fillRect(x - 16 + i * 3, top - 23 + i * 3 + bob, 32 - 6 * i, 6)
    }
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i === 0 ? '#ffffa0' : '#ffce17'
      c.fillRect(x - 12 + i * 3, top - 21 + i * 3 + bob, 24 - 6 * i, 3)
    }
  }
}

function idle(time: number, key: number): Pose {
  if (time === 0) return 'idle'
  const phase = time + key * 541
  if (phase % 4170 < 145) return 'blink'
  if (phase % 3330 < 350) return 'chew'
  return phase % 1450 < 590 ? 'up' : 'idle'
}
export function drawPieces(
  c: Pen,
  camera: Camera,
  state: State,
  time: number,
  flight: Flight | undefined,
  facing: 'left' | 'right',
) {
  const { size } = camera
  const width = Math.round(10 * size)
  const height = Math.round(9 * size)

  const duration = flight?.fx?.durationMs ?? 0
  const since = flight ? time - flight.start - duration : Infinity
  const report = flight?.action
  const tags: Tag[] = []
  const losses: (() => void)[] = []
  for (const team of state.players)
    for (const unit of team.hamsters) {
      const key = numberOf(unit, team.seat)
      const isActive = state.turn?.seat === team.seat && state.turn.hamster === unit.number
      const before = flight?.previous.players
        .find((p) => p.seat === team.seat)
        ?.hamsters.find((h) => h.number === unit.number)
      const hit =
        report?.damage
          .filter((d) => d.seat === team.seat && d.hamster === unit.number)
          .reduce((sum, d) => sum + d.amount, 0) ?? 0
      const dying = unit.hp === 0 && before?.hp && since < 520
      if (!unit.hp && !dying) continue
      let x = unit.x,
        y = unit.y + 0.5
      let pose = idle(time, key)
      let flip = isActive ? facing === 'left' : unit.x > state.terrain!.width / 2
      let bounce = 0
      if (isActive && flight?.fx) {
        const { points } = flight.fx
        const departure = points.find((p) => p.x !== points[0].x)
        if (departure) flip = departure.x < points[0].x
      }
      if (flight && before) {
        const fall = report?.falls.find((f) => f.seat === team.seat && f.hamster === unit.number)
        if (report?.kind === 'move' && before.x !== unit.x && since < 225) {
          const t = Math.max(0, since / 225)
          flip = unit.x < before.x
          x = before.x + (unit.x - before.x) * t
          y = before.y + 0.5 + (unit.y - before.y) * (fall ? t * t : t)
          bounce = Math.sin(t * Math.PI) * size * 0.62
          pose = t < 0.5 ? 'stride' : 'step'
        } else if (fall && since >= 0 && since < 340) {
          y = fall.from.y + 0.5 + (unit.y - fall.from.y) * (since / 340) ** 2
          pose = 'jump'
        }
        if (isActive && since + duration < 180 && duration && since < 0) {
          x += Math.sin((Math.PI * (since + duration)) / 180) * (flip ? 0.8 : -0.8)
          pose = 'chew'
        }
        if (hit && since >= 0 && since < 400) {
          pose = 'hurt'
          bounce += Math.sin((since / 400) * Math.PI) * size * 1.9
        }
      }
      if (state.result?.kind === 'winner' && state.result.seat === team.seat) {
        pose = 'win'
        bounce = Math.max(0, Math.sin(time * 0.008) * size * 2)
      }
      const pos = point(camera, { x, y })
      if (pos.x < -width || pos.x > 1600 + width) continue
      const py = pos.y - Math.round(bounce)
      c.fillStyle = '#130b2ca0'
      c.fillRect(pos.x - Math.round(size * 3.4), pos.y - 2, Math.round(size * 6.8), 5)
      c.save()
      c.translate(pos.x, py)
      if (dying) c.globalAlpha = Math.max(0, 1 - since / 520)
      if (flip) c.scale(-1, 1)
      c.drawImage(sprite(team.seat, team.color, pose), -Math.round(width * 0.53), -height, width, height)
      c.restore()
      if (!dying && pos.x >= 0 && pos.x <= 1600) {
        tags.push({ x: pos.x, y: py - height, team, unit, active: isActive && !state.result })
      }
      if (hit > 0 && since >= 0 && since < 690)
        losses.push(() => {
          c.save()
          c.font = '700 35px "Pixelify Sans",monospace'
          c.textAlign = 'center'
          c.lineWidth = 7
          c.strokeStyle = ink
          c.fillStyle = '#ff7e79'
          const top = Math.round(py - height - 60 - since * 0.11)
          c.strokeText('−' + hit, pos.x, top)
          c.fillText('−' + hit, pos.x, top)
          c.restore()
        })
    }
  const labels = layoutLabels(tags)
  for (const { x, y, top, team } of labels) {
    if (y - top > 42) {
      c.fillStyle = ink
      c.fillRect(x - 2, top + 30, 5, y - top - 30)
      c.fillStyle = team.color === 'black' ? 'white' : colors[team.color]
      c.fillRect(x, top + 30, 2, y - top - 31)
    }
  }
  const bob = Math.round(Math.sin(time * 0.006) * 4)
  for (const label of labels) pieceLabel(c, label, bob)
  for (const paint of losses) paint()
}

export function reticle(
  c: Pen,
  camera: Camera,
  unit: Hamster,
  direction: 'left' | 'right',
  angle: number,
  time: number,
  height: number,
) {
  const origin = point(camera, { x: unit.x, y: unit.y - Math.floor(height / 2) })
  const dx = (direction === 'right' ? 1 : -1) * Math.cos((angle * Math.PI) / 180),
    dy = -Math.sin((angle * Math.PI) / 180)
  const desired = Math.max(120, 14 * camera.size)
  const distanceToEdge =
    dx > 0 ? (width - origin.x - 20) / dx : dx < 0 ? (origin.x - 20) / -dx : Infinity
  const length = Math.max(22, Math.min(desired, distanceToEdge))
  for (let i = 0; i < 7; i++) {
    const t = ((i + time * 0.002) % 7) / 7
    const r = length * (0.38 + 0.53 * t)
    const x = Math.round(origin.x + r * dx),
      y = Math.round(origin.y + r * dy)
    c.fillStyle = '#2c142b'
    c.fillRect(x - 4, y - 4, 8, 8)
    c.fillStyle = '#ffe34c'
    c.fillRect(x - 2, y - 2, 5, 5)
  }
  const x = Math.round(origin.x + length * dx),
    y = Math.round(origin.y + length * dy)
  for (let i = 0; i < 4; i++) {
    const xx = Math.round(Math.cos((Math.PI * i) / 2)),
      yy = Math.round(Math.sin((Math.PI * i) / 2))
    c.fillStyle = '#2c142b'
    c.fillRect(x + 12 * xx - (xx ? 7 : 4), y + 12 * yy - (yy ? 7 : 4), xx ? 14 : 8, yy ? 14 : 8)
    c.fillStyle = '#fff06b'
    c.fillRect(x + 12 * xx - (xx ? 5 : 2), y + 12 * yy - (yy ? 5 : 2), xx ? 10 : 4, yy ? 10 : 4)
  }
  c.fillStyle = '#fff5cf'
  c.fillRect(x - 2, y - 2, 4, 4)
}
