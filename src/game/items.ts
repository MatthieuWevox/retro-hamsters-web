import type { Player } from '../../shared/contract'

// Petites silhouettes en pixels. La grenade garde ses couleurs et ses reflets pendant le vol.
export function item(
  c: CanvasRenderingContext2D,
  kind: keyof Player['inventory'],
  x: number,
  y: number,
  scale: number,
  angle: number,
) {
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.rotate((Math.round((angle * 16) / Math.PI) * Math.PI) / 16)
  c.scale(scale, scale)
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const ink = '#140c2c'
  if (kind === 'grenade') {
    rect(ink, -3, -9, 9, 6)
    rect(ink, 5, -7, 4, 6)
    rect('#b9abe8', -1, -8, 6, 2)
    rect('#fff4cd', -1, -8, 3, 1)
    rect('#b9abe8', 5, -6, 2, 4)
    rect(ink, -5, -5, 10, 13)
    rect(ink, -7, -3, 14, 9)
    rect('#ffb537', -2, -6, 5, 2)
    rect('#267868', -4, -4, 8, 11)
    rect('#267868', -6, -2, 12, 7)
    for (const x of [-4, 1]) {
      rect('#9ce95d', x, -3, 3, 3)
      rect('#75da3b', x, 1, 3, 3)
    }
    rect('#a4ed6c', -3, 5, 4, 1)
    rect('#fffbc9', -4, -3, 3, 2)
    rect('#fffbc9', -5, 1, 2, 2)
  } else if (kind === 'rocket') {
    rect(ink, -11, -6, 5, 12)
    rect(ink, -9, -5, 16, 10)
    rect(ink, 7, -3, 4, 6)
    rect('#ff415c', -10, -5, 3, 10)
    rect('#7770b2', -6, -4, 11, 8)
    rect('#fbf7f1', -6, -4, 11, 5)
    rect('#6845a4', -3, -3, 4, 4)
    rect('#67f1fd', -3, -3, 3, 3)
    rect('#ff415c', 5, -4, 2, 8)
    rect('#ff415c', 7, -2, 3, 4)
    rect('#ffdf9c', 5, -3, 2, 2)
  } else {
    rect(ink, -8, -5, 14, 8)
    rect(ink, 5, -4, 5, 7)
    rect(ink, -8, 0, 6, 8)
    rect('#9767df', -7, -3, 12, 5)
    rect('#9767df', -7, 1, 4, 6)
    rect('#fff8d8', -6, -4, 10, 2)
    rect('#68ffff', -6, -1, 12, 2)
    rect('#ffb83c', 7, -3, 2, 5)
  }
  c.restore()
}
