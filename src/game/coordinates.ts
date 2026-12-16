import type { Hamster, Point, Terrain, Turn } from '../../shared/contract'

export type Geometry = {
  terrain: Pick<Terrain, 'width' | 'height'> | null
  players: { seat: number; hamsters: Hamster[] }[]
  rules: { height: number }
  turn: Pick<Turn, 'seat' | 'hamster'> | null
}

export type Focus = 'all' | 'active' | { seat: number; hamster: number }
export const width = 1600,
  height = 900
export function selected(state: Geometry, focus: Exclude<Focus, 'all'> = 'active') {
  const target = focus === 'active' ? state.turn! : focus
  return state.players
    .find((p) => p.seat === target.seat)
    ?.hamsters.find((h) => h.number === target.hamster)
}

export function viewport(state: Geometry, focus: Focus, jump: readonly Point[] = []) {
  const { terrain } = state
  const subject = selected(state, focus === 'all' ? 'active' : focus) ?? selected(state)!
  const global = width / terrain!.width
  if (focus === 'all') {
    // Réserver la place des étiquettes en haut et des commandes en bas, même après plusieurs cratères.
    const live = [...state.players.flatMap((p) => p.hamsters.filter((h) => h.hp)), ...jump]
    const bottom = Math.max(0, ...live.map((h) => h.y + 1))
    const top = Math.min(terrain!.height, ...live.map((h) => h.y - state.rules.height))
    const available = height * 0.7 - 180
    const size = Math.min(global, available / Math.max(1, bottom - top))
    return {
      size,
      dx: Math.round((width - terrain!.width * size) / 2),
      dy: Math.round(Math.max(180 - top * size, Math.min(0, height * 0.7 - bottom * size))),
    }
  }
  const size = Math.max(14, global)
  const dx = Math.round(
    Math.min(0, Math.max(width - terrain!.width * size, width / 2 - (subject.x + 0.5) * size)),
  )
  const dy = Math.round(Math.min(0, height * 0.5 - (subject.y + 1) * size))
  return { size, dx, dy }
}
export type Camera = ReturnType<typeof viewport>

// Garder le trajet à l’écran en mode centré. Pendant un saut les échantillons
// désignent les pieds, il faut aussi réserver la place du corps et du cartouche.
export function shotViewport(state: Geometry, points: readonly Point[], jumping = false): Camera {
  const original = viewport(state, 'active')
  if (!points.length) return original
  const bodyHeight = jumping ? state.rules.height + 0.5 : 0
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const p of points) {
    left = Math.min(left, p.x + 0.5)
    right = Math.max(right, p.x + 0.5)
    top = Math.min(top, p.y + 0.5 - bodyHeight)
    bottom = Math.max(bottom, p.y + 0.5)
  }
  const size = Math.min(
    original.size,
    (width - 160) / Math.max(1, right - left),
    400 / Math.max(1, bottom - top),
  )
  // Ne pas faire bouger la caméra lors d'un tir court. Retenir la translation minimale.
  const origin = point(original, points[0])
  const preferredX = origin.x - (points[0].x + 0.5) * size
  const preferredY = origin.y - (points[0].y + 0.5) * size
  const dx = Math.max(80 - left * size, Math.min(preferredX, width - 80 - right * size))
  const dy = Math.max(185 - top * size, Math.min(preferredY, 585 - bottom * size))
  return { size, dx: Math.round(dx), dy: Math.round(dy) }
}

export function point(camera: Camera, p: Point) {
  return {
    x: Math.round(camera.dx + (p.x + 0.5) * camera.size),
    y: Math.round(camera.dy + (p.y + 0.5) * camera.size),
  }
}
export function aimAt(
  state: Geometry,
  focus: Focus,
  x: number,
  y: number,
  camera = viewport(state, focus),
) {
  const hamster = selected(state)!
  const origin = point(camera, { x: hamster.x, y: hamster.y - Math.floor(state.rules.height / 2) })
  const angle = Math.round((Math.atan2(origin.y - y, Math.abs(x - origin.x)) * 180) / Math.PI)
  return { direction: x >= origin.x ? ('right' as const) : ('left' as const), angle }
}

export function numberOf(hamster: Hamster, seat: number) {
  return seat * 10 + hamster.number
}

// Interpoler seulement la caméra. Le clic est toujours projeté depuis la vue effectivement affichée.
export class TrackingCamera {
  private start = 0
  private from?: Camera
  private target?: Camera
  current?: Camera

  frame(target: Camera, time: number, motion: boolean) {
    if (!this.current || !this.target || !motion) {
      this.from = undefined
      return (this.current = this.target = target)
    }
    if (
      this.target.dx !== target.dx ||
      this.target.dy !== target.dy ||
      this.target.size !== target.size
    ) {
      this.from = this.current
      this.start = time
      this.target = target
    }
    if (!this.from) return (this.current = this.target)
    const t = Math.min(1, (time - this.start) / 225)
    if (t >= 1) {
      this.from = undefined
      return (this.current = this.target)
    }
    const p = t * t * (3 - 2 * t)
    const interpolate = (key: keyof Camera) => this.from![key] + (target[key] - this.from![key]) * p
    return (this.current = {
      size: interpolate('size'),
      dx: Math.round(interpolate('dx')),
      dy: Math.round(interpolate('dy')),
    })
  }
}
