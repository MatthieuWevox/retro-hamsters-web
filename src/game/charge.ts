import type { Point } from '../../shared/contract'
import { type Camera, type Focus, width } from './coordinates'
import type { Anchor, Label } from './labels'
import { overviewBounds } from './overview'

type Marker = Label<Anchor & { head: number }>

// Dimensions en pixels de scène. Le texte reste à la même taille en vue globale et en zoom.
export function chargePlacement(
  camera: Camera,
  surface: Uint16Array,
  labels: Marker[],
  target: Point,
  { direction, focus }: { direction: 'left' | 'right'; focus: Focus },
  narrow = false,
) {
  // Sur téléphone, doubler les pixels et resserrer les segments pour tenir au bord du terrain.
  const scale = narrow ? 2 : 1
  const w = (narrow ? 162 : 174) * scale,
    h = 56 * scale
  const active = labels[0]
  const underground = active.head > active.y
  const half = Math.ceil(5.5 * camera.size)
  const body = Math.round(9 * camera.size)
  const center = active.head + Math.round(body / 2)
  const boxes = labels.flatMap(({ x, head, left, top, w, active }) => [
    { left: x - half, right: x + half, top: head, bottom: head + body },
    { left, right: left + w, top: top - (active ? 28 : 0), bottom: top + 32 },
  ])
  if (focus !== 'all') boxes.push(overviewBounds(active.x))
  // Réserver le viseur et les points qui relient le hamster à la cible.
  boxes.push({ left: target.x - 20, right: target.x + 20, top: target.y - 20, bottom: target.y + 20 })
  for (let i = 1; i < 8; i++) {
    const x = active.x + ((target.x - active.x) * i) / 8
    const y = center + ((target.y - center) * i) / 8
    boxes.push({ left: x - 5, right: x + 5, top: y - 5, bottom: y + 5 })
  }
  const gap = Math.max(half, Math.ceil(active.w / 2)) + 12
  const sides = [active.x - gap - w, active.x + gap]
  if (direction === 'left') sides.reverse()
  const middle = Math.max(12, Math.min(width - w - 12, active.x - w / 2))
  const columns = [...sides, middle]
    .filter((left) => left >= 12 && left + w <= width - 12)
    .map((left) => {
      const start = Math.max(0, Math.floor((left - camera.dx) / camera.size))
      const end = Math.min(surface.length, Math.ceil((left + w - camera.dx) / camera.size))
      let ground = 630
      if (!underground) {
        for (let x = start; x < end; x++) ground = Math.min(ground, camera.dy + surface[x] * camera.size)
      }
      const avoid = boxes.filter((box) => left < box.right + 8 && left + w > box.left - 8)
      return { left, ground, avoid }
    })
  // Dans le terrier, rester à hauteur du hamster. À l'air libre, préserver le relief.
  const start = Math.min(630 - h, center - h / 2)
  let alternate
  for (let top = start; top >= 128; top -= 6) {
    for (const { left, ground, avoid } of columns) {
      if (top + h > ground - 6) continue
      if (avoid.some((box) => top < box.bottom + 8 && top + h > box.top - 8)) continue
      const position = { left, top, w, h, scale }
      // Sur les cartes denses, rester au-dessus de l'acteur plutôt que d'un voisin.
      if (left === middle || top + h > active.top + 20) return position
      alternate ??= position
    }
  }
  // Une crête très haute et dense peut occuper tout l’espace au-dessus de l'acteur.
  return alternate ?? { left: middle, top: Math.min(630 - h, active.head + body + 12), w, h, scale }
}

const colors = [
  '#38f1ac',
  '#47f680',
  '#8cf55a',
  '#bdf052',
  '#f5e54a',
  '#ffd53e',
  '#ffad31',
  '#ff852f',
  '#ff5247',
  '#ff345e',
]

export function chargeMeter(
  c: CanvasRenderingContext2D,
  position: ReturnType<typeof chargePlacement>,
  value: number,
  maximum: number,
) {
  const level = Math.min(1, Math.max(0, value / maximum))
  const accent = colors[Math.min(9, Math.floor(level * 10))]
  c.save()
  c.translate(position.left, position.top)
  const { scale } = position
  c.scale(scale, scale)
  const w = position.w / scale,
    h = position.h / scale
  function rect(color: string, x: number, y: number, width: number, height: number) {
    c.fillStyle = color
    c.fillRect(x, y, width, height)
  }
  // Boîtier biseauté et barres lumineuses du vumètre.
  rect('#10091f', 0, 6, w, h - 12)
  rect('#10091f', 6, 0, w - 12, h)
  rect(accent, 3, 7, w - 6, h - 16)
  rect(accent, 7, 3, w - 14, h - 8)
  rect('#25173e', 6, 9, w - 12, h - 20)
  rect('#25173e', 9, 6, w - 18, h - 14)
  rect('#483466', 9, 6, w - 18, 3)
  rect('#120c27', 9, h - 12, w - 18, 4)
  const segment = scale === 2 ? 6 : 7
  for (let i = 0; i < 10; i++) {
    const x = 12 + i * (segment + 2),
      y = Math.round(35 - i * 2.5)
    rect('#57446f', x, y, segment, 42 - y)
    const lit = Math.round(segment * Math.min(1, Math.max(0, level * 10 - i)))
    rect(colors[i], x, y, lit, 42 - y)
    rect('#fffee4', x, y, lit, 2)
    rect('#16042f42', x, 39, lit, 3)
  }
  // Éclair pixelisé.
  rect('#fffbc4', 20, 11, 8, 3)
  rect('#ffdf43', 17, 14, 9, 4)
  rect('#ffdf43', 14, 18, 16, 3)
  rect('#ffb137', 20, 21, 7, 4)
  rect('#ffb137', 17, 25, 6, 3)
  rect('#ffb137', 15, 28, 4, 2)
  c.textAlign = 'center'
  c.font = '600 23px "IBM Plex Mono", monospace'
  c.fillStyle = level === 1 ? '#fff29f' : '#fff8e4'
  c.fillText(maximum === 100 ? value + '%' : String(value), w - 40, 35)
  c.restore()
}
