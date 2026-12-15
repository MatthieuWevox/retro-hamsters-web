import { createServer } from 'vite'
import { server } from './server.js'
const gateway = await server(false)
await gateway.listen({ host: '127.0.0.1', port: 3200 })
const vite = await createServer()
await vite.listen()
vite.printUrls()
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, async () => {
    await vite.close()
    await gateway.close()
  })
