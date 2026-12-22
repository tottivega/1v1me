import type { GameId } from '../catalog'
import type { GameInput } from '../protocol'
import type { Random } from './random'
import type { Timer } from './scheduler'

/** What a game may do to the round it is running in. */
export interface GameContext {
  readonly players: readonly [string, string]
  readonly random: Random
  /** Round time in ms. Stops while the match is paused. */
  now(): number
  opponentOf(playerId: string): string
  /** Runs `fn` later. Cancelled when the round ends, frozen while it is paused. */
  after(ms: number, fn: () => void): Timer
  /**
   * The countdown players see. Replaces any previous one; `fn` runs when it
   * hits zero.
   */
  deadline(ms: number, fn: () => void): void
  clearDeadline(): void
  /** Sends everyone their view of the state now. */
  sync(): void
  /** Same, but at most every 60 ms. For things that change on every keystroke. */
  syncSoon(): void
  /**
   * Ends the round. No input or timer gets through afterwards. The final state
   * stays on screen for `lingerMs` so the ending can be seen.
   */
  finish(winnerId: string | null, lingerMs?: number): void
}

/** What a practice bot can see and do: exactly what a player can. */
export interface BotContext {
  readonly me: string
  readonly rival: string
  readonly random: Random
  send(input: GameInput): void
  after(ms: number, fn: () => void): Timer
}

/**
 * The rules of one minigame.
 *
 * Rules are plain functions over a state object. They know nothing about
 * sockets or React, which is why the same code runs on the server for real
 * matches and in the browser for practice.
 */
export interface GameRules<State, View> {
  id: GameId
  start(ctx: GameContext): State
  /** `input` is untrusted: check every field before using it. */
  input(ctx: GameContext, state: State, playerId: string, input: GameInput): void
  /**
   * What `viewer` may see; null is a spectator. Anything secret (the live wire,
   * a rival's hidden pick) must be left out here.
   */
  view(state: State, viewer: string | null): View
  /**
   * Creates an opponent for practice. The returned function is called with
   * every new view; anything it wants to remember lives in the closure.
   */
  bot(ctx: BotContext): (view: View) => void
}

export type AnyGameRules = GameRules<any, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** Higher score wins, equal scores go to whoever got there first, else a draw. */
export function byScore(
  players: readonly [string, string],
  scores: Record<string, number>,
  reachedAt?: Record<string, number>,
): string | null {
  const [a, b] = players
  const diff = (scores[a] ?? 0) - (scores[b] ?? 0)
  if (diff !== 0) return diff > 0 ? a : b
  const timeA = reachedAt?.[a]
  const timeB = reachedAt?.[b]
  if (timeA === undefined || timeB === undefined || timeA === timeB) return null
  return timeA < timeB ? a : b
}

export function perPlayer<T>(players: readonly [string, string], make: () => T): Record<string, T> {
  return { [players[0]]: make(), [players[1]]: make() }
}
