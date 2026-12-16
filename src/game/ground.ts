import type { Point, Terrain } from '../../shared/contract'

const cell = 5
const ink = '#170f2e'

export function solid(terrain: Terrain, { x, y }: Point) {
  return terrain.rows[y]?.some(([start, n]) => x >= start && x < start + n) ?? false
}

// Sonder les deux rebords au-delà du cratère, juste au-dessus d'une marche.
// Au bord de la carte, seul un saut vers l'intérieur peut sortir du puits.
export function pitExit(terrain: Terrain, { x, y }: Point, climb: number, crater: number) {
  const left = x - crater - 1
  const right = x + crater + 1
  if (left >= 0 && !solid(terrain, { x: left, y: y - climb })) return null
  if (right < terrain.width && !solid(terrain, { x: right, y: y - climb })) return null
  if (left < 0) return 'right'
  if (right >= terrain.width) return 'left'
  return 'either'
}

function randomStream(seed: number) {
  return (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * max)
  }
}
function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

// Un circuit imprimé enfoui sous le bureau. La texture décorative reste en place quand le masque change.
function circuit(width: number, height: number) {
  const image = canvas(width, height)
  const c = image.getContext('2d')!
  const random = randomStream(width * height)
  const rect = (color: string, x: number, y: number, w = 1, h = 1) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const grad = c.createLinearGradient(0, height * 0.4, 0, height * 0.94)
  grad.addColorStop(0, '#4e2453')
  grad.addColorStop(0.38, '#382053')
  grad.addColorStop(1, '#211537')
  c.fillStyle = grad
  c.fillRect(0, 0, width, height)
  for (let i = 0; i < (width * height) / 22; i++) {
    rect(i % 2 ? '#ffffff0d' : '#12092e42', random(width), random(height), 1 + random(3), 1 + random(2))
  }
  function contact(x: number, y: number, lit: boolean) {
    rect('#251739', x - 3, y - 3, 7, 7)
    rect(lit ? '#35aea2' : '#754070', x - 2, y - 2, 5, 5)
    rect(lit ? '#aaf4b4' : '#b0607c', x - 1, y - 2, 3)
    rect('#2e1b40', x - 1, y - 1, 3, 3)
  }
  for (let y = 6; y < height + 40; y += 40)
    for (let x = -15; x < width; x += 105) {
      const start = x + random(29),
        end = start + 55 + random(40)
      const row = y + random(12)
      const bend = start + 12 + random(35)
      const count = 1 + random(3)
      const dir = random(2) * 2 - 1
      const light = random(5) === 0
      for (let i = 0; i < count; i++) {
        const sy = row + i * 7
        let py = sy
        for (let xx = start + i * 5; xx <= end; xx++) {
          if (xx > bend && xx <= bend + 13) py += dir
          rect('#231534', xx, py, 1, 3)
          rect(light ? '#246078' : '#6d3567', xx, py, 1, 2)
        }
        contact(start + i * 5, sy, light)
        contact(end, py, false)
      }
    }
  function chip(x: number, y: number) {
    for (let i = 0; i < 8; i++) {
      rect('#261534', x + i * 5, y - 5, 4, 34)
      rect('#926489', x + i * 5, y - 4, 3, 32)
      rect('#be8995', x + i * 5, y - 4, 1, 32)
    }
    rect('#180e2f', x - 4, y, 46, 25)
    rect('#4b355d', x - 3, y + 1, 44, 21)
    rect('#272140', x - 2, y + 2, 43, 20)
    rect('#16122c', x + 2, y + 5, 4, 4)
    rect('#64517a', x + 2, y + 5, 3, 1)
    for (let i = 0; i < 4; i++) rect('#49345c', x + 16 + i * 4, y + 11, 3, 4)
    rect('#f8727e', x + 34, y + 15, 3, 2)
  }
  for (let j = 25; j < height; j += 76)
    for (let i = 10; i < width; i += 135 + random(72)) {
      const x = i + random(66),
        y = j + random(39)
      if (random(5) < 2) chip(x, y)
      else {
        for (let n = 0; n < 3; n++) {
          const left = x + n * 14
          rect(ink, left, y, 11, 15)
          rect('#53436f', left + 1, y + 1, 9, 13)
          rect('#251938', left + 2, y + 1, 8, 10)
          rect('#907387', left + 3, y + 2, 5, 5)
          rect('#dccda6', left + 4, y + 3, 4)
        }
      }
      const led = random(2) ? '#ffa14c' : '#24d9b2'
      for (let n = 0; n < 3; n++) {
        rect(ink, x + 65 + 8 * n, y + 8, 7, 5)
        rect(n === 1 ? '#805072' : led, x + 66 + 8 * n, y + 9, 5, 2)
      }
    }
  return image
}

export class GroundArt {
  private pattern: HTMLCanvasElement
  readonly image: HTMLCanvasElement
  readonly surface: Uint16Array
  private last?: Terrain
  private signature?: string
  constructor(terrain: Terrain) {
    const w = terrain.width * cell,
      h = terrain.height * cell
    this.pattern = circuit(w, h)
    this.image = canvas(w, h)
    this.surface = new Uint16Array(terrain.width)
    this.paint(terrain)
  }

  paint(terrain: Terrain) {
    if (terrain === this.last) return
    this.last = terrain
    // Les états complets changent d’identité à chaque mouvement, même lorsque le sol reste intact.
    const signature = JSON.stringify(terrain.rows)
    if (signature === this.signature) return
    this.signature = signature
    const c = this.image.getContext('2d')!
    const { width, height, rows } = terrain
    c.clearRect(0, 0, this.image.width, this.image.height)
    c.drawImage(this.pattern, 0, 0)
    const mask = new Path2D()
    const cells = new Uint8Array(width * height)
    for (let y = 0; y < height; y++)
      for (const [x, count] of rows[y]) {
        cells.fill(1, y * width + x, y * width + x + count)
        mask.rect(x * cell, y * cell, count * cell, cell)
      }
    c.save()
    c.globalCompositeOperation = 'destination-in'
    c.fill(mask)
    c.globalCompositeOperation = 'source-over'
    c.clip(mask)
    const rect = (color: string, x: number, y: number, w = 1, h = 1) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    this.surface.fill(height)
    // Couche de bois, reflets, copeaux et liserés exactement au bord de la collision.
    for (let x = 0; x < width; x++) {
      const rng = randomStream(Math.imul(x + 23, 177719))
      const left = x * cell
      for (let y = 0; y < height; y++) {
        const k = y * width + x,
          top = y * cell
        if (!cells[k]) continue
        if (!cells[k - width]) {
          if (y < this.surface[x]) this.surface[x] = y
          const depth = 22 + rng(5)
          rect('#190d30', left, top, cell, depth + 4)
          rect('#622449', left, top, cell, depth)
          rect('#92324d', left, top, cell, 17 + rng(4))
          rect('#cf4d36', left, top, cell, 12 + rng(3))
          rect('#f87831', left, top, cell, 8 + rng(4))
          rect('#ffb537', left, top, cell, 6 + rng(2))
          rect('#ffde69', left, top, cell, 4)
          rect('#fff7ab', left, top + 1, cell, 1)
          rect('#361333', left, top, cell)
          rect('#fdb03b', left + 1, top + 8, 2 + rng(3), 2)
          rect('#ffd887', left + rng(3), top + 5, 2)
          rect('#743044', left, top + 10 + rng(5), 2 + rng(4), 2)
          rect('#ff8c35', left + 1, top + 12 + rng(4), 2, 1)
          if (x % 7 === 0) rect('#ffed9c', left + 2, top + 3, 1, 3)
          if (x % 9 === 1) rect('#281037', left + 1, top + 11, 2, 4)
        }
        if (y < height - 1 && !cells[k + width]) {
          rect('#100a24', left, top + cell - 3, cell, 3)
          rect('#b35c77', left, top + cell - 2, cell, 1)
        }
        if (x > 0 && !cells[k - 1]) {
          rect('#361333', left, top, 1, cell)
          rect('#f57232', left + 1, top + 1, 1, cell - 1)
        }
        if (x < width - 1 && !cells[k + 1]) rect('#371633', left + cell - 1, top, 1, cell)
      }
    }
    c.restore()

    // Occulter la chambre derrière chaque cavité, y compris les poches sous
    // plusieurs segments superposés. Le ciel réapparaît si le toit est soufflé.
    c.save()
    c.globalCompositeOperation = 'destination-over'
    for (let x = 0; x < width; x++) {
      const top = this.surface[x] * cell
      rect('#140d29', x * cell, top, cell, this.image.height - top)
    }
    c.restore()
  }
}
