import { width } from './coordinates'

export type Anchor = { x: number; y: number; active: boolean; head?: number }
export type Label<T extends Anchor> = T & { top: number; left: number; w: number; tight: boolean }

// Conserver le repère actif au premier plan et décaler seulement les voisins qui le touchent.
export function layoutLabels<T extends Anchor>(items: T[], bodyHeight = 0): Label<T>[] {
  const labels: Label<T>[] = []
  const half = Math.ceil(bodyHeight * 0.53)
  for (const item of [...items].sort((a, b) => Number(b.active) - Number(a.active) || a.x - b.x)) {
    const tight = items.some(
      (p) => p !== item && Math.abs(p.x - item.x) < 118 && Math.abs(p.y - item.y) < 72,
    )
    const w = tight ? 55 : 106
    let left = Math.round(Math.max(4, Math.min(width - w - 4, item.x - w / 2)))
    let top = Math.round(item.y - 40)
    const coversBody = (edge: number) =>
      items.some(
        (p) =>
          p !== item &&
          p.head !== undefined &&
          p.x + half > edge &&
          p.x - half < edge + w &&
          p.head < top + 36 &&
          p.head + bodyHeight > top - (item.active ? 26 : 4),
      )
    for (;;) {
      // Un visiteur sur le toit ou un hamster en plein saut peut se trouver
      // exactement derrière le cartouche. Préférer alors une étiquette latérale.
      if (coversBody(left)) {
        const side = [item.x + half + 8, item.x - half - w - 8].find(
          (edge) => edge >= 4 && edge + w <= width - 4 && !coversBody(edge),
        )
        if (side === undefined) {
          top -= 40
          continue
        }
        left = side
      }
      const other = labels.find(
        (p) =>
          p.left + p.w + 8 > left &&
          left + w + 8 > p.left &&
          p.top + 40 > top &&
          top + 40 > p.top - (p.active ? 25 : 0),
      )
      if (!other) break
      top = other.top - 40 - (other.active ? 25 : 0)
    }
    labels.push({ ...item, top, left, w, tight })
  }
  return labels
}
