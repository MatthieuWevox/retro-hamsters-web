import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { setImmediate } from 'node:timers/promises'
import { WebSocket } from 'ws'
import type { Access, State, GameEvent } from '../shared/contract'
import { Reader } from '../gateway/reader'
import { AccessError } from '../gateway/adapter'

const access: Access = {
  role: 'player',
  name: 'Lou',
  seat: 1,
  revision: 1,
  gameId: '012345',
  instanceId: 'fictive',
  version: 1,
}
const spectator: Access = { ...access, role: 'spectator', name: null, seat: null }
const change = (
  revision: number,
  spectators: number,
  type: GameEvent['type'] = 'presenceChanged',
): GameEvent => ({
  type,
  version: 1,
  instanceId: access.instanceId,
  revision,
  data: { state: { spectators } as State },
})

class Output extends EventEmitter {
  readyState: number = WebSocket.OPEN
  bufferedAmount = 0
  sent: string[] = []
  code?: number
  send(item: string) {
    this.sent.push(item)
  }
  close(code: number) {
    this.code = code
    this.readyState = WebSocket.CLOSING
  }
  terminate() {
    this.readyState = WebSocket.CLOSED
  }
}

function bind(verify: () => Promise<{ state: Access }>, admission = access) {
  const socket = new Output()
  const reader = new Reader(socket as unknown as WebSocket, { verify }, 'session-fictive', admission)
  return { reader, socket }
}

test('deux arrivées successives ne réinterrogent pas tous les lecteurs, une révocation bloque la file', async () => {
  let checks = 0
  const { reader, socket } = bind(async () => {
    if (++checks > 1) throw new AccessError(401)
    return { state: { ...access, revision: 2 } }
  })
  reader.deliver(change(2, 1), 'première arrivée')
  await setImmediate()
  for (let n = 3; n <= 65; n++) reader.deliver(change(n, n - 1), 'arrivée')
  assert.equal(checks, 1)
  assert.equal(socket.sent.length, 64)
  reader.deliver(change(66, 63), 'départ')
  reader.deliver(change(67, 63, 'actionResolved'), 'ordre suivant')
  await setImmediate()
  assert.equal(checks, 2)
  assert.equal(socket.code, 4401)
  assert.equal(socket.sent.length, 64)
})

test('un trou avant un effet ou une conversation impose le contrôle de la session', async () => {
  for (const kind of ['social', 'trajectory']) {
    const { reader, socket } = bind(async () => {
      throw new AccessError(403)
    })
    const envelope = {
      version: 1 as const,
      instanceId: access.instanceId,
      revision: kind === 'social' ? 2 : 3,
    }
    reader.deliver(
      kind === 'social'
        ? { ...envelope, type: 'social', seat: 1, content: { kind: 'emote', emote: 'gg' } }
        : { ...envelope, type: 'trajectory', durationMs: 220, points: [{ x: 1, y: 1 }] },
      'à filtrer',
    )
    await setImmediate()
    assert.equal(socket.sent.length, 0)
    assert.equal(socket.code, 4403)
  }
})

test('un spectateur ne reçoit ni conversation ni données d’une autre instance', () => {
  const { reader, socket } = bind(async () => ({ state: spectator }), spectator)
  reader.deliver(
    {
      version: 1,
      instanceId: access.instanceId,
      revision: 1,
      type: 'social',
      seat: 1,
      content: { kind: 'emote', emote: 'gg' },
    },
    'privé',
  )
  reader.deliver({ ...change(2, 1), instanceId: 'autre' }, 'autre')
  reader.deliver(change(2, 1, 'turnChanged'), 'tour')
  assert.deepEqual(socket.sent, ['tour'])
})

function response() {
  let resolve!: (value: { state: Access }) => void
  const promise = new Promise<{ state: Access }>((done) => {
    resolve = done
  })
  return { resolve, promise }
}

test('une nouvelle vérification concurrente garde les publications en ordre avant libération', async () => {
  const first = response()
  let calls = 0
  const { reader, socket } = bind(async () =>
    ++calls === 1 ? first.promise : { state: { ...access, revision: 3 } },
  )
  reader.deliver(change(2, 1), 'arrivée')
  reader.deliver(change(3, 0), 'départ')
  assert.equal(socket.sent.length, 0)
  first.resolve({ state: { ...access, revision: 2 } })
  await setImmediate()
  assert.equal(calls, 2)
  assert.deepEqual(socket.sent, ['arrivée', 'départ'])
})

test('isoler une file pleine ou une socket lente sans bloquer le voisin', async () => {
  const deferred = response()
  const slow = bind(() => deferred.promise)
  const other = bind(async () => ({ state: access }))
  slow.reader.deliver(change(2, 1), 'premier')
  for (let i = 3; i < 15; i++) {
    slow.reader.deliver(change(i, 1, 'playerChanged'), 'en attente')
    other.reader.deliver(change(i - 1, 1, 'playerChanged'), 'à jour')
  }
  assert.equal(slow.socket.code, 1013)
  assert.equal(other.socket.sent.length, 12)
  deferred.resolve({ state: { ...access, revision: 14 } })
  await setImmediate()
  assert.equal(slow.socket.sent.length, 0)
  other.socket.bufferedAmount = 128 * 1024 + 1
  other.reader.write('trop lent')
  assert.equal(other.socket.readyState, WebSocket.CLOSED)
  assert.equal(other.socket.sent.length, 12)
})
