import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, expect, it } from 'vitest'
import WebSocket from 'ws'
import { Bot } from '@shared/engine/bot'
import { DEFAULT_CONFIG } from '@shared/engine/room'
import type { ServerMessage } from '@shared/protocol'
import { createApp, type App } from './app'
import { parseMessage } from './parse'

let app: App
let base: string

beforeAll(async () => {
  app = await createApp()
  await new Promise<void>((resolve) => app.server.listen(0, resolve))
  base = `localhost:${(app.server.address() as AddressInfo).port}`
})
afterAll(() => app.shutdown())

async function open() {
  const socket = new WebSocket(`ws://${base}/api/ws`)
  await new Promise((resolve) => socket.once('open', resolve))
  const inbox: ServerMessage[] = []
  socket.on('message', (data) => inbox.push(JSON.parse(String(data)) as ServerMessage))
  const until = async (find: (m: ServerMessage) => boolean, ms = 4000) => {
    const end = Date.now() + ms
    while (Date.now() < end) {
      const found = inbox.find(find)
      if (found) return found
      await new Promise((resolve) => setTimeout(resolve, 5))
    }
    throw new Error(`Never arrived. Got: ${inbox.map((m) => m.type).join(', ')}`)
  }
  return { socket, inbox, until, send: (m: unknown) => socket.send(JSON.stringify(m)) }
}

it('answers health checks and unknown paths', async () => {
  expect(await (await fetch(`http://${base}/api/health`)).json()).toMatchObject({ ok: true })
  expect((await fetch(`http://${base}/nope`)).status).toBe(404)
})

it('shrugs off malformed messages', async () => {
  const { socket, inbox, until, send } = await open()
  for (const raw of ['', '{', 'null', '[]', '42', '{"type":"join"}', '{"type":"__proto__"}']) {
    socket.send(raw)
  }
  send({ type: 'join', roomId: '../../etc', nickname: 'x' })
  send({ type: 'ping' })
  await until((m) => m.type === 'pong')
  expect(inbox.filter((m) => m.type === 'error')).toHaveLength(8)
  socket.close()
})

it('accepts the messages it should', () => {
  expect(parseMessage('{"type":"join","roomId":"WOLF-42","nickname":"Ann"}')).not.toBeNull()
  expect(parseMessage('{"type":"join","roomId":"wolf 42","nickname":"Ann"}')).toBeNull()
  expect(parseMessage('{"type":"ready"}')).not.toBeNull()
})

it('plays a real match over real sockets', async () => {
  const seats = [await open(), await open()] as const
  seats.forEach((seat) => {
    const bot = new Bot((message) => {
      // The host sets a quick match before either of them agrees to it.
      if (message.type !== 'ready' || configured) seat.send(message)
    })
    seat.socket.on('message', (data) => bot.receive(JSON.parse(String(data)) as ServerMessage))
    seat.socket.on('close', () => bot.dispose())
  })
  let configured = false
  seats[0].send({ type: 'join', roomId: 'FAST-1', nickname: 'Ann' })
  await seats[0].until((m) => m.type === 'welcome')
  seats[1].send({ type: 'join', roomId: 'FAST-1', nickname: 'Bob' })
  await seats[0].until((m) => m.type === 'room' && m.room.players.length === 2)
  configured = true
  seats[0].send({ type: 'config', config: { ...DEFAULT_CONFIG, bestOf: 3, games: ['coinflip'] } })

  const end = await seats[1].until((m) => m.type === 'room' && m.room.phase === 'match_end', 60_000)
  if (end.type !== 'room') throw new Error('unreachable')
  const { match } = end.room
  expect(match!.scores[match!.winnerId!]).toBe(2)
  seats.forEach((seat) => seat.socket.close())
}, 70_000)
