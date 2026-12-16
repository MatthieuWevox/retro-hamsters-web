import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shotPower } from '../src/components/useShot'

test('la puissance monte en 1,5 s puis reste au maximum jusqu’au relâchement', () => {
  const limits = { minPower: 10, maxPower: 100 }
  assert.deepEqual(
    [-1, 0, 250, 750, 1250, 1500, 9000].map((ms) => shotPower(limits, ms)),
    [10, 10, 25, 55, 85, 100, 100],
  )
})

test('la puissance est un entier croissant dans les bornes reçues pour chaque objet', () => {
  for (const limits of [
    { minPower: 17, maxPower: 72 },
    { minPower: 42, maxPower: 42 },
  ]) {
    let last = limits.minPower
    for (let ms = 0; ms <= 1600; ms++) {
      const current = shotPower(limits, ms)
      assert.ok(Number.isInteger(current) && current >= last && current <= limits.maxPower)
      last = current
    }
    assert.equal(last, limits.maxPower)
  }
})
