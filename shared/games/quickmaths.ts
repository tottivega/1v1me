import { byScore, perPlayer, type GameRules } from '../engine/game'
import { pick, randomInt, type Random } from '../engine/random'

export const MATHS_ROUND_MS = 20_000
/** A wrong answer freezes the keypad, so guessing costs more than thinking. */
export const MATHS_PENALTY_MS = 900
const SUM_COUNT = 80

export interface Sum {
  text: string
  answer: number
}

interface State {
  /** Both players work through the same list, so nobody gets an easier draw. */
  sums: Sum[]
  solved: Record<string, number>
  misses: Record<string, number>
  frozenUntil: Record<string, number>
  lastSolvedAt: Record<string, number>
}

export interface MathsBoard {
  /** null when it is the rival's: they may be ahead, and it is your next sum. */
  sum: string | null
  solved: number
  misses: number
}
export interface QuickMathsView {
  boards: Record<string, MathsBoard>
}

export function makeSum(random: Random): Sum {
  const kind = pick(random, ['add', 'add', 'subtract', 'subtract', 'times'] as const)
  if (kind === 'add') {
    const a = randomInt(random, 3, 29)
    const b = randomInt(random, 3, 29)
    return { text: `${a} + ${b}`, answer: a + b }
  }
  if (kind === 'subtract') {
    const b = randomInt(random, 2, 15)
    const answer = randomInt(random, 2, 20)
    return { text: `${answer + b} − ${b}`, answer }
  }
  const a = randomInt(random, 2, 9)
  const b = randomInt(random, 2, 9)
  return { text: `${a} × ${b}`, answer: a * b }
}

export const quickmaths: GameRules<State, QuickMathsView> = {
  id: 'quickmaths',

  start(ctx) {
    const state: State = {
      sums: Array.from({ length: SUM_COUNT }, () => makeSum(ctx.random)),
      solved: perPlayer(ctx.players, () => 0),
      misses: perPlayer(ctx.players, () => 0),
      frozenUntil: perPlayer(ctx.players, () => 0),
      lastSolvedAt: {},
    }
    ctx.deadline(MATHS_ROUND_MS, () =>
      ctx.finish(byScore(ctx.players, state.solved, state.lastSolvedAt)),
    )
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'answer' || typeof input.value !== 'number') return
    // The answer names its sum, so one that arrives late cannot spoil the next.
    if (input.sum !== state.solved[playerId]) return
    const now = ctx.now()
    if (now < state.frozenUntil[playerId]!) return
    const sum = state.sums[state.solved[playerId]!]
    if (!sum) return
    if (input.value === sum.answer) {
      state.solved[playerId]!++
      state.lastSolvedAt[playerId] = now
    } else {
      state.misses[playerId]!++
      state.frozenUntil[playerId] = now + MATHS_PENALTY_MS
    }
    ctx.sync()
  },

  view(state, viewer) {
    // Whoever is ahead sees what the other will get next, so only the player still
    // has it on screen. A spectator could be the rival in a second tab.
    const behind = Math.min(...Object.values(state.solved))
    const boards: Record<string, MathsBoard> = {}
    for (const id of Object.keys(state.solved)) {
      const solved = state.solved[id]!
      const visible = viewer === null ? solved === behind : viewer === id
      boards[id] = {
        sum: visible ? (state.sums[solved]?.text ?? null) : null,
        solved,
        misses: state.misses[id]!,
      }
    }
    return { boards }
  },

  bot(ctx) {
    let working = ''
    return (view) => {
      const board = view.boards[ctx.me]!
      const key = `${board.solved}/${board.misses}`
      if (key === working || !board.sum) return
      working = key
      const answer = solve(board.sum)
      const value = ctx.random() < 0.08 ? answer + 1 : answer
      ctx.after(MATHS_PENALTY_MS + 900 + ctx.random() * 1500, () =>
        ctx.send({ type: 'answer', sum: board.solved, value }),
      )
    }
  },
}

function solve(text: string): number {
  const [a, op, b] = text.split(' ')
  const x = Number(a)
  const y = Number(b)
  return op === '+' ? x + y : op === '×' ? x * y : x - y
}
