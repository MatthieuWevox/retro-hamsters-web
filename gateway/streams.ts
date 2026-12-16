import { Redis } from 'ioredis'
import { WebSocket, WebSocketServer } from 'ws'
import type { Server } from 'node:http'
import type { Adapter } from '../shared/contract.js'
import type { AdapterClient } from './adapter.js'
import { Reader, reject, type Broadcast } from './reader.js'
import { config } from './config.js'

const subscribed = JSON.stringify({ type: 'subscribed' })
const offline = JSON.stringify({ type: 'offline' })
// Une connexion de lecture par instance, mutualisée entre les navigateurs de cette partie.
class Feed {
  readonly readers = new Set<Reader>()
  private redis: Redis
  private live = false
  private social: string
  private async subscribeSocial() {
    if (![...this.readers].some((r) => r.isPlayer)) return
    try {
      await this.redis.subscribe(this.social)
    } catch {
      /* Un lecteur peut avoir quitté la partie pendant la négociation. */
    }
  }
  constructor(id: string, credentials: Adapter) {
    const base = 'rh:game:' + id + ':'
    this.social = base + 'social'
    this.redis = new Redis({
      host: config.redisHost,
      port: config.redisPort,
      username: credentials.username,
      password: credentials.redisPassword,
      enableReadyCheck: false,
      enableOfflineQueue: false,
      autoResubscribe: false,
      retryStrategy: (attempt) => Math.min(3000, attempt * 350),
      maxRetriesPerRequest: 0,
    })
    this.redis.on('ready', async () => {
      try {
        await this.redis.subscribe(base + 'events', base + 'fx')
        await this.subscribeSocial()
        if (!this.readers.size) return
        this.live = true
        for (const reader of this.readers) {
          void reader.check()
          reader.enqueue(subscribed)
        }
      } catch {
        if (this.readers.size) this.redis.disconnect(true)
      }
    })
    this.redis.on('error', () => this.offline())
    this.redis.on('close', () => this.offline())
    this.redis.on('message', (channel, raw) => {
      if (!this.live || raw.length > 256 * 1024) return
      let event: Broadcast
      try {
        event = JSON.parse(raw)
      } catch {
        return
      }
      if (event?.instanceId !== id || event.version !== 1 || !Number.isSafeInteger(event.revision))
        return
      if (
        event.type === 'social'
          ? channel !== this.social
          : event.type === 'trajectory'
            ? channel !== base + 'fx'
            : channel !== base + 'events' || !event.data?.state
      )
        return
      for (const reader of this.readers) reader.deliver(event, raw)
    })
  }
  private offline() {
    this.live = false
    for (const reader of this.readers) reader.write(offline)
  }
  add(reader: Reader) {
    this.readers.add(reader)
    if (this.live) {
      if (reader.isPlayer) void this.subscribeSocial()
      reader.write(subscribed)
    }
  }
  close() {
    this.redis.disconnect()
    for (const reader of this.readers) reader.socket.terminate()
  }
}

export function streams(server: Server, client: AdapterClient) {
  const feeds = new Map<string, Feed>()
  const ws = new WebSocketServer({ noServer: true, maxPayload: 512, perMessageDeflate: false })
  server.on('upgrade', (req, socket, head) => {
    let valid = false
    try {
      valid = new URL(req.headers.origin ?? '').host === req.headers.host
    } catch {
      /* requête sans origine */
    }
    if (!valid || req.url !== '/stream' || ws.clients.size >= 512) {
      socket.destroy()
      return
    }
    ws.handleUpgrade(req, socket, head, (s) => ws.emit('connection', s, req))
  })
  ws.on('connection', (socket) => {
    const timeout = setTimeout(() => socket.terminate(), 5500)
    socket.on('error', () => socket.terminate())
    socket.once('close', () => clearTimeout(timeout))
    socket.once('message', async (raw) => {
      try {
        const { gameId, token } = JSON.parse(raw.toString())
        if (
          typeof gameId !== 'string' ||
          !/^\d{6}$/.test(gameId) ||
          typeof token !== 'string' ||
          !/^[\w-]{43}$/.test(token)
        ) {
          socket.close(4401)
          return
        }
        const { state, credentials } = await client.verify(gameId, token)
        if (socket.readyState !== WebSocket.OPEN) return
        clearTimeout(timeout)
        const id = state.instanceId
        const feed = feeds.get(id) ?? new Feed(id, credentials)
        feeds.set(id, feed)
        const reader = new Reader(socket, client, token, state)
        feed.add(reader)
        socket.on('message', () => socket.close(1008))
        socket.once('close', () => {
          feed.readers.delete(reader)
          if (!feed.readers.size) {
            feeds.delete(id)
            feed.close()
          }
        })
      } catch (error) {
        reject(socket, error)
      }
    })
  })
  const timer = setInterval(() => {
    for (const feed of feeds.values())
      for (const reader of feed.readers) {
        if (!reader.alive) reader.socket.terminate()
        else {
          reader.alive = false
          reader.socket.ping()
          void reader.check()
        }
      }
  }, 10000).unref()
  return () => {
    clearInterval(timer)
    for (const feed of feeds.values()) feed.close()
    for (const socket of ws.clients) socket.terminate()
    ws.close()
  }
}
