import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'
import type { Ack, Admission } from '../shared/contract'

const origin = new URL(process.env.WEB_URL ?? 'http://127.0.0.1:5173').origin

async function request<T>(path: string, data: object, token?: string, method = 'POST'): Promise<T> {
  const response = await fetch(origin + '/api/v2/games' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(6000),
  })
  assert.equal(response.status, path ? 200 : 201, 'HTTP ' + response.status)
  return response.json() as Promise<T>
}

async function until(predicate: () => boolean) {
  const deadline = performance.now() + 7000
  while (!predicate() && performance.now() < deadline) await delay(20)
  assert.ok(predicate(), 'Le flux attendu n’est pas arrivé dans le délai imparti.')
}

class Screen {
  private socket: WebSocket
  subscribed = false
  messages = 0
  change = 0
  closed?: number
  settings = 0
  constructor(admission: Admission) {
    const { gameId, token } = admission
    this.socket = new WebSocket(origin.replace(/^http/, 'ws') + '/stream', { origin })
    this.socket.on('open', () => this.socket.send(JSON.stringify({ gameId, token })))
    this.socket.on('close', (code) => (this.closed = code))
    this.socket.on('error', () => this.socket.terminate())
    this.socket.on('message', (raw) => {
      const event = JSON.parse(raw.toString())
      if (event.type === 'subscribed') this.subscribed = true
      if (event.type === 'playerChanged') this.change = event.revision
      if (event.type === 'social') this.messages++
      if (event.type === 'settingsChanged') this.settings++
    })
  }
  close() {
    this.socket.terminate()
  }
}

async function group(size: number) {
  const admission = await request<Admission>('', { name: 'Lou' })
  assert.equal(admission.version, 2)
  const prefix = '/' + admission.gameId + '/'
  const player = new Screen(admission)
  const watchers: Screen[] = []
  try {
    await until(() => player.subscribed)
    for (let i = 0; i < size; i++) {
      const observer = new Screen(await request<Admission>(prefix + 'spectate', {}))
      watchers.push(observer)
      await until(() => observer.subscribed || observer.closed !== undefined)
      assert.equal(observer.closed, undefined)
    }
    const play = <T>(path: string, data: object = {}, method = 'POST') =>
      request<T>(prefix + path, data, admission.token, method)
    const ack = await play<Ack>('me', { ready: true }, 'PATCH')
    const all = [player, ...watchers]
    await until(() => all.every((screen) => screen.change === ack.revision))
    assert.ok(all.every((screen) => screen.closed === undefined))
    await play('social', { kind: 'emote', emote: 'gg' })
    await until(() => player.messages === 1)
    await play('settings', { spectators: 'private' }, 'PATCH')
    await until(() => watchers.every((screen) => screen.closed !== undefined) && player.settings === 1)
    for (const screen of watchers) {
      assert.equal(screen.messages, 0)
      assert.equal(screen.settings, 0)
      assert.equal(screen.closed, 4401)
    }
    assert.equal(player.closed, undefined)
    assert.equal((await play<Ack>('heartbeat')).revision, ack.revision + 1)
  } finally {
    player.close()
    for (const screen of watchers) screen.close()
    await request(prefix + 'leave', {}, admission.token)
  }
}

test(
  'deux salles successives de 64 puis 32 spectateurs, diffusion, filtrage et révocation collective',
  { timeout: 60000 },
  async () => {
    await group(64)
    await group(32)
  },
)
