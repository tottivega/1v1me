// The whole backend as one Vercel Function. `npm run build` produces the bundle it imports.
import { createApp } from '../server/dist/app.js'

if (!process.env.REDIS_URL) {
  console.warn('No REDIS_URL: two players only meet if they land on the same instance.')
}

const app = await createApp({ redisUrl: process.env.REDIS_URL })

export default app.server
