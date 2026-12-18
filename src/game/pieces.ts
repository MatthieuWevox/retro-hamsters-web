import type { Hamster, Player, State } from '../../shared/contract'
import { colors, sprite, type Pose } from '../art/hamster'
import { numberOf, point, type Camera, type Focus, width } from './coordinates'
import { layoutLabels, type Anchor, type Label } from './labels'
import { sample, type Flight } from './effects'
import { item } from './items'
import { knockback } from './knockback'
import { chargeMeter, chargePlacement } from './charge'

type Pen = CanvasRenderingContext2D
const ink = '#150c2c'

export interface AimView {
  direction: 'left' | 'right'
  angle: number
  canAim: boolean
  weapon: keyof Player['inventory']
  focus: Focus
  charge?: number
}

type Tag = Anchor & { team: Player; unit: Hamster; head: number }

function pieceLabel(c: Pen, label: Label<Tag>, bob: number) {
  const { team, unit: h, active, tight, w, left, top } = label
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
    const x = Math.round(left + w / 2)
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

function dust(c: Pen, camera: Camera, unit: Hamster, age: number) {
  if (age < 0 || age > 170) return
  const feet = point(camera, { x: unit.x, y: unit.y + 0.5 })
  const t = age / 170
  for (let i = 0; i < 10; i++) {
    const dx = (i % 2 ? 1 : -1) * (2 + (3 + i * 0.4) * t)
    const dy = (1 + (i % 4)) * t * (t - 1) * 3
    c.fillStyle = i % 3 === 0 ? '#ff8b38' : '#ffe992'
    const size = Math.round((1 - t) * (3 + (i % 6)))
    c.fillRect(feet.x + Math.round(dx * camera.size), feet.y + Math.round(dy * camera.size), size, size)
  }
}

export function drawPieces(
  c: Pen,
  camera: Camera,
  state: State,
  time: number,
  flight: Flight | undefined,
  aim: AimView,
  surface: Uint16Array,
  narrow: boolean,
) {
  const { size } = camera
  const width = Math.round(10 * size)
  const height = Math.round(9 * size)

  const duration = flight?.fx?.durationMs ?? 0
  const since = flight ? time - flight.start - duration : Infinity
  const report = flight?.action
  const aiming = aim.canAim && since >= 0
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
      let flip = isActive ? aim.direction === 'left' : unit.x > state.terrain!.width / 2
      let bounce = 0
      let damageAge = since
      let tagUnit = unit
      if (isActive && flight?.fx && since < 0) {
        const { points } = flight.fx
        const departure = points.find((p) => p.x !== points[0].x)
        if (departure) flip = departure.x < points[0].x
      }
      if (flight && before) {
        const fall = report?.falls.find((f) => f.seat === team.seat && f.hamster === unit.number)
        if (isActive && report?.kind === 'jump') {
          if (flight.fx && since < 0) {
            const progress = 1 + since / duration
            const feet = sample(flight.fx, progress)
            x = feet.x
            y = feet.y + 0.5
            pose = progress < 0.5 ? 'leap' : 'jump'
            dust(c, camera, before, since + duration)
          } else if (since < 170) {
            // Une arrivée sans effet facultatif ne rejoue jamais la chute.
            if (since < 100) pose = 'land'
            dust(c, camera, unit, since)
          }
        } else if (report?.kind === 'move' && before.x !== unit.x && since < 225) {
          const t = Math.max(0, since / 225)
          flip = unit.x < before.x
          x = before.x + (unit.x - before.x) * t
          y = before.y + 0.5 + (unit.y - before.y) * (fall ? t * t : t)
          bounce = Math.sin(t * Math.PI) * size * 0.62
          pose = t < 0.5 ? 'stride' : 'step'
        } else if (
          since >= 0 &&
          report?.impact &&
          (report.kind === 'rocket' || report.kind === 'grenade' || report.kind === 'pistol') &&
          (hit || fall || before.x !== unit.x || before.y !== unit.y)
        ) {
          const motion = knockback(
            before,
            unit,
            fall,
            since,
            report.impact,
            report.kind,
            flight.physics,
            state.terrain!,
            state.rules.height,
          )
          x = motion.x
          y = motion.y + 0.5
          if (since < motion.delay) tagUnit = before
          damageAge = since - motion.delay
          if (since < motion.landing && damageAge >= 0) pose = hit ? 'hurt' : 'jump'
          else if (unit.hp && (fall || before.x !== unit.x))
            dust(c, camera, unit, since - motion.landing)
        } else if (fall && since >= 0 && since < 340) {
          y = fall.from.y + 0.5 + (unit.y - fall.from.y) * (since / 340) ** 2
          pose = 'jump'
        }
        if (isActive && report?.kind !== 'jump' && since + duration < 180 && duration && since < 0) {
          x += Math.sin((Math.PI * (since + duration)) / 180) * (flip ? 0.8 : -0.8)
          pose = 'chew'
        }
        if (hit && damageAge >= 0 && damageAge < 260) {
          pose = 'hurt'
          if (!report?.impact) bounce += Math.sin((damageAge / 260) * Math.PI) * size
        }
      }
      if (state.result?.kind === 'winner' && state.result.seat === team.seat) {
        pose = 'win'
        bounce = Math.max(0, Math.sin(time * 0.008) * size * 2)
      }
      const pos = point(camera, { x, y })
      if (pos.x < -width || pos.x > 1600 + width) continue
      const py = pos.y - Math.round(bounce)
      const roof = Math.round(camera.dy + surface[Math.round(x)] * size)
      const underground = roof < py - height
      if (pose !== 'leap' && pose !== 'jump') {
        c.fillStyle = '#130b2ca0'
        c.fillRect(pos.x - Math.round(size * 3.4), pos.y - 2, Math.round(size * 6.8), 5)
      }
      c.save()
      c.translate(pos.x, py)
      if (dying) c.globalAlpha = Math.max(0, 1 - since / 520)
      if (flip) c.scale(-1, 1)
      c.drawImage(sprite(team.seat, team.color, pose), -Math.round(width * 0.53), -height, width, height)
      if (aiming && isActive) {
        const tilt = aim.weapon === 'grenade' ? 0 : (-aim.angle * Math.PI) / 180
        const reach = underground ? 2.2 + 0.9 * Math.abs(Math.sin(tilt)) : 3.6
        item(c, aim.weapon, size * reach, -size * 2.4, size * 0.2, tilt)
      }
      c.restore()
      if (!dying && pos.x >= 0 && pos.x <= 1600) {
        // Garder le tag au-dessus du toit pour montrer sa faible épaisseur et
        // laisser l'intégralité du hamster visible dans une petite cavité.
        const head = py - height
        tags.push({
          x: pos.x,
          y: Math.min(roof, head),
          head,
          team,
          unit: tagUnit,
          active: isActive && !state.result,
        })
      }
      if (hit > 0 && damageAge >= 0 && damageAge < 690)
        losses.push(() => {
          c.save()
          c.font = '700 35px "Pixelify Sans",monospace'
          c.textAlign = 'center'
          c.lineWidth = 7
          c.strokeStyle = ink
          c.fillStyle = '#ff7e79'
          const top = Math.round(py - height - 60 - damageAge * 0.11)
          c.strokeText('−' + hit, pos.x, top)
          c.fillText('−' + hit, pos.x, top)
          c.restore()
        })
    }
  const labels = layoutLabels(tags, height)
  for (const { x, head, top, team, left, w } of labels) {
    const color = team.color === 'black' ? 'white' : colors[team.color]
    if (x < left || x > left + w) {
      const side = x < left ? 1 : -1
      const edge = x < left ? left + 6 : left + w - 6
      const end = head + Math.round(height * 0.3)
      c.fillStyle = ink
      c.fillRect(edge - 2, top + 30, 5, end - top - 27)
      c.fillRect(edge, end - 2, -side * 22, 5)
      c.fillStyle = color
      c.fillRect(edge, top + 30, 2, end - top - 28)
      c.fillRect(edge, end, -side * 20, 2)
    } else if (head - top > 42) {
      c.fillStyle = ink
      c.fillRect(x - 2, top + 30, 5, head - top - 30)
      c.fillStyle = color
      c.fillRect(x, top + 30, 2, head - top - 31)
    }
  }
  const target =
    aiming && labels[0]?.active && reticle(c, camera, labels[0], aim, time, state.rules.height)
  const bob = Math.round(Math.sin(time * 0.006) * 4)
  for (const label of labels) pieceLabel(c, label, bob)
  for (const paint of losses) paint()
  if (target && aim.charge !== undefined && aim.weapon !== 'pistol') {
    const position = chargePlacement(camera, surface, labels, target, aim, narrow)
    chargeMeter(c, position, aim.charge, state.rules[aim.weapon].maxPower)
    return aim.charge
  }
}

function reticle(
  c: Pen,
  camera: Camera,
  { unit, left, top, w }: Label<Tag>,
  { direction, angle }: AimView,
  time: number,
  height: number,
) {
  const origin = point(camera, { x: unit.x, y: unit.y - Math.floor(height / 2) })
  const dx = (direction === 'right' ? 1 : -1) * Math.cos((angle * Math.PI) / 180),
    dy = -Math.sin((angle * Math.PI) / 180)
  let desired = Math.max(120, 14 * camera.size)
  // Lors d'une visée vers le plafond, le viseur doit dépasser le cartouche et sa flèche.
  const endX = origin.x + desired * dx
  if (dy < 0 && endX > left - 20 && endX < left + w + 20 && origin.y + desired * dy < top + 50) {
    desired = Math.max(desired, (origin.y - top + 52) / -dy)
  }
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
  return { x, y }
}
