// @vitest-environment happy-dom
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import NodeSocket from 'ws'
import type { ServerMessage } from '@shared/protocol'
import { createApp, type App } from '../../../server/src/app'
import { openSocket } from './connection'

let app: App
beforeEach(async () => {
  app = await createApp()
  await new Promise<void>((resolve) => app.server.listen(0, resolve))
  const { port } = app.server.address() as AddressInfo
  vi.stubEnv('VITE_SOCKET_URL', `ws://localhost:${port}/api/ws`)
  vi.stubGlobal('WebSocket', NodeSocket)
})
afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  await app.shutdown()
})

function join() {
  const inbox: ServerMessage[] = []
  const statuses: string[] = []
  let token: string | undefined
  const connection = openSocket({
    hello: () => ({ type: 'join', roomId: 'WOLF-1', nickname: 'Ann', token }),
    onStatus: (status) => statuses.push(status),
    onMessage: (message) => {
      if (message.type === 'welcome') token = message.token
      inbox.push(message)
    },
  })
  const welcomes = () => inbox.flatMap((m) => (m.type === 'welcome' ? [m.playerId] : []))
  return { connection, inbox, statuses, welcomes }
}

it('comes back to the same seat after the connection drops', async () => {
  const { connection, statuses, welcomes } = join()
  await vi.waitFor(() => expect(welcomes()).toHaveLength(1))
  sockets()[0]!.terminate()
  await vi.waitFor(() => expect(welcomes()).toHaveLength(2), 3000)
  expect(new Set(welcomes()).size).toBe(1)
  expect(statuses).toEqual(['online', 'offline', 'online'])
  connection.close()
})

it('replaces an ageing socket without anyone noticing', async () => {
  const { connection, inbox, statuses, welcomes } = join()
  await vi.waitFor(() => expect(welcomes()).toHaveLength(1))
  connection.refresh!()
  const now = performance.now()
  vi.spyOn(performance, 'now').mockImplementation(() => now + 200_000)
  connection.refresh!()
  await vi.waitFor(() => expect(welcomes()).toHaveLength(2))
  await vi.waitFor(() => expect(sockets()).toHaveLength(1))
  expect(new Set(welcomes()).size).toBe(1)
  expect(statuses).toEqual(['online'])
  expect(inbox.some((m) => m.type === 'error')).toBe(false)
  // The room never thought the player was gone.
  const rooms = inbox.flatMap((m) => (m.type === 'room' ? [m.room] : []))
  expect(rooms.every((room) => room.players[0]!.connected)).toBe(true)
  connection.close()
})

it('leaves nobody behind when closed in the middle of a replacement', async () => {
  const { connection, welcomes } = join()
  await vi.waitFor(() => expect(welcomes()).toHaveLength(1))
  const now = performance.now()
  vi.spyOn(performance, 'now').mockImplementation(() => now + 200_000)
  connection.refresh!()
  connection.send({ type: 'leave' })
  connection.close()
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(sockets()).toHaveLength(0)
  expect(app.hub.roomCount).toBe(0)
})

it('keeps the socket it has when a replacement is turned away', async () => {
  const holder = join()
  await vi.waitFor(() => expect(holder.welcomes()).toHaveLength(1))
  const inbox: ServerMessage[] = []
  // The second hello asks for a room that does not exist, so it is refused.
  let hellos = 0
  const connection = openSocket({
    hello: () => ({ type: 'watch', roomId: hellos++ === 0 ? 'WOLF-1' : 'NOPE-1' }),
    onStatus: () => {},
    onMessage: (message) => inbox.push(message),
  })
  await vi.waitFor(() => expect(inbox.some((m) => m.type === 'watching')).toBe(true))
  let ahead = 200_000
  const real = performance.now.bind(performance)
  vi.spyOn(performance, 'now').mockImplementation(() => real() + ahead)
  for (const attempt of [2, 3]) {
    connection.refresh!()
    await vi.waitFor(() => expect(hellos).toBe(attempt))
    await vi.waitFor(() => expect(sockets()).toHaveLength(2))
    ahead += 200_000
  }
  expect(inbox.some((m) => m.type === 'error')).toBe(false)
  holder.connection.close()
  connection.close()
})

/** Records every socket the client opens, and can keep one from hearing the server. */
function spyOnSockets() {
  const made: Array<NodeSocket & { deaf?: boolean; flush: () => void }> = []
  class Spied extends NodeSocket {
    deaf = false
    private held: unknown[][] = []
    constructor(url: string) {
      super(url)
      made.push(this)
    }
    override emit(event: string | symbol, ...args: unknown[]): boolean {
      if (event !== 'message' || !this.deaf) return super.emit(event, ...args)
      this.held.push(args)
      return true
    }
    flush() {
      this.deaf = false
      for (const args of this.held) this.emit('message', ...args)
    }
  }
  vi.stubGlobal('WebSocket', Spied)
  return made
}

async function halfReplaced() {
  const made = spyOnSockets()
  const player = join()
  await vi.waitFor(() => expect(player.welcomes()).toHaveLength(1))
  const real = performance.now.bind(performance)
  vi.spyOn(performance, 'now').mockImplementation(() => real() + 200_000)
  player.connection.refresh!()
  made[1]!.deaf = true
  // The server has given the seat to the replacement, which does not know yet.
  await new Promise((resolve) => setTimeout(resolve, 150))
  return { made, ...player }
}

it('comes back when a replacement dies after taking the seat', async () => {
  const { made, connection, inbox, welcomes } = await halfReplaced()
  made[1]!.terminate()
  await vi.waitFor(() => expect(welcomes()).toHaveLength(2), 3000)
  expect(new Set(welcomes()).size).toBe(1)
  expect(inbox.some((m) => m.type === 'error')).toBe(false)
  connection.close()
})

it.each([50, 600])('survives the old socket dying %i ms before the new one answers', async (ms) => {
  const { made, connection, inbox, statuses } = await halfReplaced()
  made[0]!.terminate()
  await new Promise((resolve) => setTimeout(resolve, ms))
  made[1]!.flush()
  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(sockets()).toHaveLength(1)
  expect(statuses.at(-1)).toBe('online')
  expect(inbox.some((m) => m.type === 'error')).toBe(false)
  connection.close()
})

const sockets = () => [...app.sockets.clients]
