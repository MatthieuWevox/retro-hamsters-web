import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import { resolve } from 'node:path'
import { AdapterClient } from './adapter.js'
import { streams } from './streams.js'

export async function server(serveFiles = true) {
  const app = Fastify({ logger: false, bodyLimit: 2048, requestTimeout: 10000 })
  const client = new AdapterClient()
  const close = streams(app.server, client)
  app.addHook('preClose', async () => close())
  // Ne jamais renvoyer un fragment de formulaire ni le détail d'une erreur de décodage.
  app.setErrorHandler((error, _request, reply) => {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 413)
      return reply.code(413).send({
        version: 2,
        error: { code: 'TOO_LARGE', message: 'Corps de requête trop long.' },
      })
    if (status && status < 500)
      return reply.code(400).send({
        version: 2,
        error: { code: 'INVALID_REQUEST', message: 'Format de requête invalide.' },
      })
    return reply.code(500).send({
      version: 2,
      error: { code: 'INTERNAL', message: 'Erreur de la passerelle.' },
    })
  })
  app.addHook('onRequest', async (req, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('Referrer-Policy', 'no-referrer')
    reply.header(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    )
    if (req.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store')
  })
  app.route({
    method: ['POST', 'PATCH', 'GET'],
    url: '/api/v2/*',
    async handler(req, reply) {
      // Liste fermée. En particulier, /adapters et les en-têtes privés ne sont jamais relayés.
      const path = req.url.slice('/api/v2'.length)
      if (
        !(req.method === 'GET' && path === '/physics') &&
        !/^\/games(?:\/\d{6}\/(?:join|spectate|state|code|settings|me|start|actions|heartbeat|resume|leave|social))?$/.test(
          path,
        )
      ) {
        return reply
          .code(404)
          .send({ version: 2, error: { code: 'INVALID_REQUEST', message: 'Route inconnue.' } })
      }
      try {
        const result = await client.forward(path, req.method, req.body, req.headers.authorization)
        return reply.code(result.status).send(result.body)
      } catch {
        return reply
          .code(503)
          .send({ version: 2, error: { code: 'UNAVAILABLE', message: 'Serveur de jeu inaccessible.' } })
      }
    },
  })
  app.get('/health', async () => ({ ok: true }))
  if (serveFiles) await app.register(fastifyStatic, { root: resolve('dist') })
  return app
}
