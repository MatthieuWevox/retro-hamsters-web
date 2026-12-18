import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { FxEvent, Terrain } from '../shared/contract'
import { chargePlacement } from '../src/game/charge'
import type { Geometry } from '../src/game/coordinates'
import { aimAt, point, shotViewport, TrackingCamera, viewport, width } from '../src/game/coordinates'
import { contacts, fusePosition, sample } from '../src/game/effects'
import { pitExit, solid } from '../src/game/ground'
import { layoutLabels } from '../src/game/labels'

test('le conseil de saut tient compte des deux limites du terrain et disparaît en surface', () => {
  for (const [x, direction] of [
    [5, 'right'],
    [80, 'either'],
    [154, 'left'],
  ] as const) {
    const terrain: Terrain = {
      width: 160,
      height: 3,
      rows: [
        [],
        [
          [0, x - 4],
          [x + 5, 160 - x - 5],
        ],
        [[0, 160]],
      ],
    }
    assert.equal(pitExit(terrain, { x, y: 2 }, 1, 11), direction)
    assert.equal(pitExit(terrain, { x, y: 1 }, 1, 11), null)
  }
})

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

test('le cartouche du terrier laisse le hamster posé sur le toit visible', () => {
  const labels = layoutLabels(
    [
      { x: 400, head: 520, y: 480, active: true },
      { x: 400, head: 390, y: 390, active: false },
    ],
    90,
  )
  assert(labels[0].left > 445 || labels[0].left + labels[0].w < 355)
  assert.equal(labels[1].top, 350)
})

test('la jauge reste à hauteur du hamster dans un terrier, même en bord de cadre', () => {
  const surface = new Uint16Array(160).fill(44)
  for (const size of [10, 14]) {
    const camera = { size, dx: 0, dy: size === 14 ? -348 : 0 }
    const roof = camera.dy + 44 * size
    for (const x of [40, 800, width - 40]) {
      const direction = x < width / 2 ? 'right' : 'left'
      const focus = size === 14 ? 'active' : 'all'
      const labels = layoutLabels([{ x, y: roof, head: roof + 4 * size, active: true }], 9 * size)
      const target = { x, y: roof - 90 }
      const { left, top, w, h } = chargePlacement(camera, surface, labels, target, { direction, focus })
      assert(left >= 0 && left + w <= width)
      assert(top > roof && top <= labels[0].head + 4.5 * size && top + h > labels[0].head + 4.5 * size)
      assert(left > target.x + 20 || left + w < target.x - 20 || top + h < target.y - 20)
      if (x === 800) assert(left > x)
    }
  }
})

test('sur un petit écran la jauge reste à gauche du terrier et double sa taille', () => {
  const camera = { size: 10, dx: 0, dy: 0 }
  const labels = layoutLabels([{ x: 405, y: 440, head: 480, active: true }], 90)
  const charge = chargePlacement(
    camera,
    new Uint16Array(160).fill(44),
    labels,
    { x: 507, y: 426 },
    { direction: 'right', focus: 'all' },
    true,
  )
  assert.equal(charge.scale, 2)
  assert(charge.left >= 12 && charge.left + charge.w < 350)
  assert(charge.top < 525 && charge.top + charge.h > 525)
})

test('sur une crête à seize hamsters, la jauge reste au-dessus du joueur actif', () => {
  const players = Array.from({ length: 16 }, (_, i) => ({
    x: 55 + i * 100,
    head: 350,
    y: 350,
    active: !i,
  }))
  const labels = layoutLabels(players, 90)
  const gauge = chargePlacement(
    { size: 10, dx: 0, dy: 0 },
    new Uint16Array(160).fill(44),
    labels,
    { x: 195, y: 395 },
    { direction: 'right', focus: 'all' },
  )
  assert(gauge.left <= players[0].x && players[0].x <= gauge.left + gauge.w)
  assert(gauge.top + gauge.h < labels[0].top - 28)
})

test('pendant un saut, le corps et le cartouche restent visibles jusqu’au sommet de l’arc', () => {
  const game = scene(160)
  const path = [
    { x: 40, y: 56 },
    { x: 48, y: 40 },
    { x: 52, y: 43 },
  ]
  Object.assign(game.players[0].hamsters[0], path[0])
  for (const camera of [viewport(game, 'all', path), shotViewport(game, path, true)]) {
    for (const feet of path) {
      const { y } = point(camera, feet)
      assert(y - camera.size * (game.rules.height + 0.5) >= 179)
      assert(y + camera.size * 0.5 <= 631)
    }
  }
})

test('une grenade traverse une cavité et rebondit sur ses deux parois avant l’impact', () => {
  const terrain: Terrain = {
    width: 9,
    height: 3,
    rows: [
      [[0, 9]],
      [
        [0, 2],
        [6, 3],
      ],
      [[0, 9]],
    ],
  }
  const fx: FxEvent = {
    version: 2,
    type: 'trajectory',
    instanceId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    revision: 1,
    durationMs: 800,
    points: [
      { x: 4, y: 1 },
      { x: 6, y: 1 },
      { x: 3, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ],
  }
  assert(!solid(terrain, { x: 2, y: 1 }))
  assert(solid(terrain, { x: 2, y: 0 }))
  assert.deepEqual(
    contacts(terrain, fx).map(({ ms, position }) => [ms, position]),
    [
      [200, fx.points[1]],
      [600, fx.points[3]],
    ],
  )
  assert.deepEqual(sample(fx, 0), fx.points[0])
  assert.deepEqual(sample(fx, 0.375), { x: 4.5, y: 1 })
  assert.deepEqual(sample(fx, 1), fx.points.at(-1))
})

test('la mèche reste dans le cadre et évite le hamster voisin', () => {
  const camera = { size: 10, dx: 0, dy: 0 }
  const players = scene(160).players
  players[0].hamsters[0].x = 110
  assert(fusePosition(camera, { x: 1065, y: 455 }, players).x < 965)
  assert(fusePosition(camera, { x: 1145, y: 455 }, players).x > 1145)
  for (const x of [0, 1599]) {
    const badge = fusePosition(camera, { x, y: 860 }, players)
    assert(badge.x >= 12 && badge.x <= 1488 && badge.y < 700)
  }
})
