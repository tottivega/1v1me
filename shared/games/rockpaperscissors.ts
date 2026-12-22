import { perPlayer, type GameContext, type GameRules } from '../engine/game'
import { pick } from '../engine/random'

export const HANDS = ['rock', 'paper', 'scissors'] as const
export type Hand = (typeof HANDS)[number]
export const BEATS: Record<Hand, Hand> = { rock: 'scissors', paper: 'rock', scissors: 'paper' }

const PICK_MS = 6000
const REVEAL_MS = 2300
const WINS_NEEDED = 2
/** Enough ties in a row is its own kind of result. */
const MAX_THROWS = 8

interface State {
  throwNum: number
  phase: 'pick' | 'reveal'
  picks: Record<string, Hand>
  wins: Record<string, number>
  throwWinnerId: string | null
}

export interface RpsView {
  throwNum: number
  phase: 'pick' | 'reveal'
  /** Who has chosen. What they chose stays secret until both have. */
  locked: string[]
  picks: Record<string, Hand>
  wins: Record<string, number>
  winsNeeded: number
  /** null after a reveal is a tie. */
  throwWinnerId: string | null
}

function startThrow(ctx: GameContext, state: State): void {
  state.phase = 'pick'
  state.picks = {}
  state.throwWinnerId = null
  ctx.deadline(PICK_MS, () => reveal(ctx, state))
  ctx.sync()
}

function reveal(ctx: GameContext, state: State): void {
  ctx.clearDeadline()
  state.phase = 'reveal'
  const [a, b] = ctx.players
  state.throwWinnerId = throwWinner(state.picks, a, b)
  if (state.throwWinnerId) state.wins[state.throwWinnerId]!++

  const champion = ctx.players.find((id) => state.wins[id]! >= WINS_NEEDED)
  if (champion) return ctx.finish(champion, REVEAL_MS)
  if (state.throwNum >= MAX_THROWS) {
    const lead = state.wins[a]! - state.wins[b]!
    return ctx.finish(lead === 0 ? null : lead > 0 ? a : b, REVEAL_MS)
  }
  ctx.after(REVEAL_MS, () => {
    state.throwNum++
    startThrow(ctx, state)
  })
  ctx.sync()
}

/** Not choosing in time loses to any hand. */
export function throwWinner(picks: Record<string, Hand>, a: string, b: string): string | null {
  const handA = picks[a]
  const handB = picks[b]
  if (handA === handB) return null
  if (!handA) return b
  if (!handB) return a
  return BEATS[handA] === handB ? a : b
}

export const rockpaperscissors: GameRules<State, RpsView> = {
  id: 'rockpaperscissors',

  start(ctx) {
    const state: State = {
      throwNum: 1,
      phase: 'pick',
      picks: {},
      wins: perPlayer(ctx.players, () => 0),
      throwWinnerId: null,
    }
    startThrow(ctx, state)
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'pick' || state.phase !== 'pick' || state.picks[playerId]) return
    if (!(HANDS as readonly unknown[]).includes(input.hand)) return
    state.picks[playerId] = input.hand as Hand
    if (ctx.players.every((id) => state.picks[id])) return reveal(ctx, state)
    ctx.sync()
  },

  view(state, viewer) {
    const mine = viewer !== null ? state.picks[viewer] : undefined
    return {
      throwNum: state.throwNum,
      phase: state.phase,
      locked: Object.keys(state.picks),
      picks:
        state.phase === 'reveal' ? state.picks : viewer !== null && mine ? { [viewer]: mine } : {},
      wins: state.wins,
      winsNeeded: WINS_NEEDED,
      throwWinnerId: state.throwWinnerId,
    }
  },

  bot(ctx) {
    let throwNum = 0
    return (view) => {
      if (view.phase !== 'pick' || view.throwNum === throwNum) return
      throwNum = view.throwNum
      ctx.after(900 + ctx.random() * 1800, () =>
        ctx.send({ type: 'pick', hand: pick(ctx.random, HANDS) }),
      )
    }
  },
}
