import type { ActionReport, FxEvent, State } from '../../shared/contract'
import { point, type Camera } from './coordinates'

export type Flight = {
  previous: State
  action: ActionReport
  start: number
  fx?: FxEvent
  hit: boolean
  overview?: Camera
}
type Pen = CanvasRenderingContext2D

export function trajectory(c: Pen, camera: Camera, flight: Flight, time: number) {
  const fx = flight.fx
  if (!fx) return
  const progress = (time - flight.start) / fx.durationMs
  if (progress < 0 || progress >= 1) return
  const end = progress * (fx.points.length - 1)
  const rocket = flight.action.kind === 'rocket'
  const start = Math.max(0, Math.floor(end) - (rocket ? 15 : 30))
  for (let i = start; i <= end; i++) {
    const p = point(camera, fx.points[i])
    const fade = (i - start + 1) / (end - start + 1)
    c.globalAlpha = fade * 0.9
    c.fillStyle = rocket ? '#ff8b38' : '#fbe76a'
    c.fillRect(p.x - 3, p.y - 3, 6, 6)
    if (rocket) {
      const size = Math.round((1 - fade) * 10 + 3)
      c.fillStyle = '#ffddc3'
      c.fillRect(p.x - size / 2, p.y - 7 * (1 - fade), size, size)
    }
  }
  c.globalAlpha = 1
  const index = Math.floor(end)
  const here = fx.points[index],
    next = fx.points[index + 1] ?? here
  const p = point(camera, {
    x: here.x + (next.x - here.x) * (end - index),
    y: here.y + (next.y - here.y) * (end - index),
  })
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

export function burst(c: Pen, camera: Camera, flight: Flight, elapsed: number) {
  const { action } = flight
  if (!action.impact || elapsed < 0 || elapsed > 650) return
  const origin = point(camera, action.impact)
  const rocket = action.kind === 'rocket'
  const radius = camera.size * (rocket ? 10 : 4)
  const t = elapsed / 650
  const count = rocket ? 45 : 16
  c.save()
  c.translate(origin.x, origin.y)
  if (t < 0.35) {
    const r = radius * (0.35 + 2 * t)
    c.fillStyle = '#ff8d2a'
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
  c.globalAlpha = 1 - t * t
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39
    const speed = radius * (1 + ((i * 73) % 17) / 7)
    const x = Math.round(Math.cos(angle) * speed * t)
    const y = Math.round(Math.sin(angle) * speed * t + radius * (t * t * 2 - 1.3 * t))
    const size = Math.round(3 + (1 - t) * (i % 8))
    c.fillStyle = ['#ffffff', '#ffcf22', '#ff733c', '#ff4261', '#ffd58c'][i % 5]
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
