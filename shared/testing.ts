/** Helpers shared by the engine and game tests. Not part of the app. */
import { vi } from 'vitest'
import type { AnyGameRules } from './engine/game'
import type { Random } from './engine/random'
import { Round } from './engine/round'

/** A repeatable stand-in for Math.random. */
export function seeded(seed: number): Random {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Runs one game between players `a` and `b`. Use with fake timers. */
export function playGame<View>(rules: AnyGameRules, random: Random = seeded(1)) {
  const onFinish = vi.fn<(winnerId: string | null) => void>()
  const onSync = vi.fn()
  const round = new Round({ rules, players: ['a', 'b'], random, onSync, onFinish })
  round.start()
  return {
    round,
    onFinish,
    onSync,
    view: (viewer: 'a' | 'b' | null) => round.view(viewer) as View,
    send: (player: 'a' | 'b', type: string, fields: object = {}) =>
      round.input(player, { type, ...fields }),
    /** Lets the closing moments play out, then reports the winner. */
    winner: () => {
      vi.advanceTimersByTime(8000)
      if (onFinish.mock.calls.length !== 1) {
        throw new Error(`Expected one result, got ${onFinish.mock.calls.length}`)
      }
      return onFinish.mock.calls[0]![0]
    },
  }
}
