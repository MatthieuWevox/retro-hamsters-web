import type { GameEvent, State } from '../../shared/contract'

export class Replica {
  state?: State
  private pending = new Map<number, GameEvent>()
  private loading = true
  constructor(
    private instanceId: string,
    private apply: (state: State, event?: GameEvent) => void,
  ) {}
  begin() {
    this.loading = true
  }
  accept(event: GameEvent) {
    if (
      event.instanceId !== this.instanceId ||
      event.revision !== event.data.state.revision ||
      event.revision <= (this.state?.revision ?? 0)
    )
      return true
    if (this.pending.size >= 32) this.pending.clear()
    this.pending.set(event.revision, event)
    return this.loading || this.flush()
  }
  install(state: State) {
    if (state.instanceId !== this.instanceId) return false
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
    return this.pending.size === 0
  }
}
