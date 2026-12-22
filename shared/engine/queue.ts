import { gameInfo, type GameId } from '../catalog'
import type { RoomConfig } from '../protocol'
import { shuffle, type Random } from './random'

/** Games this pair can play. Falls back to the full list rather than to nothing. */
export function playablePool(games: readonly GameId[], anyTouch: boolean): GameId[] {
  return games.filter((id) => !(anyTouch && gameInfo(id).needsKeyboard))
}

export function applyDraft(
  pool: readonly GameId[],
  mode: RoomConfig['draft'],
  choices: readonly GameId[],
): GameId[] {
  if (mode === 'off' || choices.length === 0) return [...pool]
  const chosen = new Set(choices)
  const left = pool.filter((id) => (mode === 'pick' ? chosen.has(id) : !chosen.has(id)))
  return left.length > 0 ? left : [...pool]
}

/**
 * Hands out games for a match. Everything in the pool comes up once before
 * anything repeats, and the same kind avoids coming up twice in a row.
 */
export function nextGame(
  pool: readonly GameId[],
  played: readonly GameId[],
  random: Random,
): GameId {
  const counts = new Map(pool.map((id) => [id, 0]))
  for (const id of played) if (counts.has(id)) counts.set(id, counts.get(id)! + 1)
  const fewest = Math.min(...counts.values())
  const last = played[played.length - 1]

  const fresh = shuffle(random, pool).filter((id) => counts.get(id) === fewest)
  return (
    fresh.find((id) => !last || gameInfo(id).kind !== gameInfo(last).kind) ??
    fresh.find((id) => id !== last) ??
    fresh[0]!
  )
}
