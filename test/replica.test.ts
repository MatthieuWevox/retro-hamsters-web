import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { GameEvent, State } from '../shared/contract'
import { Replica } from '../src/net/replica'

// La réplique ne dépend que de l'instance et de la révision du contenu.
const snapshot = (revision: number, instanceId = 'jeu-A') =>
  ({ version: 2, revision, instanceId, serverTime: 1000 + revision }) as State
const event = (revision: number, instanceId = 'jeu-A'): GameEvent => ({
  type: 'playerChanged',
  version: 2,
  instanceId,
  revision,
  data: { state: snapshot(revision, instanceId) },
})
function reader() {
  const output: string[] = []
  return {
    replica: new Replica('jeu-A', (s, e) => output.push((e ? 'evt' : 'get') + s.revision)),
    output,
  }
}

test('tampon pendant GET, doublon ignoré, hors ordre, trou et relecture', () => {
  const { replica, output } = reader()
  replica.accept(event(13))
  replica.accept(event(12))
  replica.accept(event(13))
  assert.deepEqual(output, [])
  assert(replica.install(snapshot(12)))
  assert.deepEqual(output, ['get12', 'evt13'])
  assert(!replica.accept(event(15)))
  assert(replica.waitingForSnapshot)
  assert.equal(replica.state?.revision, 13)
  replica.begin()
  replica.accept(event(16))
  replica.accept(event(14))
  assert(replica.install(snapshot(15)))
  assert.deepEqual(output, ['get12', 'evt13', 'get15', 'evt16'])
  assert(!replica.waitingForSnapshot)
  replica.accept(event(15))
  replica.install(snapshot(3))
  assert.equal(replica.state?.revision, 16)
})

test('filtrage de deux instances et rejet de contenu incohérent', () => {
  const { replica, output } = reader()
  assert(!replica.install(snapshot(23, 'jeu-B')))
  assert(replica.accept(event(2, 'jeu-B')))
  assert(replica.install(snapshot(1)))
  assert(!replica.accept({ ...event(2), data: { state: snapshot(2, 'jeu-B') } }))
  assert(!replica.accept({ ...event(2), revision: 3 }))
  assert(replica.accept(event(2)))
  assert.deepEqual(output, ['get1', 'evt2'])
})

test('la réplique refuse un ancien inventaire reçu par HTTP ou dans une enveloppe v2', () => {
  const { replica, output } = reader()
  const legacy = { ...snapshot(2), version: 1 } as unknown as State
  assert(replica.install(snapshot(1)))
  assert(!replica.install(legacy))
  assert(!replica.accept({ ...event(2), data: { state: legacy } }))
  assert(replica.accept(event(2)))
  assert.deepEqual(output, ['get1', 'evt2'])
})

test('débordement du tampon et perte du dernier événement pendant une lecture lente', () => {
  const { replica, output } = reader()
  for (let n = 100; n >= 10; n--) replica.accept(event(n))
  assert(!replica.install(snapshot(32)))
  assert(replica.waitingForSnapshot)
  replica.begin()
  assert(replica.install(snapshot(100)))
  assert(!replica.waitingForSnapshot)
  assert.equal(output.at(-1), 'get100')
})

test('une trame retardée comble un intervalle sans réappliquer les doublons', () => {
  const { replica, output } = reader()
  assert(replica.install(snapshot(1)))
  assert(!replica.accept(event(3)))
  assert(replica.accept(event(2)))
  assert(replica.accept(event(3)))
  assert.deepEqual(output, ['get1', 'evt2', 'evt3'])
  replica.begin()
  assert(replica.waitingForSnapshot)
  assert(replica.install({ ...snapshot(3), serverTime: 1200 }))
  assert.equal(replica.state?.serverTime, 1200)
})
