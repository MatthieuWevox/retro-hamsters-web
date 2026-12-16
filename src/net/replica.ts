import type { GameEvent, State } from '../../shared/contract'

const limit = 32

// Une instance possède une seule réplique, indépendante du rendu et des réponses aux commandes.
// false demande une relecture HTTP. Un trou n'autorise jamais un saut de révision sur le flux.
export class Replica {
  state?: State
  private pending = new Map<number, GameEvent>()
  private loading = true
  private newest = 0

  constructor(
    private instanceId: string,
    private apply: (state: State, event?: GameEvent) => void,
  ) {}

  begin() {
    this.loading = true
  }

  get waitingForSnapshot() {
    return this.loading || (this.state?.revision ?? 0) < this.newest
  }

  accept(event: GameEvent) {
    if (event.instanceId !== this.instanceId || event.revision <= (this.state?.revision ?? 0))
      return true
    if (
      event.version !== 2 ||
      event.data.state.version !== 2 ||
      event.data.state.instanceId !== this.instanceId ||
      event.data.state.revision !== event.revision
    )
      return false
    this.newest = Math.max(this.newest, event.revision)
    // Même si une file déborde pendant un GET lent, retenir la dernière révision vue.
    if (!this.pending.has(event.revision) && this.pending.size >= limit) this.pending.clear()
    this.pending.set(event.revision, event)
    return this.loading || this.flush()
  }

  install(state: State) {
    if (state.instanceId !== this.instanceId || state.version !== 2) return false
    this.loading = false
    if (!this.state || state.revision >= this.state.revision) {
      this.state = state
      this.apply(state)
    }
    for (const n of this.pending.keys()) if (n <= this.state.revision) this.pending.delete(n)
    return this.flush()
  }

  private flush() {
    if (!this.state) return false
    let next: GameEvent | undefined
    while ((next = this.pending.get(this.state.revision + 1))) {
      this.pending.delete(next.revision)
      this.state = next.data.state
      this.apply(this.state, next)
    }
    return !this.waitingForSnapshot
  }
}
