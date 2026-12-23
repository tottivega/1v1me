// The whole backend as one Vercel Function. `npm run build` produces the bundle it imports.
import { createApp } from '../server/dist/app.js'

const app = await createApp({ redisUrl: process.env.REDIS_URL })

export default app.server
