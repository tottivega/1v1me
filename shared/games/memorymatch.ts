import { perPlayer, type GameRules, type GameContext } from '../engine/game'
import { randomInt } from '../engine/random'

export const GEM_COUNT = 6
const FIRST_LENGTH = 4
const LEVELS = 5
const REVEAL_MS = 2200

interface State {
  level: number
  phase: 'memorize' | 'recall' | 'reveal'
  row: number[]
  answers: Record<string, number[]>
  finishedAt: Record<string, number>
  correct: Record<string, number>
}

export interface MemoryView {
  level: number
  levels: number
  length: number
  phase: 'memorize' | 'recall' | 'reveal'
  /** The gems to remember. null while recalling. */
  row: number[] | null
  /** What each player has placed. A rival's gems are masked as -1 until the reveal. */
  answers: Record<string, number[]>
  /** Correct positions, once revealed. */
  correct: Record<string, number>
}

const memorizeMs = (length: number) => 1200 + length * 550
const recallMs = (length: number) => 3000 + length * 1100

function startLevel(ctx: GameContext, state: State): void {
  const length = FIRST_LENGTH + state.level - 1
  state.phase = 'memorize'
  state.row = Array.from({ length }, () => randomInt(ctx.random, 0, GEM_COUNT - 1))
  state.answers = perPlayer(ctx.players, () => [])
  state.finishedAt = {}
  state.correct = {}
  ctx.deadline(memorizeMs(length), () => {
    state.phase = 'recall'
    ctx.deadline(recallMs(length), () => reveal(ctx, state))
    ctx.sync()
  })
  ctx.sync()
}

function reveal(ctx: GameContext, state: State): void {
  ctx.clearDeadline()
  state.phase = 'reveal'
  for (const id of ctx.players) {
    state.correct[id] = state.row.filter((gem, i) => state.answers[id]![i] === gem).length
  }
  const [a, b] = ctx.players
  if (state.correct[a] !== state.correct[b]) {
    return ctx.finish(state.correct[a]! > state.correct[b]! ? a : b, 2800)
  }
  if (state.level >= LEVELS) {
    // Still level at the end: whoever finished the last row first.
    const timeA = state.finishedAt[a] ?? Infinity
    const timeB = state.finishedAt[b] ?? Infinity
    return ctx.finish(timeA === timeB ? null : timeA < timeB ? a : b, 2800)
  }
  ctx.after(REVEAL_MS, () => {
    state.level++
    startLevel(ctx, state)
  })
  ctx.sync()
}

export const memorymatch: GameRules<State, MemoryView> = {
  id: 'memorymatch',

  start(ctx) {
    const state: State = {
      level: 1,
      phase: 'memorize',
      row: [],
      answers: {},
      finishedAt: {},
      correct: {},
    }
    startLevel(ctx, state)
    return state
  },

  input(ctx, state, playerId, input) {
    if (state.phase !== 'recall') return
    const answer = state.answers[playerId]!
    if (answer.length >= state.row.length) return
    if (input.type === 'undo') {
      answer.pop()
    } else if (input.type === 'place') {
      const gem = input.gem
      if (typeof gem !== 'number' || !Number.isInteger(gem) || gem < 0 || gem >= GEM_COUNT) return
      answer.push(gem)
      if (answer.length === state.row.length) state.finishedAt[playerId] = ctx.now()
    } else return
    if (ctx.players.every((id) => state.finishedAt[id] !== undefined)) return reveal(ctx, state)
    ctx.sync()
  },

  view(state, viewer) {
    const open = state.phase === 'reveal'
    const answers: Record<string, number[]> = {}
    for (const [id, gems] of Object.entries(state.answers)) {
      answers[id] = open || viewer === null || viewer === id ? gems : gems.map(() => -1)
    }
    return {
      level: state.level,
      levels: LEVELS,
      length: state.row.length,
      phase: state.phase,
      row: state.phase === 'recall' ? null : state.row,
      answers,
      correct: state.correct,
    }
  },

  bot(ctx) {
    let remembered: number[] = []
    let level = 0
    return (view) => {
      if (view.phase === 'memorize' && view.row) remembered = view.row
      if (view.phase !== 'recall' || view.level === level) return
      level = view.level
      const slip = 0.03 * remembered.length
      let wait = 700
      remembered.forEach((gem) => {
        wait += 350 + ctx.random() * 450
        const placed = ctx.random() < slip / 2 ? (gem + 1) % GEM_COUNT : gem
        ctx.after(wait, () => ctx.send({ type: 'place', gem: placed }))
      })
    }
  },
}
