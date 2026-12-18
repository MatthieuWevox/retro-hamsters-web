import type { ActionReport, FxEvent, Physics, Point, State, Terrain } from '../../shared/contract'
import { point, type Camera, type Geometry } from './coordinates'
import { solid } from './ground'
import { item } from './items'

export type Flight = {
  physics?: Physics
  previous: State
  action: ActionReport
  start: number
  fx?: FxEvent
  hit: boolean
  overview?: Camera
  contacts?: ReturnType<typeof contacts>
  chips?: Point[]
}
type Pen = CanvasRenderingContext2D

// Prélever les copeaux dans les cellules réellement retirées à la détonation.
export function grenadeChips(before: Terrain, after: Terrain, rows: number[]) {
  const chips: Point[] = []
  for (const y of rows) {
    const removed: Point[] = []
    for (const [start, length] of before.rows[y]) {
      for (let x = start; x < start + length; x++) {
        if (!solid(after, { x, y })) removed.push({ x, y })
      }
    }
    if (removed.length) chips.push(removed[(y * 17) % removed.length])
  }
  return chips
}

// Le serveur fournit les points de contact. Ne pas déduire une trajectoire
// du vent ou d'un changement de direction des échantillons arrondis.
export function contacts(terrain: Terrain, fx: FxEvent) {
  const hits: { position: Point; ms: number; heard: boolean }[] = []
  for (let i = 1; i < fx.points.length - 1; i++) {
    const position = fx.points[i]
    if (solid(terrain, position)) {
      hits.push({ position, ms: (i * fx.durationMs) / (fx.points.length - 1), heard: false })
    }
  }
  return hits
}

export function sample(fx: FxEvent, progress: number) {
  const cursor = Math.max(0, Math.min(1, progress)) * (fx.points.length - 1)
  const index = Math.floor(cursor)
  const here = fx.points[index],
    next = fx.points[index + 1] ?? here
  return {
    x: here.x + (next.x - here.x) * (cursor - index),
    y: here.y + (next.y - here.y) * (cursor - index),
  }
}

export function trajectory(c: Pen, camera: Camera, flight: Flight, time: number) {
  const fx = flight.fx
  if (!fx || flight.action.kind === 'jump') return
  const progress = (time - flight.start) / fx.durationMs
  if (progress < 0 || progress >= 1) return
  const end = progress * (fx.points.length - 1)
  const rocket = flight.action.kind === 'rocket'
  const grenade = flight.action.kind === 'grenade'
  const start = Math.max(0, Math.floor(end) - (rocket || grenade ? 15 : 30))
  for (let i = start; i <= end; i++) {
    const p = point(camera, fx.points[i])
    const fade = (i - start + 1) / (end - start + 1)
    c.globalAlpha = fade * 0.9
    c.fillStyle = rocket ? '#ff8b38' : grenade ? '#b7ff7f' : '#fbe76a'
    c.fillRect(p.x - 3, p.y - 3, 6, 6)
    if (rocket) {
      const size = Math.round((1 - fade) * 10 + 3)
      c.fillStyle = '#ffddc3'
      c.fillRect(p.x - size / 2, p.y - 7 * (1 - fade), size, size)
    }
  }
  c.globalAlpha = 1
  const index = Math.floor(end)
  const position = sample(fx, progress)
  const p = point(camera, position)
  if (grenade) {
    for (const contact of flight.contacts ?? []) {
      const t = (time - flight.start - contact.ms) / 160
      if (t < 0 || t >= 1) continue
      const origin = point(camera, contact.position)
      c.globalAlpha = 1 - t
      c.fillStyle = '#fffbae'
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        const distance = 10 + t * 32
        c.fillRect(
          origin.x + Math.round(Math.cos(a) * distance) - 3,
          origin.y + Math.round(Math.sin(a) * distance) - 3,
          6,
          6,
        )
      }
    }
    c.globalAlpha = 1
    const spin = (position.x - fx.points[0].x) * 0.45
    item(c, 'grenade', p.x, p.y - 7, 2, spin)
    if (!flight.action.impact && (!flight.physics || fx.durationMs === flight.physics.fuseMs))
      fuseBadge(
        c,
        fusePosition(camera, p, flight.previous.players),
        fx.durationMs * (1 - progress),
        fx.durationMs,
      )
    return
  }
  if (rocket) {
    const tail = fx.points[Math.max(0, index - 2)]
    const nose = fx.points[Math.min(fx.points.length - 1, index + 3)]
    c.save()
    c.translate(p.x, p.y)
    // Seize angles pour conserver le trait pixel et éviter le tremblement d'un échantillon à l'autre.
    const angle = Math.atan2(nose.y - tail.y, nose.x - tail.x)
    c.rotate((Math.round((angle * 8) / Math.PI) * Math.PI) / 8)
    const flare = Math.floor(time / 55) % 2 ? 10 : 16
    c.fillStyle = '#ff7426'
    c.fillRect(-14 - flare, -4, flare + 6, 8)
    c.fillStyle = '#fff57b'
    c.fillRect(-10 - flare, -2, flare, 4)
    c.fillStyle = '#170e30'
    c.fillRect(-15, -12, 9, 24)
    c.fillRect(-12, -9, 22, 18)
    c.fillRect(10, -6, 6, 12)
    c.fillRect(16, -3, 3, 6)
    c.fillStyle = '#fe415b'
    c.fillRect(-12, -9, 4, 18)
    c.fillRect(5, -6, 5, 12)
    c.fillRect(10, -3, 6, 6)
    c.fillStyle = '#af9ade'
    c.fillRect(-8, -6, 13, 12)
    c.fillStyle = '#fff9e8'
    c.fillRect(-8, -6, 13, 7)
    c.fillRect(5, -4, 5, 2)
    c.restore()
    return
  }
  c.fillStyle = '#ff5a27'
  c.fillRect(p.x - 6, p.y - 6, 13, 13)
  c.fillStyle = '#fffb8c'
  c.fillRect(p.x - 4, p.y - 4, 9, 9)
  c.fillRect(p.x - 1, p.y - 9, 3, 18)
  c.fillRect(p.x - 9, p.y - 1, 18, 3)
}

// Garder le décompte à côté du projectile, même au repos ou au bord du cadre.
export function fusePosition(camera: Camera, p: Point, players: Geometry['players']) {
  const y = Math.max(104, Math.min(688, p.y - 56))
  const gap = 5 * camera.size + 7
  const boxes = players
    .flatMap((team) => team.hamsters.filter((h) => h.hp).map((h) => point(camera, h)))
    .filter((h) => h.y >= y - 8 && h.y <= y + 50 + 9 * camera.size)
  const candidates = [p.x + 28, p.x - 128, p.x + gap, p.x - gap - 100]
  const x = candidates.find(
    (x) => x >= 12 && x <= 1488 && boxes.every((h) => x + 100 < h.x - gap || x > h.x + gap),
  )
  return { x: x ?? Math.max(12, Math.min(1488, p.x < 800 ? p.x + 28 : p.x - 128)), y }
}

function fuseBadge(c: Pen, { x, y }: Point, remaining: number, duration: number) {
  const urgent = remaining <= 1000
  const color = urgent ? '#ff687e' : '#b4ff51'
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.fillStyle = '#160f2d'
  c.fillRect(-3, 0, 106, 42)
  c.fillRect(0, -3, 100, 48)
  c.fillStyle = color
  c.fillRect(3, 36, Math.ceil((94 * remaining) / duration), 5)
  c.font = '600 25px "IBM Plex Mono",monospace'
  c.textAlign = 'center'
  c.fillText((Math.ceil(remaining / 100) / 10).toFixed(1).replace('.', ',') + ' s', 50, 27)
  c.restore()
}

function wave(c: Pen, radius: number, progress: number, grenade: boolean) {
  if (!radius || progress >= 1.6) return
  const r = radius * Math.min(1, progress)
  const count = Math.max(16, Math.ceil((Math.PI * r) / 2))
  c.save()
  c.globalAlpha = Math.min(1, (1.6 - progress) / 0.7)
  for (let i = 0; i < count; i++) {
    const angle = (i * 2 * Math.PI) / count
    const x = Math.cos(angle),
      y = Math.sin(angle)
    c.fillStyle = grenade ? '#72ffc4' : '#ffad52'
    c.fillRect(Math.round(r * x) - 3, Math.round(r * y) - 3, 7, 7)
    if (i % 5 !== 0) {
      c.fillStyle = '#fffbc2'
      c.fillRect(Math.round((r + 4) * x) - 2, Math.round((r + 4) * y) - 2, 4, 4)
    }
  }
  c.restore()
}

// Garder un petit flash de contact même si le serveur désactive la poussée.
export function rocketFlash(damageRadius: number, waveRadius?: number) {
  const maximum = damageRadius * 0.6
  return waveRadius === undefined ? maximum : Math.min(maximum, Math.max(4, waveRadius * 0.75))
}

export function burst(c: Pen, camera: Camera, flight: Flight, elapsed: number) {
  const { action } = flight
  if (!action.impact || elapsed < 0 || elapsed > 650) return
  const origin = point(camera, action.impact)
  const { kind } = action
  const grenade = kind === 'grenade'
  const explosive = kind === 'rocket' || grenade
  const { rules } = flight.previous
  const cells =
    kind === 'rocket'
      ? rocketFlash(rules.rocket.radius, flight.physics?.rocket.waveRadius)
      : grenade
        ? rules.grenade.radius * 0.6
        : 4
  const radius = camera.size * cells
  const t = elapsed / 650
  const count = explosive ? 45 : 16
  if (flight.chips && t < 0.8) {
    const progress = t / 0.8
    c.save()
    c.globalAlpha = 1 - progress ** 3
    for (const [i, chip] of flight.chips.entries()) {
      const start = point(camera, chip)
      const side = Math.sign(chip.x - action.impact.x) || (i % 2 ? 1 : -1)
      const x = Math.round(start.x + side * camera.size * (4 + (i % 6)) * progress)
      const y = Math.round(start.y + camera.size * progress * (38 * progress - 34 - (i % 5) * 3))
      c.fillStyle = '#612547'
      c.fillRect(x - 2, y - 2, 13, 10)
      c.fillStyle = i % 2 ? '#ffae45' : '#f66c38'
      c.fillRect(x, y, 9, 5)
    }
    c.restore()
  }
  c.save()
  c.translate(origin.x, origin.y)
  if (t < 0.35) {
    const r = radius * (0.3 + 1.55 * t)
    c.fillStyle = grenade ? '#a4ff48' : '#ff8d2a'
    c.beginPath()
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      const d = (i % 2 ? 0.54 : 1) * r
      c.lineTo(Math.round(d * Math.cos(a)), Math.round(d * Math.sin(a)))
    }
    c.fill()
    c.fillStyle = '#fff9a2'
    c.fillRect(-r * 0.5, -r * 0.25, r, r * 0.5)
    c.fillRect(-r * 0.25, -r * 0.5, r * 0.5, r)
  }
  if (explosive && flight.physics)
    wave(c, flight.physics[kind].waveRadius * camera.size, elapsed / flight.physics.waveMs, grenade)
  c.globalAlpha = 1 - t * t
  const sparks = grenade
    ? ['#fffef8', '#ffed45', '#b4ff51', '#3ff1bc', '#ffc95d']
    : ['#ffffff', '#ffcf22', '#ff733c', '#ff4261', '#ffd58c']
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39
    const speed = radius * (1 + ((i * 73) % 17) / 7)
    const x = Math.round(Math.cos(angle) * speed * t)
    const y = Math.round(Math.sin(angle) * speed * t + radius * (t * t * 2 - 1.3 * t))
    const size = Math.round(3 + (1 - t) * (i % 8))
    c.fillStyle = sparks[i % sparks.length]
    c.fillRect(x, y, size, size)
  }
  c.restore()
}

export function stars(c: Pen, time: number) {
  for (let i = 0; i < 16; i++) {
    const x = 667 + ((i * 79) % 287)
    const y = 114 + ((i * 41) % 186)
    const glow = Math.sin(i * 9.15 + time * 0.002)
    if (glow < 0.35) continue
    c.globalAlpha = glow * 0.92
    c.fillStyle = '#fff8bf'
    const d = glow > 0.95 ? 5 : 2
    c.fillRect(x - d, y, 2 * d + 2, 2)
    c.fillRect(x, y - d, 2, 2 * d + 2)
  }
  c.globalAlpha = 1
}

export function confetti(c: Pen, time: number) {
  for (let i = 0; i < 105; i++) {
    const x = (i * 127 + Math.sin(i + time * 0.004) * 26 + 1600) % 1600
    const y = ((time * (0.05 + (i % 11) * 0.006) + i * 63) % 940) - 20
    c.fillStyle = ['#ffbe29', '#39f9cd', '#fb5c8c', '#ad7cfa'][i % 4]
    c.fillRect(Math.floor(x), Math.floor(y), Math.round(7 + Math.sin(i + time * 0.01) * 5), 7)
  }
}
