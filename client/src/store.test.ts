// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG } from '@shared/engine/room'
import type { PlayerView, RoomView } from '@shared/protocol'
import { getHistory, getSeat, getStreak } from './lib/storage'
import { useStore } from './store'

const player = (id: string): PlayerView => ({
  id,
  nickname: id,
  fighter: id === 'ann' ? 'fox' : 'bear',
  ready: true,
  connected: true,
  streak: 0,
  rematch: false,
})

const room = (patch: Partial<RoomView> = {}): RoomView => ({
  roomId: 'WOLF-1',
  phase: 'playing',
  hostId: 'ann',
  players: [player('ann'), player('bob')],
  spectators: 0,
  config: DEFAULT_CONFIG,
  draft: null,
  match: {
    round: 1,
    game: 'coinflip',
    scores: { ann: 3, bob: 1 },
    winsNeeded: 3,
    history: [{ game: 'coinflip', winnerId: 'ann' }],
    nextVotes: [],
    winnerId: 'ann',
    ending: 'completed',
    decided: true,
  },
  clock: null,
  waitingFor: null,
  ...patch,
})

const receive = (...args: Parameters<ReturnType<typeof useStore.getState>['receive']>) =>
  useStore.getState().receive(...args)

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), role: 'player' })
  receive({ type: 'welcome', roomId: 'WOLF-1', playerId: 'ann', token: 'secret' })
})

it('keeps the seat token for this tab only', () => {
  expect(getSeat('WOLF-1')).toBe('secret')
  expect(JSON.stringify(localStorage)).not.toContain('secret')
})

it('records a finished match once, however often its result is repeated', () => {
  receive({ type: 'room', room: room() })
  receive({ type: 'room', room: room({ phase: 'match_end' }) })
  receive({ type: 'room', room: room({ phase: 'match_end', spectators: 1 }) })
  expect(getHistory()).toMatchObject([{ rival: 'bob', won: true, myScore: 3, rivalScore: 1 }])
  expect(getStreak()).toBe(1)
})

it('does not record a match it only finds finished, as after a reload', () => {
  receive({ type: 'room', room: room({ phase: 'match_end' }) })
  expect(getHistory()).toEqual([])
})

it('keeps practice out of the record', () => {
  useStore.setState({ role: 'practice' })
  receive({ type: 'room', room: room() })
  receive({ type: 'room', room: room({ phase: 'match_end' }) })
  expect(getHistory()).toEqual([])
})

it('keeps the last frame behind the result and drops it for the next round', () => {
  receive({ type: 'room', room: room() })
  receive({ type: 'game', round: 1, state: { x: 1 }, clock: null, result: null })
  receive({ type: 'room', room: room({ phase: 'round_end' }) })
  expect(useStore.getState().game).not.toBeNull()
  receive({ type: 'room', room: room({ phase: 'intro' }) })
  expect(useStore.getState().game).toBeNull()
})

it('stops for errors that end the visit and shrugs off the rest', () => {
  receive({ type: 'error', code: 'rate_limited', message: '' })
  expect(useStore.getState().failure).toBeNull()
  receive({ type: 'error', code: 'room_closed', message: '' })
  expect(useStore.getState().failure).toBe('room_closed')
})

it('shows one emote per person and clears it', () => {
  vi.useFakeTimers()
  receive({ type: 'emote', from: 'bob', playerId: 'bob', emote: 'fire' })
  receive({ type: 'emote', from: 'bob', playerId: 'bob', emote: 'clap' })
  expect(useStore.getState().emotes.map((e) => e.emote)).toEqual(['clap'])
  vi.advanceTimersByTime(3000)
  expect(useStore.getState().emotes).toEqual([])
  vi.useRealTimers()
})
