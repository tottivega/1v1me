import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import { DEFAULT_CONFIG } from '@shared/engine/room'
import type { ClientMessage, RoomView, ServerMessage } from '@shared/protocol'
import { createApp, type App } from './app'

const redisUrl = process.env.TEST_REDIS_URL

/** Two servers that share nothing but Redis. Set TEST_REDIS_URL to run. */
describe.skipIf(!redisUrl)('two servers over Redis', () => {
  const apps: App[] = []
  const roomId = `T-${Date.now()}`

  beforeAll(async () => {
    for (let i = 0; i < 2; i++) {
      const app = await createApp({ redisUrl })
      await new Promise<void>((resolve) => app.server.listen(0, resolve))
      apps.push(app)
    }
  })
  afterAll(() => Promise.all(apps.map((app) => app.shutdown())))

  async function open(app: App) {
    const socket = new WebSocket(`ws://localhost:${(app.server.address() as AddressInfo).port}`)
    await new Promise((resolve) => socket.once('open', resolve))
    const inbox: ServerMessage[] = []
    socket.on('message', (data) => inbox.push(JSON.parse(String(data)) as ServerMessage))
    const room = () =>
      (inbox.findLast((m) => m.type === 'room') as { room: RoomView } | undefined)?.room
    const until = async (ok: (room: RoomView) => unknown, ms = 20_000) => {
      const end = Date.now() + ms
      while (Date.now() < end) {
        const now = room()
        if (now && ok(now)) return now
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
      throw new Error(`Timed out. Last room: ${JSON.stringify(room())}`)
    }
    const token = () => (inbox.find((m) => m.type === 'welcome') as { token: string }).token
    return { socket, until, token, send: (m: ClientMessage) => socket.send(JSON.stringify(m)) }
  }

  it('plays across servers, moves house, and lets the host player return', async () => {
    const ann = await open(apps[0]!)
    ann.send({ type: 'join', roomId, nickname: 'Ann' })
    await ann.until((room) => room.players.length === 1)
    ann.send({ type: 'config', config: { ...DEFAULT_CONFIG, open: true } })
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect((await apps[1]!.hub.openRooms()).map((room) => room.roomId)).toContain(roomId)

    const bob = await open(apps[1]!)
    bob.send({ type: 'join', roomId, nickname: 'Bob' })
    await ann.until((room) => room.players.length === 2)

    ann.send({ type: 'config', config: { ...DEFAULT_CONFIG, games: ['clickspeed'] } })
    await bob.until((room) => room.config.games.length === 1)
    ann.send({ type: 'ready', ready: true })
    bob.send({ type: 'ready', ready: true })
    await bob.until((room) => room.phase === 'playing')

    // Everyone on the hosting server leaves, so the other one takes over.
    const token = ann.token()
    ann.socket.terminate()
    await bob.until((room) => room.waitingFor !== null)
    await new Promise((resolve) => setTimeout(resolve, 2000))
    const again = await open(apps[1]!)
    again.send({ type: 'join', roomId, nickname: 'Ann', token })
    await bob.until((room) => room.waitingFor === null && room.phase === 'playing')
    expect(apps.map((app) => app.hub.roomCount)).toEqual([0, 1])
  }, 40_000)
})
