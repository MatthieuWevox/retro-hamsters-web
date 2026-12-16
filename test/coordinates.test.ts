import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Geometry } from '../src/game/coordinates'
import { aimAt, point, shotViewport, TrackingCamera, viewport, width } from '../src/game/coordinates'
import { layoutLabels } from '../src/game/labels'

function scene(w: number): Geometry {
  return {
    terrain: { width: w, height: (w * 9) / 16 },
    players: [
      { seat: 1, hamsters: [{ x: 10, y: Math.round((w * 9) / 32), number: 1, hp: 100 }] },
      { seat: 2, hamsters: [{ x: w - 10, y: (w * 9) / 16 - 3, number: 2, hp: 50 }] },
    ],
    rules: { height: 8 },
    turn: { seat: 1, hamster: 1 },
  }
}
test('les bords, le fond des cratères et le centrage des adversaires restent accessibles', () => {
  for (const w of [160, 240, 320, 480]) {
    const s = scene(w)
    const full = viewport(s, 'all')
    const zoom = viewport(s, { seat: 2, hamster: 2 })
    const unit = s.players[1].hamsters[0]
    assert(full.size * w <= width)
    assert(point(full, unit).y <= 630)
    assert(point(full, s.players[0].hamsters[0]).y >= 180)
    assert(point(zoom, unit).y <= 450)
    assert(point(zoom, unit).x < width)
    assert(zoom.size > full.size)
  }
})
test('coordonnées de visée dans les deux sens et pendant un changement de zoom', () => {
  const s = scene(480)
  const camera = new TrackingCamera()
  const a = viewport(s, 'all'),
    b = viewport(s, 'active')
  assert.deepEqual(camera.frame(a, 0, true), a)
  assert.deepEqual(camera.frame(b, 1, true), a)
  const mid = camera.frame(b, 125, true)
  assert(mid.size > a.size && mid.size < b.size)
  for (const view of [a, mid, b]) {
    const p = point(view, { x: 10, y: s.players[0].hamsters[0].y - 4 })
    assert.deepEqual(aimAt(s, 'active', p.x + 50, p.y - 50, view), { angle: 45, direction: 'right' })
    assert.deepEqual(aimAt(s, 'active', p.x - 50, p.y + 50, view), { angle: -45, direction: 'left' })
  }
  assert.deepEqual(camera.frame(b, 250, true), b)
  assert.deepEqual(camera.frame(a, 251, false), a)
})

test('en vue centrée, un trajet proche reste fixe et un long trajet tient entre les commandes', () => {
  const game = scene(480)
  const start = { x: 10, y: 131 }
  const near = [start, { x: 55, y: 120 }]
  assert.deepEqual(shotViewport(game, near), viewport(game, 'active'))
  for (const path of [
    [start, { x: 330, y: 0 }, { x: 447, y: 141 }],
    [
      { x: 478, y: 190 },
      { x: 0, y: 201 },
    ],
  ]) {
    const camera = shotViewport(game, path)
    for (const sample of path) {
      const { x, y } = point(camera, sample)
      assert(x >= 79 && x <= width - 79)
      assert(y >= 184 && y <= 586)
    }
  }
})

test('étiquettes lisibles sur une crête serrée et priorités du hamster actif', () => {
  const units = Array.from({ length: 16 }, (_, i) => ({
    x: 20 + i * 24,
    y: 415 - (i % 3) * 13,
    active: i === 8,
  }))
  const labels = layoutLabels(units)
  assert(labels[0].active)
  assert.equal(labels[0].top, units[8].y - 40)
  for (const tag of labels) {
    assert(tag.left >= 0 && tag.left + tag.w <= width)
    assert(tag.top > 100 && tag.tight)
    for (const other of labels) {
      if (tag === other) continue
      assert(
        tag.left + tag.w < other.left ||
          other.left + other.w < tag.left ||
          Math.abs(tag.top - other.top) >= 36,
      )
    }
  }
})
