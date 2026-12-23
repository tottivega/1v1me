import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GAME_IDS } from '../catalog'
import { Bot } from '../engine/bot'
import { DEFAULT_CONFIG, Room } from '../engine/room'
import { playGame, seeded } from '../testing'
import { GAMES } from './index'
import { clickspeed, type ClickSpeedView } from './clickspeed'
import { coinflip, type CoinFlipView } from './coinflip'
import { colorword, type ColorWordView } from './colorword'
import { deadstop, type DeadStopView } from './deadstop'
import { chooseColumn, COLUMNS, dropfour, lineThrough, ROWS, type DropFourView } from './dropfour'
import { fastesttyper, LINES, type TyperView } from './fastesttyper'
import { kaboom, WIRE_COUNT, type KaboomView } from './kaboom'
import { memorymatch, type MemoryView } from './memorymatch'
import { shootoutResult, penalty, type PenaltyView } from './penalty'
import { makeSum, MATHS_PENALTY_MS, quickmaths, type QuickMathsView } from './quickmaths'
import { reactiontest, type ReactionView } from './reactiontest'
import { rockpaperscissors, throwWinner, type RpsView } from './rockpaperscissors'
import { stepMs, tapsequence, type TapSequenceView } from './tapsequence'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const wait = (ms: number) => vi.advanceTimersByTime(ms)

// ── Every game, played by bots ────────────────────────────────────────────────

describe.each(GAME_IDS)('%s between two bots', (id) => {
  it('always ends, in reasonable time, without favouring a seat', () => {
    const wins = { a: 0, b: 0, draw: 0 }
    const rounds = 120
    let longest = 0
    for (let seed = 0; seed < rounds; seed++) {
      const result = botRound(id, seed)
      wins[result.winner]++
      longest = Math.max(longest, result.ms)
    }
    expect(longest).toBeLessThan(150_000)
    expect(wins.draw).toBeLessThan(rounds * 0.2)
    // A fair seat drifts outside this band far less than once in 10,000 runs.
    expect(wins.a / (wins.a + wins.b)).toBeGreaterThan(0.3)
    expect(wins.a / (wins.a + wins.b)).toBeLessThan(0.7)
  })

  it('survives garbage input at any moment', () => {
    const game = playGame(GAMES[id], seeded(3))
    const types = ['click', 'hit', 'answer', 'pick', 'place', 'press', 'type', 'stop']
    types.push('aim', 'drop', 'cut', 'call', 'undo', '__proto__')
    const junk = [undefined, null, NaN, Infinity, -1, 1e9, 1.5, '', 'x', {}, [], '__proto__']
    const random = seeded(id.length)
    const any = () => junk[Math.floor(random() * junk.length)]
    for (let i = 0; i < 1500; i++) {
      const type = types[i % types.length]!
      const fields = {
        value: any(),
        sum: any(),
        color: any(),
        card: any(),
        gem: any(),
        pad: any(),
        line: any(),
        text: any(),
        ms: any(),
        hand: any(),
        zone: any(),
        column: any(),
        wire: any(),
        side: any(),
      }
      expect(() => game.send(i % 2 ? 'a' : 'b', type, fields)).not.toThrow()
      JSON.stringify(game.view('a'))
      wait(40)
    }
    wait(200_000)
    expect(game.onFinish).toHaveBeenCalledOnce()
  })
})

function botRound(id: keyof typeof GAMES, seed: number) {
  const random = seeded(seed * 7919 + 13)
  const game = playGame(GAMES[id], random)
  const seats = (['a', 'b'] as const).map((me) => ({
    me,
    think: GAMES[id].bot({
      me,
      rival: me === 'a' ? 'b' : 'a',
      random,
      send: (input) => game.round.input(me, input),
      after: (ms, fn) => {
        const handle = setTimeout(fn, ms)
        return { cancel: () => clearTimeout(handle), remaining: () => 0 }
      },
    }),
  }))
  const tell = () => seats.forEach(({ me, think }) => think(game.view(me)))
  tell()
  game.onSync.mockImplementation(() => queueMicrotask(tell))
  const start = Date.now()
  while (game.onFinish.mock.calls.length === 0 && Date.now() - start < 200_000) {
    vi.advanceTimersByTime(50)
    tell()
  }
  vi.clearAllTimers()
  const winner = game.onFinish.mock.calls[0]
  if (!winner) throw new Error(`${id} never finished with seed ${seed}`)
  return { winner: (winner[0] ?? 'draw') as 'a' | 'b' | 'draw', ms: Date.now() - start }
}

it('plays whole matches from lobby to rematch', async () => {
  for (let seed = 0; seed < 12; seed++) {
    const random = seeded(seed)
    let ids = 0
    const bots = new Map<string, Bot>()
    const names: string[] = []
    const room: Room = new Room('BOTS-1', {
      createId: () => `id${++ids}`,
      random,
      onClose: () => {},
      send: (id, message) => queueMicrotask(() => bots.get(id)?.receive(message)),
    })
    for (const nickname of ['Ann', 'Bob']) {
      const id = `id${ids + 1}`
      names.push(id)
      bots.set(id, new Bot((message) => room.handle(id, message), random))
      room.join({ nickname })
    }
    const draft = (['off', 'ban', 'pick'] as const)[seed % 3]!
    room.handle(names[0]!, { type: 'config', config: { ...DEFAULT_CONFIG, draft } })
    for (let i = 0; i < 20_000 && room.view().phase !== 'match_end'; i++) {
      await vi.advanceTimersByTimeAsync(100)
    }
    const { match, phase } = room.view()
    expect(phase).toBe('match_end')
    expect(match!.scores[match!.winnerId!]).toBe(3)
    room.dispose()
    bots.forEach((bot) => bot.dispose())
  }
})

// ── Rules ─────────────────────────────────────────────────────────────────────

describe('Click Speed', () => {
  it('counts clicks and caps superhuman ones', () => {
    const game = playGame<ClickSpeedView>(clickspeed)
    for (let i = 0; i < 100; i++) game.send('a', 'click')
    for (let i = 0; i < 9; i++) {
      game.send('b', 'click')
      wait(1000)
    }
    expect(game.view(null).clicks).toEqual({ a: 20, b: 9 })
    wait(1000)
    expect(game.winner()).toBe('a')
  })

  it('gives a tie to whoever got there first', () => {
    const game = playGame(clickspeed)
    game.send('b', 'click')
    wait(500)
    game.send('a', 'click')
    wait(10_000)
    expect(game.winner()).toBe('b')
  })
})

describe('Quick Draw', () => {
  const toSignal = () => {
    const game = playGame<ReactionView>(reactiontest)
    while (game.view(null).phase === 'steady') wait(1)
    return game
  }

  it('punishes jumping early', () => {
    const game = playGame<ReactionView>(reactiontest)
    game.send('a', 'hit')
    expect(game.view('b')).toMatchObject({ phase: 'done', early: 'a' })
    expect(game.winner()).toBe('b')
  })

  it('goes by reaction time, so a slow connection still wins', () => {
    const game = toSignal()
    wait(280)
    game.send('a', 'hit', { ms: 270 })
    wait(150)
    // Took 230 ms, but the message needed another 200 to arrive.
    game.send('b', 'hit', { ms: 230 })
    expect(game.view(null).times).toEqual({ a: 270, b: 230 })
    expect(game.winner()).toBe('b')
  })

  it('does not believe impossible claims', () => {
    const game = toSignal()
    wait(900)
    game.send('a', 'hit', { ms: 100 })
    game.send('b', 'hit', { ms: 1 })
    expect(game.view(null).times).toEqual({ a: 600, b: 900 })
  })

  it('hides a rival time until the end', () => {
    const game = toSignal()
    wait(300)
    game.send('a', 'hit', { ms: 300 })
    expect(game.view('b').times).toEqual({})
    expect(game.view('a').times).toEqual({ a: 300 })
  })

  it('is a draw when nobody moves', () => {
    const game = toSignal()
    wait(3000)
    expect(game.winner()).toBeNull()
  })
})

describe('Quick Maths', () => {
  const solve = (text: string) => {
    const [a, op, b] = text.split(' ')
    return op === '+' ? +a! + +b! : op === '×' ? +a! * +b! : +a! - +b!
  }

  it('gives both players the same sums and hides the rival board', () => {
    const game = playGame<QuickMathsView>(quickmaths)
    const first = game.view('a').boards.a!.sum
    expect(game.view('b').boards.b!.sum).toBe(first)
    expect(game.view('b').boards.a!.sum).toBeNull()
  })

  it('freezes after a miss', () => {
    const game = playGame<QuickMathsView>(quickmaths)
    const value = solve(game.view('a').boards.a!.sum!)
    game.send('a', 'answer', { sum: 0, value: value + 1 })
    game.send('a', 'answer', { sum: 0, value })
    expect(game.view('a').boards.a).toMatchObject({ solved: 0, misses: 1 })
    wait(MATHS_PENALTY_MS)
    game.send('a', 'answer', { sum: 0, value })
    // The same answer again, as when a message is sent twice.
    game.send('a', 'answer', { sum: 0, value })
    expect(game.view('a').boards.a).toMatchObject({ solved: 1, misses: 1 })
  })

  it('writes sums that are correct and never negative', () => {
    const random = seeded(5)
    for (let i = 0; i < 2000; i++) {
      const sum = makeSum(random)
      expect(sum.answer).toBe(solve(sum.text))
      expect(sum.answer).toBeGreaterThan(0)
    }
  })
})

describe('Color Word', () => {
  it('wants the word and not the ink, and ignores stale taps', () => {
    const game = playGame<ColorWordView>(colorword)
    const card = game.view('a').boards.a!.card!
    expect(card.ink).not.toBe(card.word)
    game.send('a', 'pick', { card: 0, color: card.word })
    game.send('a', 'pick', { card: 0, color: card.word })
    expect(game.view('a').boards.a).toMatchObject({ solved: 1, misses: 0 })
    game.send('b', 'pick', { card: 0, color: card.ink })
    expect(game.view('b').boards.b).toMatchObject({ solved: 0, misses: 1 })
    expect(game.view('b').boards.a!.card).toBeNull()
  })
})

describe('Memory Match', () => {
  const place = (game: ReturnType<typeof playGame<MemoryView>>, p: 'a' | 'b', row: number[]) =>
    row.forEach((gem) => game.send(p, 'place', { gem }))

  it('hides the row and the rival answer while recalling', () => {
    const game = playGame<MemoryView>(memorymatch)
    const row = game.view('a').row!
    wait(4000)
    expect(game.view('a')).toMatchObject({ phase: 'recall', row: null })
    place(game, 'a', row.slice(0, 2))
    expect(game.view('b').answers.a).toEqual([-1, -1])
    expect(game.view('a').answers.a).toEqual(row.slice(0, 2))
  })

  it('gives the round to the better memory and grows on a tie', () => {
    const game = playGame<MemoryView>(memorymatch)
    const row = game.view('a').row!
    wait(4000)
    place(game, 'a', row)
    place(game, 'b', row)
    wait(2300)
    expect(game.view(null)).toMatchObject({ level: 2, length: row.length + 1 })
    const longer = game.view('a').row!
    wait(5000)
    place(game, 'a', longer)
    place(game, 'b', [(longer[0]! + 1) % 6, ...longer.slice(1)])
    expect(game.winner()).toBe('a')
  })

  it('can take back a gem until the row is full', () => {
    const game = playGame<MemoryView>(memorymatch)
    wait(4000)
    place(game, 'a', [1, 2])
    game.send('a', 'undo')
    expect(game.view('a').answers.a).toEqual([1])
    place(game, 'a', [3, 4, 5])
    game.send('a', 'undo')
    expect(game.view('a').answers.a).toEqual([1, 3, 4, 5])
  })
})

describe('Tap Sequence', () => {
  it('only shows the pattern while it plays', () => {
    const game = playGame<TapSequenceView>(tapsequence)
    const { sequence, length } = game.view('a')
    expect(sequence).toHaveLength(length)
    game.send('a', 'press', { pad: sequence![0] })
    expect(game.view('a').progress.a).toBe(0)
    wait(3000)
    expect(game.view('a')).toMatchObject({ phase: 'repeat', sequence: null })
  })

  it('ends on the first slip', () => {
    const game = playGame<TapSequenceView>(tapsequence)
    const first = game.view('a').sequence![0]!
    wait(3000)
    game.send('a', 'press', { pad: (first + 1) % 4 })
    expect(game.view(null).slipped).toBe('a')
    expect(game.winner()).toBe('b')
  })

  it('levels up when both finish', () => {
    const game = playGame<TapSequenceView>(tapsequence)
    const sequence = game.view('a').sequence!
    wait(3000)
    for (const pad of sequence) {
      game.send('a', 'press', { pad })
      game.send('b', 'press', { pad })
    }
    expect(game.view(null).phase).toBe('passed')
    wait(1100)
    expect(game.view(null)).toMatchObject({ level: 2, phase: 'watch', stepMs: stepMs(2) })
  })
})

describe('Fastest Typer', () => {
  it('checks the text instead of trusting progress', () => {
    const game = playGame<TyperView>(fastesttyper)
    const line = game.view('a').lines[0]!
    game.send('a', 'type', { line: 0, text: line })
    expect(game.view('a').progress.a).toEqual({ line: 0, chars: 0 })
    wait(3000)
    game.send('a', 'type', { line: 0, text: `${line.slice(0, 5)}#` })
    expect(game.view('a').progress.a!.chars).toBe(0)
    game.send('a', 'type', { line: 0, text: line })
    expect(game.view('a').progress.a).toEqual({ line: 1, chars: 0 })
  })

  it('ends the moment someone finishes', () => {
    const game = playGame<TyperView>(fastesttyper)
    game.view('b').lines.forEach((text, line) => {
      wait(3000)
      game.send('b', 'type', { line, text })
    })
    expect(game.winner()).toBe('b')
  })

  it('uses lines anyone can type', () => {
    for (const line of LINES) expect(line).toMatch(/^[a-z]+( [a-z]+)*$/)
  })
})

describe('Dead Stop', () => {
  it('gives the attempt to the closer stop and hides it until the reveal', () => {
    const game = playGame<DeadStopView>(deadstop)
    wait(1400)
    const { targetMs } = game.view('a')
    wait(targetMs - 100)
    game.send('a', 'stop', { ms: targetMs - 100 })
    expect(game.view('b')).toMatchObject({ stopped: ['a'], stops: {} })
    wait(140)
    game.send('b', 'stop', { ms: targetMs + 40 })
    expect(game.view(null)).toMatchObject({
      phase: 'reveal',
      attemptWinnerId: 'b',
      wins: { a: 0, b: 1 },
      stops: { a: targetMs - 100, b: targetMs + 40 },
    })
  })

  it('does not accept a time the server clock rules out', () => {
    const game = playGame<DeadStopView>(deadstop)
    wait(1400)
    const { targetMs } = game.view('a')
    wait(1000)
    game.send('a', 'stop', { ms: targetMs })
    expect(game.view('a').stops.a).toBe(1000)
  })

  it('beats a rival who never stops', () => {
    const game = playGame<DeadStopView>(deadstop)
    while (game.onFinish.mock.calls.length === 0) {
      game.send('a', 'stop')
      wait(500)
    }
    expect(game.onFinish).toHaveBeenCalledWith('a')
  })
})

describe('Rock Paper Scissors', () => {
  it('knows what beats what', () => {
    expect(throwWinner({ a: 'rock', b: 'scissors' }, 'a', 'b')).toBe('a')
    expect(throwWinner({ a: 'rock', b: 'paper' }, 'a', 'b')).toBe('b')
    expect(throwWinner({ a: 'rock', b: 'rock' }, 'a', 'b')).toBeNull()
    expect(throwWinner({ b: 'rock' }, 'a', 'b')).toBe('b')
    expect(throwWinner({}, 'a', 'b')).toBeNull()
  })

  it('keeps picks secret, final, and then plays to two', () => {
    const game = playGame<RpsView>(rockpaperscissors)
    game.send('a', 'pick', { hand: 'rock' })
    game.send('a', 'pick', { hand: 'paper' })
    expect(game.view('b')).toMatchObject({ locked: ['a'], picks: {} })
    expect(game.view(null).picks).toEqual({})
    game.send('b', 'pick', { hand: 'scissors' })
    expect(game.view('b')).toMatchObject({ phase: 'reveal', throwWinnerId: 'a' })
    wait(2300)
    game.send('a', 'pick', { hand: 'rock' })
    game.send('b', 'pick', { hand: 'scissors' })
    expect(game.winner()).toBe('a')
  })
})

describe('Penalty Shootout', () => {
  it('scores when the keeper guesses wrong and swaps roles', () => {
    const game = playGame<PenaltyView>(penalty)
    const shooter = game.view(null).shooterId as 'a' | 'b'
    const keeper = shooter === 'a' ? 'b' : 'a'
    game.send(shooter, 'aim', { zone: 'left' })
    expect(game.view(keeper).picks).toEqual({})
    game.send(keeper, 'aim', { zone: 'right' })
    expect(game.view(null).goals[shooter]).toBe(1)
    wait(2700)
    expect(game.view(null)).toMatchObject({ kick: 2, shooterId: keeper, phase: 'aim' })
  })

  it('knows when a shootout is decided', () => {
    const result = (ga: number, gb: number, ta: number, tb: number) =>
      shootoutResult(['a', 'b'], { a: ga, b: gb }, { a: ta, b: tb })
    expect(result(0, 0, 0, 0)).toBeUndefined()
    expect(result(2, 0, 2, 1)).toBeUndefined()
    expect(result(2, 0, 2, 2)).toBe('a')
    expect(result(1, 2, 3, 2)).toBe('b')
    expect(result(2, 1, 3, 2)).toBeUndefined()
    expect(result(2, 2, 3, 3)).toBeUndefined()
    expect(result(3, 2, 4, 3)).toBeUndefined()
    expect(result(3, 2, 4, 4)).toBe('a')
    expect(result(2, 2, 6, 6)).toBeNull()
  })
})

describe('Drop Four', () => {
  it('finds lines in every direction', () => {
    const board = (cells: number[]) => {
      const b = Array<string | null>(COLUMNS * ROWS).fill(null)
      cells.forEach((c) => (b[c] = 'a'))
      return b
    }
    const at = (row: number, column: number) => row * COLUMNS + column
    const row = [at(0, 2), at(0, 3), at(0, 4), at(0, 5)]
    const column = [at(1, 0), at(2, 0), at(3, 0), at(4, 0)]
    const rising = [at(0, 0), at(1, 1), at(2, 2), at(3, 3)]
    const falling = [at(4, 1), at(3, 2), at(2, 3), at(1, 4)]
    for (const line of [row, column, rising, falling]) {
      for (const cell of line) {
        expect(new Set(lineThrough(board(line), cell))).toEqual(new Set(line))
      }
    }
    // Neighbouring indices on different rows are not a line.
    expect(lineThrough(board([5, 6, 7, 8]), 6)).toBeNull()
  })

  it('enforces turns and wins with four', () => {
    const game = playGame<DropFourView>(dropfour)
    const first = game.view(null).turnId as 'a' | 'b'
    const second = first === 'a' ? 'b' : 'a'
    game.send(second, 'drop', { column: 0 })
    expect(game.view(null).move).toBe(0)
    for (let i = 0; i < 3; i++) {
      game.send(first, 'drop', { column: 0 })
      game.send(second, 'drop', { column: 1 })
    }
    game.send(first, 'drop', { column: 0 })
    expect(game.view(null).line).toHaveLength(4)
    expect(game.winner()).toBe(first)
  })

  it('has a bot that wins when it can and blocks when it must', () => {
    const b = Array<string | null>(COLUMNS * ROWS).fill(null)
    b[0] = b[1] = b[2] = 'rival'
    expect(chooseColumn(b, 'me', 'rival', () => 0.5)).toBe(3)
    b[6] = b[COLUMNS + 6] = b[COLUMNS * 2 + 6] = 'me'
    expect(chooseColumn(b, 'me', 'rival', () => 0.5)).toBe(6)
  })
})

describe('Kaboom', () => {
  it('keeps the live wire secret until it goes off', () => {
    const game = playGame<KaboomView>(kaboom)
    let loser = ''
    for (let wire = 0; wire < WIRE_COUNT; wire++) {
      expect(game.view(null).liveWire).toBeNull()
      loser = game.view(null).turnId
      game.send(loser as 'a' | 'b', 'cut', { wire })
      if (game.view(null).phase === 'boom') break
      wait(1500)
    }
    expect(game.view('a').liveWire).not.toBeNull()
    expect(game.winner()).toBe(loser === 'a' ? 'b' : 'a')
  })
})

describe('Coin Flip', () => {
  it('gives the side to the first caller and stays undecided in the air', () => {
    const game = playGame<CoinFlipView>(coinflip)
    game.send('b', 'call', { side: 'tails' })
    game.send('a', 'call', { side: 'tails' })
    expect(game.view('a')).toMatchObject({
      phase: 'air',
      callerId: 'b',
      sides: { a: 'heads', b: 'tails' },
      result: null,
    })
    const winner = game.winner()
    expect(game.view('a').sides![winner!]).toBe(game.view('a').result)
  })
})
