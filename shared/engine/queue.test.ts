import { expect, it } from 'vitest'
import { GAME_IDS, gameInfo, type GameId } from '../catalog'
import { seeded } from '../testing'
import { applyDraft, nextGame, playablePool } from './queue'

function play(pool: GameId[], rounds: number, seed: number): GameId[] {
  const random = seeded(seed)
  const played: GameId[] = []
  for (let i = 0; i < rounds; i++) played.push(nextGame(pool, played, random))
  return played
}

it('plays everything once before repeating anything', () => {
  for (let seed = 0; seed < 50; seed++) {
    const first = play(GAME_IDS, GAME_IDS.length, seed)
    expect(new Set(first).size).toBe(GAME_IDS.length)
  }
})

it('never plays the same game twice in a row while there is a choice', () => {
  for (let seed = 0; seed < 50; seed++) {
    const played = play(['kaboom', 'coinflip'], 9, seed)
    played.slice(1).forEach((id, i) => expect(id).not.toBe(played[i]))
  }
})

it('varies the kind of game between rounds', () => {
  for (let seed = 0; seed < 50; seed++) {
    const played = play(GAME_IDS, 5, seed)
    played.slice(1).forEach((id, i) => {
      expect(gameInfo(id).kind).not.toBe(gameInfo(played[i]!).kind)
    })
  }
})

it('leaves out keyboard games when someone is on a phone', () => {
  expect(playablePool(GAME_IDS, true)).not.toContain('fastesttyper')
  expect(playablePool(GAME_IDS, false)).toContain('fastesttyper')
})

it('applies bans and picks, but never empties the pool', () => {
  const pool: GameId[] = ['kaboom', 'coinflip', 'penalty']
  expect(applyDraft(pool, 'ban', ['kaboom'])).toEqual(['coinflip', 'penalty'])
  expect(applyDraft(pool, 'pick', ['kaboom'])).toEqual(['kaboom'])
  expect(applyDraft(pool, 'pick', [])).toEqual(pool)
  expect(applyDraft(pool, 'ban', pool)).toEqual(pool)
})
