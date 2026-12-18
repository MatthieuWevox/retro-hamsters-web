import type { Admission, Join, Offer, Physics, Problem, Spectate } from '../../shared/contract'

export class RequestError extends Error {
  constructor(
    public code: Problem['error']['code'],
    message: string,
  ) {
    super(message)
  }
}
async function api<T>(path: string, method: string, body?: unknown, token?: string): Promise<T> {
  try {
    const response = await fetch('/api/v2' + path, {
      method,
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }),
      },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
    const data = await response.json()
    if (!response.ok)
      throw new RequestError(
        data.error?.code ?? 'INVALID_REQUEST',
        data.error?.message ?? 'Requête invalide.',
      )
    return data
  } catch (error) {
    if (error instanceof RequestError) throw error
    throw new RequestError('UNAVAILABLE', 'Serveur injoignable. Reconnexion en cours…')
  }
}

export const request = <T>(path: string, method: string, body?: unknown, token?: string) =>
  api<T>('/games' + path, method, body, token)

export const physicsSettings = () => api<Physics>('/physics', 'GET')

export const create = (name: string) => request<Admission>('', 'POST', { name })
export const join = (id: string, input: Join) =>
  request<Admission | Offer>('/' + id + '/join', 'POST', input)
export const spectate = (id: string, input: Spectate) =>
  request<Admission>('/' + id + '/spectate', 'POST', input)

const key = 'rh.game.v2'
export type LocalSession = Admission & { resumeId?: string }

export function remember(session: Admission | null, resumeId?: string) {
  try {
    if (session)
      sessionStorage.setItem(key, JSON.stringify({ ...session, resumeId, password: undefined }))
    else sessionStorage.removeItem(key)
  } catch {
    /* La session reste jouable lorsque le stockage est désactivé. */
  }
}
export function recall(): LocalSession | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (data?.version !== 2) return null
    if (data?.resumeId !== undefined && !/^[\w-]{43}$/.test(data.resumeId)) return null
    if (/^\d{6}$/.test(data?.gameId) && /^[\w-]{43}$/.test(data?.token)) return data
  } catch {
    /* État absent ou incompatible. */
  }
  return null
}
