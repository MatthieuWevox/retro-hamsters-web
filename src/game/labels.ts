import { width } from './coordinates'

export type Anchor = { x: number; y: number; active: boolean }
export type Label<T extends Anchor> = T & { top: number; left: number; w: number; tight: boolean }

// Conserver le repère actif au premier plan et décaler seulement les voisins qui le touchent.
export function layoutLabels<T extends Anchor>(items: T[]): Label<T>[] {
  const labels: Label<T>[] = []
  for (const item of [...items].sort((a, b) => Number(b.active) - Number(a.active) || a.x - b.x)) {
    const tight = items.some(
      (p) => p !== item && Math.abs(p.x - item.x) < 118 && Math.abs(p.y - item.y) < 72,
    )
    const w = tight ? 55 : 106
    const left = Math.round(Math.max(4, Math.min(width - w - 4, item.x - w / 2)))
    let top = Math.round(item.y - 40)
    for (;;) {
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
