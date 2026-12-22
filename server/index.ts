import { createApp } from './src/app'
import { serveClient } from './src/serveClient'

const port = Number(process.env.PORT) || 3001

const app = await createApp({
  redisUrl: process.env.REDIS_URL,
  fallback: serveClient(new URL('../client/dist/', import.meta.url)),
})

app.server.listen(port, () => console.log(`1v1 ME is listening on http://localhost:${port}`))

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => void app.shutdown().finally(() => process.exit(0)))
}
