import { test } from 'node:test'
import assert from 'node:assert/strict'
import { server } from '../gateway/server'

test('la passerelle garde les routes d’adaptateur privées et ne reflète pas le corps d’une erreur', async (t) => {
  const app = await server(false)
  t.after(() => app.close())
  for (const path of ['/adapters', '/games/000000/access', '/games/000000/state?inattendu=1']) {
    const result = await app.inject('/api/v1' + path)
    assert.equal(result.statusCode, 404)
    assert.equal(result.json().error.code, 'INVALID_REQUEST')
  }
  for (const payload of ['invalide {privé', 'privé'.repeat(600)]) {
    const result = await app.inject({
      url: '/api/v1/games',
      method: 'POST',
      payload,
      headers: { 'Content-Type': 'application/json' },
    })
    assert.equal(result.statusCode, payload.length > 2048 ? 413 : 400)
    assert.equal(result.json().version, 1)
    assert.equal(result.headers['cache-control'], 'no-store')
    assert.ok(!result.body.includes('privé'))
  }
})
