import type { GameContext, GameRules } from '../engine/game'

const WAIT_MIN_MS = 1800
const WAIT_MAX_MS = 5200
const WINDOW_MS = 3000
/** After the first hit lands, how long a rival's earlier hit may still be in flight. */
const PHOTO_FINISH_MS = 450
/** The most network delay a player can be credited for. */
export const LATENCY_ALLOWANCE_MS = 300
/** Nobody reacts faster than this; a lower claim is ignored. */
const HUMAN_FLOOR_MS = 90

interface State {
  phase: 'steady' | 'draw' | 'done'
  signalAt: number
  times: Record<string, number>
  early: string | null
  winnerId: string | null
  resolving: boolean
}

export interface ReactionView {
  phase: 'steady' | 'draw' | 'done'
  /** Reaction times in ms. A rival's stays hidden until the end. */
  times: Record<string, number>
  /** Who jumped before the signal. */
  early: string | null
  winnerId: string | null
}

function settle(ctx: GameContext, state: State): void {
  const [a, b] = ctx.players
  const timeA = state.times[a] ?? Infinity
  const timeB = state.times[b] ?? Infinity
  state.phase = 'done'
  state.winnerId = timeA === timeB ? null : timeA < timeB ? a : b
  ctx.finish(state.winnerId, 2400)
}

export const reactiontest: GameRules<State, ReactionView> = {
  id: 'reactiontest',

  start(ctx) {
    const state: State = {
      phase: 'steady',
      signalAt: 0,
      times: {},
      early: null,
      winnerId: null,
      resolving: false,
    }
    ctx.after(WAIT_MIN_MS + ctx.random() * (WAIT_MAX_MS - WAIT_MIN_MS), () => {
      state.phase = 'draw'
      state.signalAt = ctx.now()
      ctx.after(WINDOW_MS, () => settle(ctx, state))
      ctx.sync()
    })
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'hit' || state.phase === 'done') return
    if (state.times[playerId] !== undefined) return

    // The client says "early" when it had not seen the signal yet, even if the
    // signal went out while its message was travelling.
    if (state.phase === 'steady' || input.early === true) {
      state.early = playerId
      state.phase = 'done'
      state.winnerId = ctx.opponentOf(playerId)
      return ctx.finish(state.winnerId, 2400)
    }

    // Each client times itself, so a slow connection does not lose the duel.
    // The server only believes claims its own clock could explain.
    const measured = ctx.now() - state.signalAt
    const claimed = typeof input.ms === 'number' && input.ms >= HUMAN_FLOOR_MS ? input.ms : measured
    state.times[playerId] = Math.round(
      Math.min(measured, Math.max(claimed, measured - LATENCY_ALLOWANCE_MS)),
    )

    if (ctx.players.every((id) => state.times[id] !== undefined)) return settle(ctx, state)
    if (!state.resolving) {
      state.resolving = true
      ctx.after(PHOTO_FINISH_MS, () => settle(ctx, state))
    }
    ctx.sync()
  },

  view(state, viewer) {
    const times =
      state.phase === 'done'
        ? state.times
        : viewer !== null && viewer in state.times
          ? { [viewer]: state.times[viewer]! }
          : {}
    return { phase: state.phase, times, early: state.early, winnerId: state.winnerId }
  },

  bot(ctx) {
    let done = false
    return (view) => {
      if (done || view.phase !== 'draw') return
      done = true
      const ms = 240 + ctx.random() * 170
      ctx.after(ms, () => ctx.send({ type: 'hit', ms }))
    }
  },
}
