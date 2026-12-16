import type { Color } from '../../shared/contract'

export const colors: Record<Color, string> = {
  red: '#ff475b',
  blue: '#4c95ff',
  green: '#50eb90',
  white: '#fff8e4',
  black: '#191527',
  yellow: '#ffd332',
  orange: '#ff862d',
}
const fabrics: Record<Color, string[]> = {
  red: ['#ad174e', '#ff2146', '#ff9390'],
  blue: ['#3030a3', '#3582ff', '#98e9ff'],
  green: ['#006854', '#1fe697', '#a2ffb6'],
  white: ['#aa9bcc', '#fff5e0', '#ffffff'],
  black: ['#ece3ff', '#171129', '#695795'],
  yellow: ['#ed7929', '#ffda1b', '#ffff94'],
  orange: ['#c54224', '#ff8027', '#ffe85f'],
}
const fur = [
  ['#404272', '#687fc4', '#9dbaff', '#c0dcff'],
  ['#b64828', '#f27a1b', '#ffad35', '#ffe477'],
  ['#985078', '#cc88ae', '#ffbfda', '#fff2dc'],
  ['#6c2a43', '#ae482a', '#f16b2a', '#ffbb63'],
]
const ink = '#1b0e2d',
  cream = '#ffedbd',
  milk = '#fff9e6',
  pink = '#ff7383',
  blush = '#ffb08a'
export type Pose =
  'idle' | 'blink' | 'stride' | 'step' | 'up' | 'hurt' | 'jump' | 'win' | 'chew' | 'leap' | 'land'
const frames = new Map<string, HTMLCanvasElement>()

// Silhouettes originales. Une image par pose plutôt qu'une mise à l'échelle du corps.
export function sprite(seat: number, color: Color, pose: Pose = 'idle') {
  const key = seat + color + pose
  const cached = frames.get(key)
  if (cached) return cached
  const image = document.createElement('canvas')
  image.width = 40
  image.height = 36
  const c = image.getContext('2d')!
  const [shadow, mid, light, top] = fur[seat - 1]
  const [seam, cloth, shine] = fabrics[color]
  function fill(color: string, x: number, y: number, w = 1, h = 1) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function oval(color: string, x: number, y: number, rx: number, ry: number) {
    for (let i = -ry; i <= ry; i++) {
      const w = Math.round(rx * Math.sqrt(1 - (i * i) / (ry + 0.25) ** 2))
      fill(color, x - w, y + i, 2 * w + 1)
    }
  }
  function paw(x: number, y: number, large = false) {
    const w = large ? 4 : 3
    oval(ink, x, y, w, 2)
    oval('#c8365e', x, y, w - 1, 1)
    fill(pink, x - w + 1, y - 1, w + 1, 2)
    fill('#ffb6a2', x - 1, y - 1, 2)
    fill('#a92a53', x + 1, y)
  }

  // Les pattes arrière restent posées pendant le cycle de respiration.
  const walk = pose === 'step' || pose === 'stride'
  const leap = pose === 'leap'
  const high = pose === 'up' || pose === 'stride' || pose === 'win' || leap
  const hop = pose === 'jump' || pose === 'win'
  oval(ink, 10, 26, 4, 3)
  oval(light, 10, 26, 3, 2)
  oval(ink, 20, 24, 12, 9)
  oval(shadow, 20, 24, 11, 8)
  oval(mid, 21, 23, 11, 7)
  oval(cream, 25, 26, 6, 5)
  fill(light, 10, 22, 3, 2)
  fill(shadow, 11, 26, 2, 2)
  paw(leap ? 9 : walk ? (high ? 10 : 17) : 14, hop ? 30 : 33, true)
  paw(leap ? 24 : walk ? (high ? 30 : 23) : 27, hop || leap ? 30 : 33, true)

  c.save()
  c.translate(pose === 'hurt' ? -1 : 0, high ? -1 : pose === 'hurt' || pose === 'land' ? 2 : 0)
  // Les deux rubans du bandeau ont des cycles de battement distincts.
  for (let i = 0; i < 10; i++) {
    const y = leap ? 18 - Math.round(i * 0.6) : 9 + Math.round(i * 0.5) + (i < 4 ? (high ? -1 : 0) : 0)
    fill(ink, 2 + i, y - 2, 1, 6)
    fill(cloth, 2 + i, y - 1, 1, 3)
    const b = leap ? 24 - i : 17 - Math.floor(i / 3) + (i < 4 ? (high ? 0 : 1) : 0)
    fill(ink, 1 + i, b - 2, 1, 6)
    fill(seam, 1 + i, b - 1, 1, 3)
    fill(cloth, 1 + i, b - 1)
  }
  fill(ink, 1, leap ? 16 : 7, 1, 5)
  fill(ink, 0, leap ? 22 : 16, 1, 5)
  // Grandes oreilles roses.
  for (const [x, y] of [
    [13, 8],
    [30, 7],
  ]) {
    oval(ink, x, y, 6, 6)
    oval(top, x, y, 5, 5)
    oval(mid, x, y + 1, 5, 4)
    oval('#b13461', x, y, 3, 3)
    oval(pink, x, y + 1, 2, 2)
  }
  oval(ink, 22, 16, 12, 12)
  oval(mid, 22, 16, 11, 11)
  oval(light, 23, 13, 10, 8)
  fill(ink, 18, 3, 4, 3)
  fill(ink, 21, 2, 2, 4)
  fill(ink, 24, 4, 3, 2)
  fill(top, 19, 4, 2, 3)
  fill(top, 22, 3, 1, 4)
  fill(light, 20, 5, 5, 4)
  // Bajoues, moustaches et grain de fourrure.
  oval(ink, 30, 21, 7, 6)
  oval(cream, 30, 21, 6, 5)
  oval(ink, 17, 21, 9, 7)
  oval(blush, 17, 21, 8, 6)
  oval(cream, 18, 20, 8, 6)
  oval(milk, 18, 19, 7, 4)
  fill(cream, 20, 21, 12, 5)
  fill(blush, 13, 22, 4)
  fill(ink, 9, 20, 4)
  fill(ink, 7, 19, 3)
  fill(ink, 8, 24, 4)
  fill(ink, 12, 23, 2)
  fill(ink, 34, 19, 4)
  fill(ink, 36, 23, 4)
  // Regard dirigé et clignements.
  for (const x of [22, 30]) {
    if (pose === 'blink' || pose === 'win' || pose === 'land') {
      fill(ink, x - 2, 16, 5, 2)
      if (pose === 'win') fill(ink, x - 1, 15, 3)
    } else if (pose === 'hurt') {
      for (let i = -2; i < 3; i++) {
        fill(ink, x + i, 16 + i)
        fill(ink, x + i, 16 - i)
      }
    } else {
      oval(ink, x, 16, 4, 5)
      oval('#fffefa', x, 16, 3, 4)
      const gaze = leap ? 14 : 16
      fill(ink, x + 1, gaze, 2, 3)
      fill(ink, x, gaze + 1, 3)
      fill('#ffe7db', x + 1, gaze)
    }
  }
  // Bandeau incliné et liserés.
  for (let x = 10; x <= 34; x++) {
    const y = 10 - Math.round((x - 10) / 10)
    fill(ink, x, y - 1, 1, 6)
    fill(seam, x, y, 1, 4)
    fill(cloth, x, y, 1, 3)
    if ((x > 13 && x < 18) || x === 20 || x > 27) fill(shine, x, y)
  }
  oval(ink, 10, 13, 3, 3)
  oval(seam, 10, 13, 2, 2)
  fill(cloth, 9, 11, 3, 3)
  if (color === 'black') fill(milk, 12, 9, 8)
  oval(ink, 27, 21, 3, 2)
  fill(pink, 25, 20, 5, 2)
  fill('#ffc8bb', 26, 20, 2)
  fill(ink, 25, 23, 6, 4)
  fill(milk, 26, 23, 2, 3)
  fill(milk, 29, 23, 1, 3)
  if (pose === 'chew' || pose === 'win') {
    fill('#ae3452', 25, 27, 5)
    fill(pink, 26, 28, 3)
  }
  paw(leap || hop ? 11 : 19, hop ? 25 : 28)
  paw(leap || hop ? 34 : 31, leap ? 19 : hop ? 24 : 27)
  c.restore()
  frames.set(key, image)
  return image
}
