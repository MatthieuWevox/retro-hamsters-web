import { config } from './config.js'
import { server } from './server.js'

const app = await server()
await app.listen({ host: config.host, port: config.port })
console.log('Retro Hamsters · http://localhost:' + config.port)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close())
