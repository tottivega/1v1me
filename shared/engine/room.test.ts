import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RoomView, ServerMessage } from '../protocol'
import { seeded } from '../testing'
import { cleanNickname, DEFAULT_CONFIG, parseConfig, Room, TIMING, type RoomSnapshot } from './room'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setup(snapshot?: RoomSnapshot) {
  const inbox: Record<string, ServerMessage[]> = {}
  const onClose = vi.fn()
  let ids = 0
  const deps = {
    createId: () => `id${++ids}`,
    random: seeded(7),
    onClose,
    send: (id: string, message: ServerMessage) => void (inbox[id] ??= []).push(message),
  }
  const room = snapshot ? Room.restore(snapshot, deps) : new Room('TEST-1', deps)
  const join = (nickname: string, extra = {}) => {
    const result = room.join({ nickname, ...extra })
    if (!result.ok) throw new Error(result.code)
    const welcome = inbox[result.playerId]!.findLast((m) => m.type === 'welcome')!
    return { id: result.playerId, token: (welcome as { token: string }).token }
  }
  const lastRoom = (id: string): RoomView => {
    const message = inbox[id]!.findLast((m) => m.type === 'room')!
    return (message as { room: RoomView }).room
  }
  return { room, inbox, join, lastRoom, onClose }
}

/** Two players in the first round of a match that only plays Click Speed. */
function playing() {
  const t = setup()
  const ann = t.join('Ann')
  const bob = t.join('Bob')
  const config = { ...DEFAULT_CONFIG, bestOf: 3 as const, games: ['clickspeed' as const] }
  t.room.handle(ann.id, { type: 'config', config })
  t.room.handle(ann.id, { type: 'ready', ready: true })
  t.room.handle(bob.id, { type: 'ready', ready: true })
  vi.advanceTimersByTime(TIMING.introMs)
  const click = (id: string) => {
    const round = t.room.view().match!.round
    t.room.handle(id, { type: 'input', round, input: { type: 'click' } })
  }
  /** Lets `id` win the current round and stops at its result. */
  const winRound = (id: string) => {
    click(id)
    vi.advanceTimersByTime(10_000 + 1600)
  }
  return { ...t, ann, bob, click, winRound }
}

describe('lobby', () => {
  it('seats two players and turns away a third', () => {
    const { room, join } = setup()
    join('Ann')
    join('Bob')
    expect(room.join({ nickname: 'Cid' })).toEqual({ ok: false, code: 'room_full' })
  })

  it('keeps names and fighters distinct', () => {
    const { room, join } = setup()
    join('Ann', { fighter: 'fox' })
    join('ann', { fighter: 'fox' })
    const [a, b] = room.view().players
    expect(b!.nickname).toBe('ann 2')
    expect(b!.fighter).not.toBe(a!.fighter)
  })

  it('lets only the host change the rules, and asks everyone to agree again', () => {
    const { room, join } = setup()
    const ann = join('Ann')
    const bob = join('Bob')
    room.handle(bob.id, { type: 'ready', ready: true })
    room.handle(bob.id, { type: 'config', config: { ...DEFAULT_CONFIG, bestOf: 9 } })
    expect(room.view().config.bestOf).toBe(5)
    room.handle(ann.id, { type: 'config', config: { ...DEFAULT_CONFIG, bestOf: 9 } })
    expect(room.view().config.bestOf).toBe(9)
    expect(room.view().players.every((p) => !p.ready)).toBe(true)
  })

  it('holds a seat while a player is away sharing the link', () => {
    const { room, join } = setup()
    const ann = join('Ann')
    room.disconnect(ann.id)
    vi.advanceTimersByTime(TIMING.lobbySeatMs - 1000)
    expect(join('Ann', { token: ann.token }).id).toBe(ann.id)
    expect(room.view().players).toHaveLength(1)
  })

  it('does not give a seat to someone who only knows the player id', () => {
    const { room, join } = setup()
    const ann = join('Ann')
    room.disconnect(ann.id)
    expect(join('Mallory', { token: ann.id }).id).not.toBe(ann.id)
  })

  it('never shows tokens to anyone else', () => {
    const { room, inbox, join } = setup()
    const ann = join('Ann')
    const bob = join('Bob')
    room.watch('spec', 'Sam')
    expect(JSON.stringify([inbox[bob.id], inbox.spec])).not.toContain(`"${ann.token}"`)
  })

  it('closes once everyone has been gone for a while', () => {
    const { room, join, onClose } = setup()
    const ann = join('Ann')
    room.disconnect(ann.id)
    vi.advanceTimersByTime(TIMING.emptyRoomMs + TIMING.lobbySeatMs)
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('match', () => {
  it('runs from ready to a winner and into a rematch', () => {
    const { room, ann, bob, winRound } = playing()
    expect(room.view().phase).toBe('playing')
    winRound(ann.id)
    expect(room.view().phase).toBe('round_end')
    room.handle(ann.id, { type: 'next' })
    room.handle(bob.id, { type: 'next' })
    expect(room.view().phase).toBe('intro')
    vi.advanceTimersByTime(TIMING.introMs)
    winRound(ann.id)
    vi.advanceTimersByTime(TIMING.finalRoundEndMs)

    const { phase, match } = room.view()
    expect(phase).toBe('match_end')
    expect(match).toMatchObject({ winnerId: ann.id, ending: 'completed' })
    expect(match!.history).toHaveLength(2)

    room.handle(ann.id, { type: 'rematch' })
    expect(room.view().phase).toBe('match_end')
    room.handle(bob.id, { type: 'rematch' })
    expect(room.view()).toMatchObject({ phase: 'intro', match: { round: 1 } })
    expect(room.view().players[0]!.streak).toBe(1)
  })

  it('moves on by itself when nobody taps next', () => {
    const { room, ann, winRound } = playing()
    winRound(ann.id)
    vi.advanceTimersByTime(TIMING.roundEndMs)
    expect(room.view()).toMatchObject({ phase: 'intro', match: { round: 2 } })
  })

  it('scores nobody for a draw and still finishes when every round is one', () => {
    const { room } = playing()
    // Neither player clicks, so every round is 0-0.
    for (let i = 0; i < 6; i++) {
      vi.advanceTimersByTime(10_000 + 1600)
      expect(Object.values(room.view().match!.scores)).toEqual([0, 0])
      vi.advanceTimersByTime(TIMING.roundEndMs + TIMING.introMs)
    }
    expect(room.view()).toMatchObject({
      phase: 'match_end',
      match: { ending: 'completed', winnerId: null },
    })
  })

  it('ignores input meant for an earlier round', () => {
    const { room, ann, winRound, inbox } = playing()
    winRound(ann.id)
    vi.advanceTimersByTime(TIMING.roundEndMs + TIMING.introMs)
    inbox[ann.id]!.length = 0
    room.handle(ann.id, { type: 'input', round: 1, input: { type: 'click' } })
    vi.advanceTimersByTime(200)
    expect(inbox[ann.id]!.filter((m) => m.type === 'game')).toHaveLength(0)
  })

  it.each([
    ['null input', null],
    ['a string', 'click'],
    ['no type', {}],
    ['a numeric type', { type: 4 }],
  ])('survives %s', (_name, input) => {
    const { room, ann } = playing()
    const message = { type: 'input', round: 1, input } as never
    expect(() => room.handle(ann.id, message)).not.toThrow()
  })
})

describe('draft', () => {
  function drafting(draft: 'ban' | 'pick') {
    const t = setup()
    const ann = t.join('Ann')
    const bob = t.join('Bob')
    t.room.handle(ann.id, { type: 'config', config: { ...DEFAULT_CONFIG, draft, draftCount: 2 } })
    t.room.handle(ann.id, { type: 'ready', ready: true })
    t.room.handle(bob.id, { type: 'ready', ready: true })
    return { ...t, ann, bob }
  }

  it('starts once both players have chosen, keeping choices secret', () => {
    const { room, ann, bob, lastRoom } = drafting('pick')
    room.handle(ann.id, { type: 'draft', games: ['kaboom', 'nonsense'] })
    expect(lastRoom(bob.id).draft).toEqual({ pool: DEFAULT_CONFIG.games, submitted: [ann.id] })
    room.handle(bob.id, { type: 'draft', games: ['kaboom'] })
    expect(room.view()).toMatchObject({ phase: 'intro', match: { game: 'kaboom' } })
  })

  it('goes ahead without a player who never chooses', () => {
    const { room } = drafting('ban')
    vi.advanceTimersByTime(TIMING.draftMs)
    expect(room.view().phase).toBe('intro')
  })
})

describe('dropping out', () => {
  it('pauses the round and picks up where it stopped', () => {
    const { room, ann, bob, click, join, lastRoom } = playing()
    click(ann.id)
    vi.advanceTimersByTime(4000)
    room.disconnect(bob.id)
    expect(lastRoom(ann.id).waitingFor?.playerId).toBe(bob.id)
    vi.advanceTimersByTime(15_000)
    click(ann.id)
    expect(room.view().phase).toBe('playing')

    join('Bob', { token: bob.token })
    expect(room.view().waitingFor).toBeNull()
    vi.advanceTimersByTime(5900)
    expect(room.view().phase).toBe('playing')
    vi.advanceTimersByTime(1800)
    expect(room.view().match!.scores[ann.id]).toBe(1)
  })

  it('forfeits when the wait runs out', () => {
    const { room, ann, bob } = playing()
    room.disconnect(bob.id)
    vi.advanceTimersByTime(TIMING.reconnectMs)
    const { phase, match } = room.view()
    expect(phase).toBe('match_end')
    expect(match).toMatchObject({ winnerId: ann.id, ending: 'forfeit' })
    room.handle(ann.id, { type: 'rematch' })
    expect(room.view().phase).toBe('lobby')
    expect(room.view().players.map((p) => p.id)).toEqual([ann.id])
  })

  it('forfeits at once when a player leaves on purpose', () => {
    const { room, ann, bob } = playing()
    room.leave(bob.id)
    expect(room.view().match).toMatchObject({ winnerId: ann.id, ending: 'forfeit' })
  })

  it('does not undo a match that was already won', () => {
    for (const exit of ['leave', 'drop', 'leave early'] as const) {
      const { room, ann, bob, click, winRound } = playing()
      winRound(ann.id)
      vi.advanceTimersByTime(TIMING.roundEndMs + TIMING.introMs)
      if (exit === 'leave early') {
        // Decided, but its ending is still on screen.
        click(ann.id)
        vi.advanceTimersByTime(10_100)
        expect(room.view().phase).toBe('playing')
      } else winRound(ann.id)
      if (exit === 'drop') {
        room.disconnect(ann.id)
        vi.advanceTimersByTime(TIMING.reconnectMs)
      } else room.leave(ann.id)
      expect(room.view().match).toMatchObject({
        winnerId: ann.id,
        ending: 'completed',
        scores: { [ann.id]: 2, [bob.id]: 0 },
      })
    }
  })

  it('runs out of patience with someone who keeps doing it', () => {
    const { room, ann, bob, join } = playing()
    let drops = 0
    while (room.view().phase !== 'match_end') {
      expect(++drops).toBeLessThan(10)
      room.disconnect(bob.id)
      vi.advanceTimersByTime(TIMING.reconnectMs - 1000)
      if (room.view().phase !== 'match_end') join('Bob', { token: bob.token })
    }
    expect(drops).toBe(5)
    expect(room.view().match).toMatchObject({ winnerId: ann.id, ending: 'forfeit' })
  })

  it('stays paused when the draft is settled while someone is away', () => {
    const { room, join } = setup()
    const ann = join('Ann')
    const bob = join('Bob')
    room.handle(ann.id, { type: 'config', config: { ...DEFAULT_CONFIG, draft: 'ban' } })
    for (const { id } of [ann, bob]) room.handle(id, { type: 'ready', ready: true })
    room.handle(ann.id, { type: 'draft', games: ['kaboom'] })
    room.disconnect(ann.id)
    room.handle(bob.id, { type: 'draft', games: ['penalty'] })
    vi.advanceTimersByTime(TIMING.introMs * 2)
    expect(room.view().phase).toBe('intro')
    join('Ann', { token: ann.token })
    vi.advanceTimersByTime(TIMING.introMs)
    expect(room.view().phase).toBe('playing')
  })

  it('waits for the second player when both drop', () => {
    const { room, ann, bob, join } = playing()
    room.disconnect(ann.id)
    room.disconnect(bob.id)
    join('Ann', { token: ann.token })
    expect(room.view().waitingFor?.playerId).toBe(bob.id)
    join('Bob', { token: bob.token })
    expect(room.view().waitingFor).toBeNull()
  })

  it('closes quietly when nobody comes back', () => {
    const { room, ann, bob, onClose } = playing()
    room.disconnect(ann.id)
    room.disconnect(bob.id)
    vi.advanceTimersByTime(TIMING.reconnectMs)
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('spectators', () => {
  it('see the match but cannot touch it', () => {
    const { room, inbox } = playing()
    room.watch('spec', 'Sam')
    expect(inbox.spec!.map((m) => m.type)).toEqual(['watching', 'room', 'game'])
    room.handle('spec', { type: 'input', round: 1, input: { type: 'click' } })
    room.handle('spec', { type: 'rematch' })
    vi.advanceTimersByTime(200)
    const last = inbox.spec!.findLast((m) => m.type === 'game') as unknown as {
      state: { clicks: object }
    }
    expect(Object.values(last.state.clicks)).toEqual([0, 0])
  })

  it('can send emotes, but not flood them', () => {
    const { room, inbox, ann } = playing()
    room.watch('spec', 'Sam')
    room.handle('spec', { type: 'emote', emote: 'fire' })
    room.handle('spec', { type: 'emote', emote: 'fire' })
    room.handle('spec', { type: 'emote', emote: '<script>' })
    expect(inbox[ann.id]!.filter((m) => m.type === 'emote')).toEqual([
      { type: 'emote', from: 'Sam', playerId: null, emote: 'fire' },
    ])
  })
})

describe('moving to another process', () => {
  it('restores the score and replays the interrupted round', () => {
    const { room, ann, bob, winRound } = playing()
    winRound(bob.id)
    vi.advanceTimersByTime(TIMING.roundEndMs + TIMING.introMs + 3000)
    const snapshot = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot
    room.dispose()

    const moved = setup(snapshot)
    moved.join('Ann', { token: ann.token })
    expect(moved.room.view().waitingFor?.playerId).toBe(bob.id)
    moved.join('Bob', { token: bob.token })
    expect(moved.room.view()).toMatchObject({
      phase: 'intro',
      waitingFor: null,
      match: { round: 2, scores: { [ann.id]: 0, [bob.id]: 1 } },
    })
    vi.advanceTimersByTime(TIMING.introMs)
    expect(moved.room.view().phase).toBe('playing')
  })
})

it('gives everyone time to return after a move, however often they dropped before', () => {
  const { room, ann, bob, join } = playing()
  for (let i = 0; i < 12; i++) {
    room.disconnect(ann.id)
    join('Ann', { token: ann.token })
  }
  const moved = setup(room.snapshot())
  room.dispose()
  moved.join('Bob', { token: bob.token })
  vi.advanceTimersByTime(3000)
  moved.join('Ann', { token: ann.token })
  expect(moved.room.view()).toMatchObject({ phase: 'intro', waitingFor: null })
})

describe('untrusted text and settings', () => {
  it('cleans nicknames', () => {
    expect(cleanNickname('  a \u0000 \n b\u202e  ')).toBe('a b')
    expect(cleanNickname('x'.repeat(50))).toHaveLength(16)
    expect(cleanNickname('   ')).toBe('Player')
    expect(cleanNickname({ evil: true })).toBe('Player')
  })

  it('rejects settings that make no sense', () => {
    expect(parseConfig(null)).toBeNull()
    expect(parseConfig({ ...DEFAULT_CONFIG, bestOf: 4 })).toBeNull()
    expect(parseConfig({ ...DEFAULT_CONFIG, games: [] })).toBeNull()
    expect(parseConfig({ ...DEFAULT_CONFIG, games: ['nope'] })).toBeNull()
    expect(parseConfig({ ...DEFAULT_CONFIG, games: ['kaboom', 'nope'] })?.games).toEqual(['kaboom'])
  })
})
