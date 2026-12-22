import { perPlayer, type GameContext, type GameRules } from '../engine/game'
import { randomInt } from '../engine/random'

/** The clock is readable for this long, then goes dark. */
export const LIGHTS_OUT_MS = 1500
const READY_MS = 1400
const REVEAL_MS = 2600
const OVERTIME_MS = 2000
const LATENCY_ALLOWANCE_MS = 500
const WINS_NEEDED = 2
const MAX_ATTEMPTS = 4

interface State {
  attempt: number
  phase: 'ready' | 'run' | 'reveal'
  targetMs: number
  startedAt: number
  /** Where each player stopped. null means they never did. */
  stops: Record<string, number | null>
  wins: Record<string, number>
  /** Total distance from the targets, to separate equal wins. */
  error: Record<string, number>
  attemptWinnerId: string | null
}

export interface DeadStopView {
  attempt: number
  phase: 'ready' | 'run' | 'reveal'
  targetMs: number
  /** Time already on the clock, for anyone who joins or resumes partway. */
  elapsedMs: number
  /** Players who have stopped. Where they stopped is secret until the reveal. */
  stopped: string[]
  stops: Record<string, number | null>
  wins: Record<string, number>
  attemptWinnerId: string | null
}

function startAttempt(ctx: GameContext, state: State): void {
  state.phase = 'ready'
  state.targetMs = randomInt(ctx.random, 30, 60) * 100
  state.stops = {}
  state.attemptWinnerId = null
  ctx.after(READY_MS, () => {
    state.phase = 'run'
    state.startedAt = ctx.now()
    ctx.after(state.targetMs + OVERTIME_MS, () => reveal(ctx, state, state.attempt))
    ctx.sync()
  })
  ctx.sync()
}

function reveal(ctx: GameContext, state: State, attempt: number): void {
  if (state.phase !== 'run' || state.attempt !== attempt) return
  state.phase = 'reveal'
  const [a, b] = ctx.players
  const miss = (id: string) => {
    const stop = state.stops[id]
    // Any stop beats no stop, however early it was.
    return stop == null ? state.targetMs + OVERTIME_MS : Math.abs(stop - state.targetMs)
  }
  for (const id of ctx.players) {
    state.stops[id] ??= null
    state.error[id]! += miss(id)
  }
  if (miss(a) !== miss(b)) {
    state.attemptWinnerId = miss(a) < miss(b) ? a : b
    state.wins[state.attemptWinnerId]!++
  }

  const champion = ctx.players.find((id) => state.wins[id]! >= WINS_NEEDED)
  if (champion) return ctx.finish(champion, REVEAL_MS)
  if (state.attempt >= MAX_ATTEMPTS) {
    const lead = state.wins[a]! - state.wins[b]! || state.error[b]! - state.error[a]!
    return ctx.finish(lead === 0 ? null : lead > 0 ? a : b, REVEAL_MS)
  }
  ctx.after(REVEAL_MS, () => {
    state.attempt++
    startAttempt(ctx, state)
  })
  ctx.sync()
}

export const deadstop: GameRules<State & { now: () => number }, DeadStopView> = {
  id: 'deadstop',

  start(ctx) {
    const state = {
      attempt: 1,
      phase: 'ready' as const,
      targetMs: 0,
      startedAt: 0,
      stops: {},
      wins: perPlayer(ctx.players, () => 0),
      error: perPlayer(ctx.players, () => 0),
      attemptWinnerId: null,
      now: () => ctx.now(),
    }
    startAttempt(ctx, state)
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'stop' || state.phase !== 'run') return
    if (state.stops[playerId] !== undefined) return
    // Timed by the client, for the same reason as Quick Draw.
    const measured = ctx.now() - state.startedAt
    const claimed = typeof input.ms === 'number' && Number.isFinite(input.ms) ? input.ms : measured
    state.stops[playerId] = Math.round(
      Math.min(measured, Math.max(claimed, measured - LATENCY_ALLOWANCE_MS, 0)),
    )
    if (ctx.players.every((id) => state.stops[id] !== undefined)) {
      return reveal(ctx, state, state.attempt)
    }
    ctx.sync()
  },

  view(state, viewer) {
    const stops =
      state.phase === 'reveal'
        ? state.stops
        : viewer !== null && state.stops[viewer] !== undefined
          ? { [viewer]: state.stops[viewer]! }
          : {}
    return {
      attempt: state.attempt,
      phase: state.phase,
      targetMs: state.targetMs,
      elapsedMs: state.phase === 'run' ? state.now() - state.startedAt : 0,
      stopped: Object.keys(state.stops),
      stops,
      wins: state.wins,
      attemptWinnerId: state.attemptWinnerId,
    }
  },

  bot(ctx) {
    let attempt = 0
    return (view) => {
      if (view.phase !== 'run' || view.attempt === attempt) return
      attempt = view.attempt
      const drift = (ctx.random() + ctx.random() - 1) * 750
      const ms = view.targetMs + drift
      ctx.after(ms, () => ctx.send({ type: 'stop', ms }))
    }
  },
}
