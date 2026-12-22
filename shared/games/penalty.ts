import { perPlayer, type GameContext, type GameRules } from '../engine/game'
import { pick } from '../engine/random'

export const ZONES = ['left', 'center', 'right'] as const
/** As seen from behind the shooter, for both players. */
export type Zone = (typeof ZONES)[number]

const AIM_MS = 6000
const REVEAL_MS = 2700
const KICKS_EACH = 3
const MAX_KICKS_EACH = 6

interface Kick {
  shooterId: string
  goal: boolean
}

interface State {
  kick: number
  phase: 'aim' | 'reveal'
  shooterId: string
  picks: Record<string, Zone>
  goals: Record<string, number>
  history: Kick[]
}

export interface PenaltyView {
  /** 1-based, counting both players' kicks. */
  kick: number
  kicksEach: number
  suddenDeath: boolean
  phase: 'aim' | 'reveal'
  shooterId: string
  locked: string[]
  /** Your own pick while aiming, both once revealed. A missing shot flew wide. */
  picks: Record<string, Zone>
  goals: Record<string, number>
  history: Kick[]
}

const takenBy = (state: State, id: string) =>
  state.history.filter((kick) => kick.shooterId === id).length

/** The winner, null for a final draw, or undefined while it is still open. */
export function shootoutResult(
  players: readonly [string, string],
  goals: Record<string, number>,
  taken: Record<string, number>,
): string | null | undefined {
  const [a, b] = players
  const lead = goals[a]! - goals[b]!
  const leader = lead > 0 ? a : b
  if (taken[a]! < KICKS_EACH || taken[b]! < KICKS_EACH) {
    // Over early once the trailing player cannot catch up.
    const trailing = lead > 0 ? b : a
    const canStillScore = Math.max(0, KICKS_EACH - taken[trailing]!)
    return Math.abs(lead) > canStillScore ? leader : undefined
  }
  if (taken[a] !== taken[b]) return undefined
  if (lead !== 0) return leader
  return taken[a]! >= MAX_KICKS_EACH ? null : undefined
}

function startKick(ctx: GameContext, state: State): void {
  state.phase = 'aim'
  state.picks = {}
  ctx.deadline(AIM_MS, () => reveal(ctx, state))
  ctx.sync()
}

function reveal(ctx: GameContext, state: State): void {
  ctx.clearDeadline()
  state.phase = 'reveal'
  const keeperId = ctx.opponentOf(state.shooterId)
  // A keeper who never chose just stands there.
  state.picks[keeperId] ??= 'center'
  const shot = state.picks[state.shooterId]
  const goal = shot !== undefined && shot !== state.picks[keeperId]
  if (goal) state.goals[state.shooterId]!++
  state.history.push({ shooterId: state.shooterId, goal })

  const taken = Object.fromEntries(ctx.players.map((id) => [id, takenBy(state, id)]))
  const result = shootoutResult(ctx.players, state.goals, taken)
  if (result !== undefined) return ctx.finish(result, REVEAL_MS + 300)
  ctx.after(REVEAL_MS, () => {
    state.kick++
    state.shooterId = keeperId
    startKick(ctx, state)
  })
  ctx.sync()
}

export const penalty: GameRules<State, PenaltyView> = {
  id: 'penalty',

  start(ctx) {
    const state: State = {
      kick: 1,
      phase: 'aim',
      shooterId: pick(ctx.random, ctx.players),
      picks: {},
      goals: perPlayer(ctx.players, () => 0),
      history: [],
    }
    startKick(ctx, state)
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'aim' || state.phase !== 'aim' || state.picks[playerId]) return
    if (!(ZONES as readonly unknown[]).includes(input.zone)) return
    state.picks[playerId] = input.zone as Zone
    if (ctx.players.every((id) => state.picks[id])) return reveal(ctx, state)
    ctx.sync()
  },

  view(state, viewer) {
    const mine = viewer !== null ? state.picks[viewer] : undefined
    return {
      kick: state.kick,
      kicksEach: KICKS_EACH,
      suddenDeath: state.kick > KICKS_EACH * 2,
      phase: state.phase,
      shooterId: state.shooterId,
      locked: Object.keys(state.picks),
      picks:
        state.phase === 'reveal' ? state.picks : viewer !== null && mine ? { [viewer]: mine } : {},
      goals: state.goals,
      history: state.history,
    }
  },

  bot(ctx) {
    let kick = 0
    return (view) => {
      if (view.phase !== 'aim' || view.kick === kick) return
      kick = view.kick
      ctx.after(900 + ctx.random() * 1600, () =>
        ctx.send({ type: 'aim', zone: pick(ctx.random, ZONES) }),
      )
    }
  },
}
