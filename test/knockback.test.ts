import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Physics, Terrain } from '../shared/contract'
import { knockback } from '../src/game/knockback'

const physics: Physics = {
  version: 2,
  fallHeights: 4,
  rocket: { waveRadius: 14, lift: 5, push: 10 },
  grenade: { waveRadius: 11, lift: 3, push: 7 },
  waveMs: 180,
  fuseMs: 3000,
  pistol: { recoil: 3 },
}
const ground = (): Terrain => ({
  width: 160,
  height: 90,
  rows: [[], ...Array.from({ length: 89 }, () => [])],
})
const before = { x: 22, y: 40 },
  impact = { x: 15, y: 36 }

test('la vague atteint à mi-parcours un hamster à mi-rayon puis rejoint sa position mesurée', () => {
  const after = { x: 27, y: 40 }
  const map = ground()
  const at = (t: number) => knockback(before, after, undefined, t, impact, 'rocket', physics, map, 8)
  assert.equal(at(89).x, 22)
  assert.equal(at(90).y, 40)
  assert.equal(at(210).x, 24.5)
  assert.equal(at(210).y, 37)
  assert.equal(at(330).x, 27)
  assert.equal(at(330).y, 40)
  map.rows[32] = [[18, 14]]
  assert.equal(at(210).y, 40)
})

test('le recul précède la chute et ne dépasse jamais les coordonnées du serveur', () => {
  const after = { x: 25, y: 72 }
  const fall = { seat: 1, hamster: 1, from: { x: 25, y: 40 }, to: after }
  const at = (t: number) => knockback(before, after, fall, t, impact, 'pistol', physics, ground(), 8)
  assert(at(80).x > 22 && at(80).x < 25)
  assert.equal(at(80).y, 40)
  assert.equal(at(165).x, 25)
  assert.equal(at(325).y, 48)
  assert.equal(at(530).y, 72)
})

test('sans configuration ou souffle, une chute reste visible sans mouvement parasite', () => {
  for (const settings of [undefined, { ...physics, rocket: { ...physics.rocket, waveRadius: 0 } }]) {
    const after = { x: 22, y: 50 }
    const fall = { seat: 1, hamster: 1, from: before, to: after }
    const at = (t: number) => knockback(before, after, fall, t, impact, 'rocket', settings, ground(), 8)
    assert.equal(at(0).delay, 0)
    assert.equal(at(160).y, 42.5)
    assert.equal(at(320).y, 50)
  }
})
