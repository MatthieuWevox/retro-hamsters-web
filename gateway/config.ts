import { existsSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile('.env')
export const config = {
  api: (process.env.API_URL ?? 'http://127.0.0.1:3100').replace(/\/$/, ''),
  redisHost: process.env.REDIS_HOST ?? '127.0.0.1',
  redisPort: Number(process.env.REDIS_PORT ?? 6379),
  port: Number(process.env.WEB_PORT ?? 5173),
  host: process.env.WEB_HOST ?? '0.0.0.0',
}
