// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG } from '@shared/engine/room'
import type { RoomConfig } from '@shared/protocol'
import { useStore } from '../store'
import { useRules } from './useRules'

const confirmed: RoomConfig = { ...DEFAULT_CONFIG, games: ['clickspeed', 'coinflip', 'kaboom'] }
const send = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  send.mockClear()
  useStore.setState({ send })
})
afterEach(() => void vi.useRealTimers())

const without = (id: string) => (rules: RoomConfig) => ({
  games: rules.games.filter((game) => game !== id),
})
const setup = () => renderHook(({ room }) => useRules(room), { initialProps: { room: confirmed } })

it('builds a quick second change on the first, before any answer', () => {
  const { result, rerender } = setup()
  act(() => result.current[1](without('clickspeed')))
  act(() => result.current[1](without('coinflip')))
  expect(send.mock.lastCall![0].config.games).toEqual(['kaboom'])
  expect(result.current[0].games).toEqual(['kaboom'])
  // The answer to the first change arrives late and must not bring a game back.
  rerender({ room: { ...confirmed, games: ['coinflip', 'kaboom'] } })
  expect(result.current[0].games).toEqual(['kaboom'])
  rerender({ room: { ...confirmed, games: ['kaboom'] } })
  act(() => void vi.advanceTimersByTime(10))
  rerender({ room: confirmed })
  expect(result.current[0]).toEqual(confirmed)
})

it('goes back to the rules of the room when a change is never answered', () => {
  const { result } = setup()
  act(() => result.current[1](() => ({ bestOf: 9 })))
  expect(result.current[0].bestOf).toBe(9)
  act(() => void vi.advanceTimersByTime(3100))
  expect(result.current[0]).toEqual(confirmed)
})

it('never switches the last game off', () => {
  const { result } = setup()
  act(() => result.current[1](() => ({ games: [] })))
  expect(send).not.toHaveBeenCalled()
})
