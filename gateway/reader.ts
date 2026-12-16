import { WebSocket } from 'ws'
import type { Access, GameEvent, FxEvent, SocialEvent } from '../shared/contract.js'
import { AccessError } from './adapter.js'

export type Broadcast = GameEvent | FxEvent | SocialEvent
type Verifier = { verify(id: string, key: string): Promise<{ state: Access }> }

const accessChanges = new Set(['resumed', 'paused', 'presenceChanged', 'settingsChanged'])

export function reject(socket: WebSocket, error: unknown) {
  if (error instanceof AccessError && [401, 403, 404, 409].includes(error.status)) {
    socket.close(error.status === 403 ? 4403 : 4401)
  } else socket.close(1013)
}

// Chaque sortie a sa propre limite. Un lecteur lent repart d'un instantané sans bloquer les autres.
export class Reader {
  private queue: string[] = []
  private pending = false
  private accessRevision: number
  private confirmed: number
  private lastRevision: number
  private spectators?: number
  alive = true
  constructor(
    readonly socket: WebSocket,
    private client: Verifier,
    private key: string,
    private state: Access,
  ) {
    this.lastRevision = this.confirmed = this.accessRevision = state.revision
    socket.on('pong', () => {
      this.alive = true
    })
  }
  get isPlayer() {
    return this.state.role === 'player'
  }
  deliver(event: Broadcast, raw: string) {
    const { revision, type } = event
    if (event.instanceId !== this.state.instanceId || revision < this.state.revision) return
    if (type === 'social' && !this.isPlayer) return
    // Un message social reprend la révision courante. L'effet précède immédiatement
    // l'état associé. Un trou sur n'importe lequel des canaux peut masquer une révocation.
    let check = revision > this.lastRevision + (type === 'social' ? 0 : 1)
    if (type !== 'social' && type !== 'trajectory') {
      if (revision <= this.lastRevision) return
      const count = event.data.state.spectators
      // Une arrivée seule ne retire aucune session. Cette déduction n'est possible
      // qu'avec deux états consécutifs de la même instance.
      const joined =
        type === 'presenceChanged' && this.spectators !== undefined && count === this.spectators + 1
      if (accessChanges.has(type) && !joined) check = true
      this.lastRevision = revision
      this.spectators = count
    }
    this.enqueue(raw, check ? revision : 0)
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
    if (this.socket.readyState !== WebSocket.OPEN) return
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
      do {
        const requested = this.accessRevision
        const { state } = await this.client.verify(this.state.gameId, this.key)
        if (this.socket.readyState !== WebSocket.OPEN) return
        if (
          state.instanceId !== this.state.instanceId ||
          state.role !== this.state.role ||
          state.seat !== this.state.seat ||
          state.revision < requested
        ) {
          this.socket.close(1013)
          return
        }
        this.confirmed = state.revision
        // Une autre révision sensible peut avoir été publiée pendant le GET.
      } while (this.confirmed < this.accessRevision)
      for (const item of this.queue) this.write(item)
    } catch (error) {
      reject(this.socket, error)
    } finally {
      this.queue = []
      this.pending = false
    }
  }
}
