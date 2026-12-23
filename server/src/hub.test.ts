import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG, TIMING, type RoomSnapshot } from '@shared/engine/room'
import type { ClientMessage, RoomView, ServerMessage } from '@shared/protocol'
import type { OpenRoom } from '@shared/protocol'
import type { Directory } from './directory'
import { HEARTBEAT_MS, Hub } from './hub'

/** Stands in for Redis: everything asynchronous, everything copied, claims that expire. */
class FakeCloud {
  claims = new Map<string, { host: string; until: number }>()
  snapshots = new Map<string, string>()
  open = new Map<string, OpenRoom>()
  handlers = new Map<string, (message: unknown) => void>()

  instance(id: string): Directory {
    const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 1))
    const current = (roomId: string) => {
      const claim = this.claims.get(roomId)
      return claim && claim.until > Date.now() ? claim.host : null
    }
    const claimIt = (roomId: string) =>
      this.claims.set(roomId, { host: id, until: Date.now() + 12_000 })
    return {
      instanceId: id,
      shared: true,
      claim: async (roomId) => {
        await tick()
        if (!current(roomId)) claimIt(roomId)
        return current(roomId)!
      },
      renew: async (roomId) => {
        await tick()
        if (current(roomId) !== id) return false
        claimIt(roomId)
        return true
      },
      release: async (roomId) => {
        await tick()
        if (current(roomId) === id) this.claims.delete(roomId)
      },
      save: async (snapshot) => {
        await tick()
        if (current(snapshot.roomId) !== id) return
        this.snapshots.set(snapshot.roomId, JSON.stringify(snapshot))
      },
      load: async (roomId) => {
        await tick()
        const raw = this.snapshots.get(roomId)
        return raw ? (JSON.parse(raw) as RoomSnapshot) : null
      },
      forget: async (roomId) => {
        await tick()
        if (current(roomId) !== id) return
        this.claims.delete(roomId)
        this.snapshots.delete(roomId)
        this.open.delete(roomId)
      },
      list: async (room) => void this.open.set(room.roomId, room),
      unlist: async (roomId) => void this.open.delete(roomId),
      openRooms: async () => [...this.open.values()],
      publish: async (to, message) => {
        const copy: unknown = JSON.parse(JSON.stringify(message))
        await tick()
        this.handlers.get(to)?.(copy)
      },
      onMessage: async (handler) => void this.handlers.set(id, handler),
      close: async () => void this.handlers.delete(id),
    }
  }
}

function connect(hub: Hub) {
  const inbox: ServerMessage[] = []
  const session = hub.connect((message) => inbox.push(message))
  return {
    inbox,
    send: (message: ClientMessage) => hub.receive(session.id, message),
    join: (nickname: string, token?: string) =>
      hub.receive(session.id, { type: 'join', roomId: 'WOLF-1', nickname, token }),
    drop: () => hub.disconnect(session.id),
    room: () => (inbox.findLast((m) => m.type === 'room') as { room: RoomView } | undefined)?.room,
    welcome: () =>
      inbox.findLast((m) => m.type === 'welcome') as { playerId: string; token: string },
    errors: () => inbox.flatMap((m) => (m.type === 'error' ? [m.code] : [])),
  }
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

async function twoInstances() {
  const cloud = new FakeCloud()
  const hubs = [new Hub(cloud.instance('one')), new Hub(cloud.instance('two'))] as const
  await Promise.all(hubs.map((hub) => hub.start()))
  const ann = connect(hubs[0])
  const bob = connect(hubs[1])
  ann.join('Ann')
  await wait(20)
  bob.join('Bob')
  await wait(20)
  return { cloud, hubs, ann, bob }
}

async function startMatch({ ann, bob }: Awaited<ReturnType<typeof twoInstances>>) {
  ann.send({ type: 'config', config: { ...DEFAULT_CONFIG, games: ['clickspeed'] } })
  await wait(20)
  ann.send({ type: 'ready', ready: true })
  bob.send({ type: 'ready', ready: true })
  await wait(TIMING.introMs + 100)
}

describe('players on different instances', () => {
  it('meet in the same room and play', async () => {
    const t = await twoInstances()
    expect(t.ann.room()!.players.map((p) => p.nickname)).toEqual(['Ann', 'Bob'])
    expect(t.bob.room()).toEqual(t.ann.room())
    expect(t.hubs.map((hub) => hub.roomCount)).toEqual([1, 0])

    await startMatch(t)
    expect(t.bob.room()!.phase).toBe('playing')
    t.bob.send({ type: 'input', round: 1, input: { type: 'click' } })
    await wait(100)
    const last = t.ann.inbox.findLast((m) => m.type === 'game') as unknown as {
      state: { clicks: Record<string, number> }
    }
    expect(last.state.clicks[t.bob.welcome().playerId]).toBe(1)
  })

  it('hear about it when the remote one drops', async () => {
    const t = await twoInstances()
    await startMatch(t)
    t.bob.drop()
    await wait(20)
    expect(t.ann.room()!.waitingFor?.playerId).toBe(t.bob.welcome().playerId)
  })

  it('carry on elsewhere when the host player leaves the hosting instance', async () => {
    const t = await twoInstances()
    await startMatch(t)
    const { token, playerId } = t.ann.welcome()
    t.ann.drop()
    await wait(1600)
    // The room followed the only instance that still has a connection.
    expect(t.hubs.map((hub) => hub.roomCount)).toEqual([0, 1])
    expect(t.bob.room()!.waitingFor?.playerId).toBe(playerId)

    const again = connect(t.hubs[0])
    again.join('Ann', token)
    await wait(50)
    expect(again.welcome().playerId).toBe(playerId)
    expect(again.room()).toMatchObject({ phase: 'intro', waitingFor: null, match: { round: 1 } })
    expect(t.bob.errors()).toEqual([])
  })

  it('find the round untouched after a quick reload', async () => {
    const t = await twoInstances()
    await startMatch(t)
    const { token } = t.ann.welcome()
    t.ann.drop()
    await wait(500)
    const again = connect(t.hubs[0])
    again.join('Ann', token)
    await wait(3000)
    expect(t.hubs.map((hub) => hub.roomCount)).toEqual([1, 0])
    expect(again.room()).toMatchObject({ phase: 'playing', waitingFor: null })
  })

  it('keep a decided round when the loser reloads during its ending', async () => {
    const t = await twoInstances()
    await startMatch(t)
    t.bob.send({ type: 'input', round: 1, input: { type: 'click' } })
    await wait(10_000)
    expect(t.bob.inbox.findLast((m) => m.type === 'game')).toMatchObject({
      result: { winnerId: t.bob.welcome().playerId },
    })
    t.ann.drop()
    await wait(1700)
    expect(t.hubs[1].roomCount).toBe(1)
    expect(t.bob.room()!.match!.scores[t.bob.welcome().playerId]).toBe(1)
  })

  it('all find their way back when the host loses its claim and gets it back', async () => {
    const t = await twoInstances()
    await startMatch(t)
    t.cloud.claims.delete('WOLF-1')
    // Beats on both sides, then the round starts over.
    await wait(HEARTBEAT_MS * 2 + TIMING.introMs + 500)
    const bob = t.bob.welcome().playerId
    t.bob.send({ type: 'input', round: 1, input: { type: 'click' } })
    await wait(200)
    expect(t.ann.room()).toMatchObject({ phase: 'playing', waitingFor: null })
    expect(t.ann.inbox.findLast((m) => m.type === 'game')).toMatchObject({
      state: { clicks: { [bob]: 1 } },
    })
  })

  it('move on when the host player leaves for good', async () => {
    const t = await twoInstances()
    t.ann.send({ type: 'leave' })
    await wait(1700)
    expect(t.hubs.map((hub) => hub.roomCount)).toEqual([0, 1])
    expect(t.bob.room()!.players.map((p) => p.nickname)).toEqual(['Bob'])
  })

  it('can pick up a room everyone had left', async () => {
    const t = await twoInstances()
    const { token, playerId } = t.ann.welcome()
    t.ann.drop()
    t.bob.drop()
    await wait(100)
    expect(t.hubs.map((hub) => hub.roomCount)).toEqual([0, 0])
    const again = connect(t.hubs[1])
    again.join('Ann', token)
    await wait(50)
    expect(again.welcome().playerId).toBe(playerId)
  })

  it('recover when the hosting instance dies without a word', async () => {
    const t = await twoInstances()
    await startMatch(t)
    const { token } = t.ann.welcome()
    // Frozen: no more heartbeats, no more deliveries.
    clearInterval((t.hubs[0] as unknown as { heartbeat: NodeJS.Timeout }).heartbeat)
    t.cloud.handlers.delete('one')
    await wait(12_000 + HEARTBEAT_MS + 100)
    expect(t.hubs[1].roomCount).toBe(1)

    const again = connect(t.hubs[1])
    again.join('Ann', token)
    await wait(50)
    expect(again.room()).toMatchObject({ waitingFor: null, match: { round: 1 } })
  })

  it('notice when the other instance dies', async () => {
    const t = await twoInstances()
    await startMatch(t)
    clearInterval((t.hubs[1] as unknown as { heartbeat: NodeJS.Timeout }).heartbeat)
    await wait(HEARTBEAT_MS * 5)
    expect(t.ann.room()!.waitingFor?.playerId).toBe(t.bob.welcome().playerId)
  })

  it('stay connected through quiet stretches', async () => {
    const t = await twoInstances()
    await wait(60_000)
    expect(t.ann.room()!.players.every((p) => p.connected)).toBe(true)
  })
})

describe('one instance', () => {
  const setup = async () => {
    const hub = new Hub(new FakeCloud().instance('one'))
    await hub.start()
    return hub
  }

  it('moves a seat to a new tab and tells the old one', async () => {
    const hub = await setup()
    const first = connect(hub)
    first.join('Ann')
    await wait(20)
    const second = connect(hub)
    second.join('Ann', first.welcome().token)
    await wait(20)
    expect(first.errors()).toEqual(['seat_moved'])
    // The old socket closing late must not take the new one down with it.
    first.drop()
    await wait(20)
    expect(second.room()!.players).toMatchObject([{ nickname: 'Ann', connected: true }])
  })

  it('refuses a third player and unknown rooms', async () => {
    const hub = await setup()
    const [ann, bob, cid, sam] = [1, 2, 3, 4].map(() => connect(hub)) as [
      ReturnType<typeof connect>,
      ReturnType<typeof connect>,
      ReturnType<typeof connect>,
      ReturnType<typeof connect>,
    ]
    ann.join('Ann')
    bob.join('Bob')
    cid.join('Cid')
    sam.send({ type: 'watch', roomId: 'NOPE-1' })
    await wait(50)
    expect(cid.errors()).toEqual(['room_full'])
    expect(sam.errors()).toEqual(['room_not_found'])
    expect(ann.room()!.players).toHaveLength(2)
  })

  it('lists rooms that are waiting for a rival', async () => {
    const hub = await setup()
    const ann = connect(hub)
    ann.join('Ann')
    await wait(300)
    // Invites are private until the host says otherwise.
    expect(await hub.openRooms()).toEqual([])
    ann.send({ type: 'config', config: { ...DEFAULT_CONFIG, open: true } })
    await wait(2000)
    expect(await hub.openRooms()).toMatchObject([{ roomId: 'WOLF-1', host: 'Ann' }])
    connect(hub).join('Bob')
    await wait(2000)
    expect(await hub.openRooms()).toEqual([])
  })

  it('closes the room a browser moves on from', async () => {
    const hub = await setup()
    const ann = connect(hub)
    for (let i = 0; i < 50; i++) ann.send({ type: 'join', roomId: `R-${i}`, nickname: 'Ann' })
    await wait(1000)
    expect(hub.roomCount).toBe(1)
  })

  it('keeps its claim when a spectator asks just before the first player', async () => {
    const cloud = new FakeCloud()
    const hub = new Hub(cloud.instance('one'))
    for (const first of ['watch', 'join'] as const) {
      const [sam, ann] = [connect(hub), connect(hub)]
      const watch = () => sam.send({ type: 'watch', roomId: `ROOM-${first.toUpperCase()}` })
      if (first === 'watch') watch()
      ann.send({ type: 'join', roomId: `ROOM-${first.toUpperCase()}`, nickname: 'Ann' })
      if (first === 'join') watch()
      await wait(100)
    }
    expect(hub.roomCount).toBe(2)
    expect([...cloud.claims.values()].map((claim) => claim.host)).toEqual(['one', 'one'])
  })

  it('does not take back a seat that moved to another tab', async () => {
    const hub = await setup()
    const first = connect(hub)
    first.join('Ann')
    await wait(20)
    const second = connect(hub)
    second.join('Ann', first.welcome().token)
    await wait(20)
    first.send({ type: 'leave' })
    await wait(20)
    expect(second.room()!.players).toMatchObject([{ nickname: 'Ann', connected: true }])
    expect(second.errors()).toEqual([])
  })

  it('ignores messages from someone who is not in a room', async () => {
    const hub = await setup()
    const ann = connect(hub)
    ann.send({ type: 'ready', ready: true })
    ann.send({ type: 'ping' })
    await wait(20)
    expect(ann.inbox).toEqual([{ type: 'pong' }])
  })
})
