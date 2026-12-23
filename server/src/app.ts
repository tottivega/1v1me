import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'
import { errorMessage, Hub } from './hub'
import type { Directory } from './directory'
import { MemoryDirectory } from './directory'
import { parseMessage } from './parse'
import { RateLimit } from './rateLimit'

const PING_EVERY_MS = 20_000
const MAX_MESSAGE_BYTES = 4096

export interface AppOptions {
  /** Defaults to a single process, or Redis when a URL is given. */
  redisUrl?: string
  /** Handles requests that are not the API, such as the built client. */
  fallback?: (req: IncomingMessage, res: ServerResponse) => void
}

export interface App {
  server: Server
  sockets: WebSocketServer
  hub: Hub
  shutdown(): Promise<void>
}

export async function createApp(options: AppOptions = {}): Promise<App> {
  const hub = new Hub(await openDirectory(options.redisUrl))
  await hub.start()

  const server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0]
    if (path === '/api/health') return json(res, { ok: true, rooms: hub.roomCount })
    if (path === '/api/rooms') {
      hub.openRooms().then(
        (rooms) => json(res, { rooms: rooms.slice(0, 30) }),
        (error: unknown) => {
          console.error('[rooms]', error)
          json(res, { error: 'unavailable' }, 503)
        },
      )
      return
    }
    if (options.fallback) return options.fallback(req, res)
    json(res, { error: 'not found' }, 404)
  })

  const sockets = new WebSocketServer({ server, maxPayload: MAX_MESSAGE_BYTES })
  sockets.on('connection', (socket) => serve(hub, socket))

  return {
    server,
    sockets,
    hub,
    async shutdown() {
      await hub.shutdown()
      for (const socket of sockets.clients) socket.close(1012, 'restarting')
      server.close()
    },
  }
}

function serve(hub: Hub, socket: WebSocket): void {
  // Click Speed is the busiest thing a person can do, at 20 messages a second.
  const limit = new RateLimit(40, 60)
  let alive = true
  let warned = false

  const session = hub.connect((message) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message))
  })

  socket.on('message', (data) => {
    if (!limit.take()) {
      if (!warned) session.send(errorMessage('rate_limited'))
      warned = true
      return
    }
    warned = false
    const message = parseMessage(String(data))
    if (message) hub.receive(session.id, message)
    else session.send(errorMessage('bad_message'))
  })

  // Phones vanish without closing the socket, so check that someone is there.
  const pinger = setInterval(() => {
    if (!alive) return socket.terminate()
    alive = false
    socket.ping()
  }, PING_EVERY_MS)
  socket.on('pong', () => (alive = true))
  socket.on('error', (error) => console.error('[socket]', error.message))
  socket.on('close', () => {
    clearInterval(pinger)
    hub.disconnect(session.id)
  })
}

async function openDirectory(redisUrl: string | undefined): Promise<Directory> {
  if (!redisUrl) return new MemoryDirectory()
  const { RedisDirectory } = await import('./redisDirectory')
  return RedisDirectory.connect(redisUrl)
}

function json(res: ServerResponse, body: unknown, status = 200): void {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}
