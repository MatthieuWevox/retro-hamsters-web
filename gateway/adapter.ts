import type { Adapter, Problem, Access } from '../shared/contract.js'
import { config } from './config.js'

interface Answer {
  status: number
  body: unknown
}
const base = '/api/v1'

// L'inscription et l'accès Redis restent strictement côté Node.
export class AdapterClient {
  private registration?: Promise<Adapter>

  private async request(
    path: string,
    method: string,
    body?: unknown,
    auth?: string,
    adapter?: Adapter,
  ): Promise<Answer> {
    const response = await fetch(config.api + base + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(4500),
      headers: {
        ...(auth ? { Authorization: auth } : {}),
        ...(adapter ? { 'X-Adapter-Token': adapter.adapterToken } : {}),
        ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }),
      },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
    return { status: response.status, body: await response.json() }
  }
  credentials() {
    this.registration ??= this.request('/adapters', 'POST', {})
      .then((result) => {
        if (result.status !== 201) throw new Error('Inscription indisponible.')
        return result.body as Adapter
      })
      .catch((error) => {
        this.registration = undefined
        throw error
      })
    return this.registration
  }

  async forward(path: string, method: string, body?: unknown, auth?: string) {
    const admission = path === '/games' || /\/(join|spectate|resume)$/.test(path)
    if (!admission) return this.request(path, method, body, auth)
    const current = this.credentials()
    const result = await this.request(path, method, body, auth, await current)
    if (result.status !== 401 || (result.body as Problem).error.code !== 'ADAPTER_REQUIRED')
      return result
    // Seule une admission explicitement refusée avant exécution peut être rejouée.
    if (this.registration === current) this.registration = undefined
    return this.request(path, method, body, auth, await this.credentials())
  }

  async verify(gameId: string, token: string) {
    const credentials = await this.credentials()
    const result = await this.request(
      '/games/' + gameId + '/access',
      'GET',
      undefined,
      'Bearer ' + token,
      credentials,
    )
    if (result.status !== 200) throw new AccessError(result.status)
    return { state: result.body as Access, credentials }
  }
}
export class AccessError extends Error {
  constructor(public status: number) {
    super('Accès au flux indisponible.')
  }
}
