import { test } from 'node:test'
import assert from 'node:assert/strict'
import { server } from '../gateway/server'

test('la passerelle garde les routes d’adaptateur privées et ne reflète pas le corps d’une erreur', async (t) => {
  const app = await server(false)
  t.after(() => app.close())
  for (const path of ['/adapters', '/games/000000/access', '/games/000000/state?inattendu=1']) {
    const result = await app.inject('/api/v2' + path)
    assert.equal(result.statusCode, 404)
    assert.equal(result.json().error.code, 'INVALID_REQUEST')
  }
  for (const payload of ['invalide {privé', 'privé'.repeat(600)]) {
    const result = await app.inject({
      url: '/api/v2/games',
      method: 'POST',
      payload,
      headers: { 'Content-Type': 'application/json' },
    })
    assert.equal(result.statusCode, payload.length > 2048 ? 413 : 400)
    assert.equal(result.json().version, 2)
    assert.equal(result.headers['cache-control'], 'no-store')
    assert.ok(!result.body.includes('privé'))
  }
})

test('seule la lecture du code privé reçoit une réponse sans enveloppe de version', async (t) => {
  const app = await server(false)
  t.after(() => app.close())
  let payload: object = { password: '0007', unexpected: true }
  t.mock.method(globalThis, 'fetch', async () => Response.json(payload))
  const path = '/api/v2/games/123456/'
  const code = await app.inject(path + 'code')
  assert.equal(code.statusCode, 200)
  assert.deepEqual(code.json(), { password: '0007' })
  payload = { password: 7 }
  assert.equal((await app.inject(path + 'code')).statusCode, 503)
  payload = { version: 1 }
  assert.equal((await app.inject(path + 'state')).statusCode, 503)
})

test('les paramètres de physique sont accessibles en lecture seule sans admission', async (t) => {
  const app = await server(false)
  t.after(() => app.close())
  const path = '/api/v2/physics'
  const value = { version: 2, fuseMs: 3000 }
  const remote = t.mock.method(globalThis, 'fetch', async () => Response.json(value))
  assert.deepEqual((await app.inject(path)).json(), value)
  for (const method of ['PATCH', 'POST'] as const)
    assert.equal((await app.inject({ method, url: path })).statusCode, 404)
  assert.equal(remote.mock.callCount(), 1)
})
