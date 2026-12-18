import type {
  Ack,
  Action,
  ActionAck,
  Admission,
  EditPlayer,
  EditSettings,
  FxEvent,
  GameEvent,
  PrivateCode,
  Social,
  SocialEvent,
  State,
} from '../../shared/contract'
import { remember, request, RequestError, type LocalSession } from './http'
import { Replica } from './replica'

type WithoutIds<T> = T extends Action ? Omit<T, 'turnId' | 'commandId'> : never
export type Intent = WithoutIds<Action>
type View = {
  session: Admission
  state?: State
  privateCode?: string
  stream: 'connecting' | 'lost' | 'live'
  offline: boolean
  offset: number
  notice?: string
  message?: SocialEvent
  change?: GameEvent
  effect?: FxEvent
  fuseEnd?: number
}

function commandId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) =>
    x.toString(16).padStart(8, '0'),
  ).join('')
}

// Une réponse associée à un ancien jeton ne peut ni clôturer ni modifier la nouvelle session.
class Superseded extends Error {}

export class Link {
  private view: View
  private subscribers = new Set<() => void>()
  private replica: Replica
  private socket?: WebSocket
  private closed = false
  private resuming = false
  private resumeId?: string
  private needsResume = false
  private resumed = false
  private syncing = false
  private repeatSync = false
  private heartbeatTimer?: number
  private pulseMs = 5000
  private generation = 0
  private pulsing = false
  private reconnectTimer?: number
  private dismissTimer?: number
  private fx?: FxEvent
  private undoTimer?: number

  constructor(
    saved: LocalSession,
    private exit: (notice?: string) => void,
  ) {
    const { resumeId, ...session } = saved
    this.resumeId = resumeId
    this.view = {
      session,
      stream: 'connecting',
      offline: false,
      offset: 0,
      privateCode: session.role === 'player' ? session.password : undefined,
    }
    this.replica = new Replica(session.instanceId, (state, event) => {
      if (state.rules.heartbeatMs !== this.pulseMs) this.schedule(state.rules.heartbeatMs)
      const isHost = state.phase === 'lobby' && state.host === this.view.session.seat
      const previous = this.view.state
      const effect = this.fx?.revision === event?.revision ? this.fx : undefined
      const action = event?.data.action
      const sameResolution =
        previous?.phase === 'resolving' && previous.resolutionUntil === state.resolutionUntil
      const fuseEnd =
        action?.kind === 'grenade' && !action.impact && effect
          ? state.serverTime + effect.durationMs
          : sameResolution && !action
            ? this.view.fuseEnd
            : undefined
      this.update({
        state,
        change: event,
        effect,
        fuseEnd,
        privateCode: isHost ? this.view.privateCode : undefined,
        offset: state.serverTime - Date.now(),
      })
      if (state.phase === 'playing') {
        const { session } = this.view
        if (session.role === 'player' && (this.resumed || !previous)) {
          this.notify('Place reprise · Tu joues sous le nom de ' + session.name)
        } else if (previous?.phase === 'paused' && previous.turn?.id === state.turn?.id) {
          this.notify('Partie reprise · Équipe ' + state.turn!.seat)
        }
      }
      this.resumed = false
      if (isHost && !this.view.privateCode) void this.code()
    })
  }
  get = () => this.view
  subscribe = (notify: () => void) => {
    this.subscribers.add(notify)
    return () => {
      this.subscribers.delete(notify)
    }
  }
  private update(patch: Partial<View>) {
    if (this.closed) return
    this.view = { ...this.view, ...patch }
    this.subscribers.forEach((cb) => cb())
  }
  notify = (notice: string) => {
    this.update({ notice })
    clearTimeout(this.dismissTimer)
    this.dismissTimer = window.setTimeout(() => this.update({ notice: undefined }), 4500)
  }
  private async call<T>(suffix: string, method = 'POST', data?: unknown) {
    const { gameId, token } = this.view.session
    const generation = this.generation
    try {
      const result = await request<T>('/' + gameId + '/' + suffix, method, data, token)
      if (this.closed || generation !== this.generation) throw new Superseded()
      return result
    } catch (error) {
      if (this.closed || generation !== this.generation) throw new Superseded()
      throw error
    }
  }
  private handle(error: unknown) {
    if (this.closed || this.resuming || error instanceof Superseded) return
    if (error instanceof RequestError) {
      switch (error.code) {
        case 'SESSION_AWAY':
          void this.resume()
          return
        case 'SESSION_INVALID':
        case 'GAME_NOT_FOUND':
          this.stop(error.message)
          return
        case 'UNAVAILABLE':
          this.update({ offline: true })
          return
      }
    }
    this.notify(error instanceof Error ? error.message : 'Erreur de communication.')
  }
  private async code() {
    try {
      const data = await this.call<PrivateCode>('code', 'GET')
      if (this.view.state?.phase === 'lobby') this.update({ privateCode: data.password })
    } catch (error) {
      this.handle(error)
    }
  }

  private schedule(ms: number) {
    this.pulseMs = ms
    clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = window.setInterval(this.pulse, ms)
  }

  start(restore = false) {
    remember(this.view.session, this.resumeId)
    this.schedule(this.pulseMs)
    window.addEventListener('online', this.pulse)
    document.addEventListener('visibilitychange', this.visible)
    if (restore) void this.resume()
    else {
      this.connect()
      void this.sync()
    }
  }
  private visible = () => {
    if (!document.hidden) {
      void this.pulse()
      void this.sync()
    }
  }
  private pulse = async () => {
    if (this.closed || this.resuming || this.pulsing) return
    if (this.needsResume) return void this.resume()
    this.pulsing = true
    try {
      const wasOffline = this.view.offline
      const sent = Date.now()
      const ack = await this.call<Ack>('heartbeat')
      if (ack.instanceId !== this.view.session.instanceId) return this.stop('La partie a été remplacée.')
      this.update({ offline: false, offset: ack.serverTime - Math.round((sent + Date.now()) / 2) })
      if (
        wasOffline ||
        this.replica.waitingForSnapshot ||
        ack.revision > (this.view.state?.revision ?? 0)
      )
        void this.sync()
    } catch (error) {
      this.handle(error)
    } finally {
      this.pulsing = false
    }
  }
  private async resume() {
    if (this.closed || this.resuming) return
    this.resuming = this.needsResume = true
    this.generation++
    this.unplug()
    try {
      // Garder le même identifiant jusqu'à l'accusé, même si l'onglet est rechargé entre deux essais.
      this.resumeId ??= btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '')
      remember(this.view.session, this.resumeId)
      const session = await this.call<Admission>('resume', 'POST', { resumeId: this.resumeId })
      if (this.closed) return
      this.resumeId = undefined
      this.resumed = true
      remember(session)
      this.update({ session, offline: false, stream: 'connecting' })
      this.needsResume = false
      this.connect()
    } catch (error) {
      this.resuming = false
      this.handle(error)
      return
    } finally {
      this.resuming = false
    }
    void this.sync()
  }
  private async sync() {
    if (this.closed || this.resuming || this.needsResume) return
    if (this.syncing) {
      this.repeatSync = true
      return
    }
    this.syncing = true
    this.replica.begin()
    try {
      const state = await this.call<State>('state', 'GET')
      if (state.instanceId !== this.view.session.instanceId)
        return this.stop('La partie a été remplacée.')
      if (!this.replica.install(state)) this.repeatSync = true
      this.update({ offline: false })
    } catch (error) {
      this.handle(error)
    } finally {
      this.syncing = false
      if (this.repeatSync) {
        this.repeatSync = false
        window.setTimeout(() => this.sync(), 50)
      }
    }
  }
  private unplug() {
    clearTimeout(this.reconnectTimer)
    if (this.socket) {
      this.socket.onopen = null
      this.socket.onclose = null
      this.socket.onmessage = null
      this.socket.close()
      this.socket = undefined
    }
  }
  private connect() {
    if (this.closed) return
    this.unplug()
    const ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/stream',
    )
    this.socket = ws
    ws.onopen = () => {
      const { gameId, token } = this.view.session
      ws.send(JSON.stringify({ gameId, token }))
    }
    ws.onclose = (e) => {
      if (this.closed) return
      this.update({ stream: 'lost' })
      if (e.code === 4403) {
        void this.resume()
        return
      }
      if (e.code === 4401) void this.pulse()
      this.reconnectTimer = window.setTimeout(() => this.connect(), 1800)
    }
    ws.onmessage = (e) => {
      const event: GameEvent | FxEvent | SocialEvent | { type: 'subscribed' } | { type: 'offline' } =
        JSON.parse(e.data)
      if (event.type === 'subscribed') {
        this.update({ stream: 'live' })
        void this.sync()
      } else if (event.type === 'offline') this.update({ stream: 'lost' })
      else if (event.instanceId === this.view.session.instanceId) {
        if (event.type === 'trajectory') this.fx = event
        else if (event.type === 'social') {
          this.update({ message: event })
          clearTimeout(this.undoTimer)
          this.undoTimer = window.setTimeout(() => this.update({ message: undefined }), 3800)
        } else if (!this.replica.accept(event)) void this.sync()
      }
    }
  }
  private async send(path: string, body?: unknown, method = 'POST') {
    if (this.closed || this.resuming || this.needsResume) return false
    try {
      const ack = await this.call<Ack | ActionAck>(path, method, body)
      // L'accusé n'est jamais appliqué. Un seul rattrapage si l'événement manque.
      if (path !== 'social')
        window.setTimeout(
          () => {
            if (ack.revision > (this.view.state?.revision ?? 0)) void this.sync()
          },
          this.view.stream === 'live' ? 350 : 0,
        )
      return true
    } catch (error) {
      this.handle(error)
      if (error instanceof RequestError && error.code === 'STALE_TURN') void this.sync()
      return false
    }
  }
  me = (input: EditPlayer) => this.send('me', input, 'PATCH')
  settings = async (input: EditSettings) => {
    if (await this.send('settings', input, 'PATCH')) {
      if (input.password) this.update({ privateCode: input.password })
      return true
    }
    return false
  }
  launch = () => this.send('start')
  social = (input: Social) => this.send('social', input)
  act = (intent: Intent) => {
    const turn = this.view.state?.turn
    if (
      !turn ||
      this.view.offline ||
      this.view.state?.phase !== 'playing' ||
      turn.seat !== this.view.session.seat
    )
      return Promise.resolve(false)
    return this.send('actions', { ...intent, turnId: turn.id, commandId: commandId() })
  }
  leave = async () => {
    try {
      await this.call('leave')
    } catch {
      /* Départ hors ligne, l'absence sera constatée par le serveur. */
    }
    this.stop()
  }
  stop(notice?: string) {
    if (this.closed) return
    this.closed = true
    this.unplug()
    clearInterval(this.heartbeatTimer)
    clearTimeout(this.dismissTimer)
    clearTimeout(this.undoTimer)
    window.removeEventListener('online', this.pulse)
    document.removeEventListener('visibilitychange', this.visible)
    remember(null)
    this.exit(notice)
  }
}
export type LinkView = ReturnType<Link['get']>
