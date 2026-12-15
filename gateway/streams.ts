import { Redis } from 'ioredis'
import { WebSocket, WebSocketServer } from 'ws'
import type { Server } from 'node:http'
import type { Adapter, GameEvent, State } from '../shared/contract.js'
import { AccessError, type AdapterClient } from './adapter.js'
import { config } from './config.js'

const subscribed = JSON.stringify({ type: 'subscribed' })
const offline = JSON.stringify({ type: 'offline' })
const accessChanges = new Set(['joined', 'resumed', 'paused', 'presenceChanged'])

function reject(socket: WebSocket, error: unknown) {
  if (error instanceof AccessError && [401, 403, 404, 409].includes(error.status)) {
    socket.close(error.status === 403 ? 4403 : 4401)
  } else socket.close(1013)
}

// Chaque sortie a sa propre limite. Un lecteur lent repart d'un instantané sans bloquer les autres.
class Reader {
  private queue: string[] = []
  private pending = false
  private accessRevision: number
  private confirmed: number
  alive = true
  constructor(
    readonly socket: WebSocket,
    private client: AdapterClient,
    private key: string,
    private state: State,
  ) {
    this.confirmed = this.accessRevision = state.revision
    socket.on('pong', () => {
      this.alive = true
    })
  }
  write(raw: string) {
    if (this.socket.readyState !== WebSocket.OPEN) return
    if (this.socket.bufferedAmount > 128 * 1024) {
      this.socket.terminate()
      return
    }
    this.socket.send(raw)
  }
  enqueue(message: string, verifyAt = 0) {
    this.accessRevision = Math.max(this.accessRevision, verifyAt)
    if (this.pending || this.accessRevision > this.confirmed) {
      if (this.queue.length >= 12) {
        this.socket.close(1013)
        return
      }
      this.queue.push(message)
      if (!this.pending) void this.check()
    } else this.write(message)
  }
  async check() {
    if (this.pending || this.socket.readyState !== WebSocket.OPEN) return
    this.pending = true
    try {
      const { state } = await this.client.verify(this.state.gameId, this.key)
      if (state.instanceId !== this.state.instanceId || state.revision < this.accessRevision) {
        this.socket.close(1013)
        return
      }
      this.confirmed = state.revision
      for (const item of this.queue) this.write(item)
    } catch (error) {
      reject(this.socket, error)
    } finally {
      this.queue = []
      this.pending = false
    }
  }
}

// Une connexion de lecture par instance, mutualisée entre les navigateurs de cette partie.
class Feed {
  readonly readers = new Set<Reader>()
  private redis: Redis
  private live = false
  constructor(id: string, credentials: Adapter) {
    const base = 'rh:game:' + id + ':'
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
        await this.redis.subscribe(base + 'events', base + 'fx', base + 'social')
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
      let event: GameEvent
      try {
        event = JSON.parse(raw)
      } catch {
        return
      }
      if (event.instanceId !== id || event.version !== 1) return
      const verifyAt = channel === base + 'events' && accessChanges.has(event.type) ? event.revision : 0
      for (const reader of this.readers) reader.enqueue(raw, verifyAt)
    })
  }
  private offline() {
    this.live = false
    for (const reader of this.readers) reader.write(offline)
  }
  add(reader: Reader) {
    this.readers.add(reader)
    if (this.live) reader.write(subscribed)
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
