import type { GameContext, GameRules } from '../engine/game'
import { pick } from '../engine/random'

export const SIDES = ['heads', 'tails'] as const
export type Side = (typeof SIDES)[number]

const CALL_MS = 5000
const FLIGHT_MS = 2600

interface State {
  phase: 'call' | 'air' | 'landed'
  callerId: string | null
  sides: Record<string, Side> | null
  result: Side | null
}

export interface CoinFlipView {
  phase: 'call' | 'air' | 'landed'
  /** Who called first. null when nobody did and sides were handed out. */
  callerId: string | null
  sides: Record<string, Side> | null
  /** Not even decided until it lands. */
  result: Side | null
}

function toss(ctx: GameContext, state: State, callerId: string | null, side: Side): void {
  const other: Side = side === 'heads' ? 'tails' : 'heads'
  const owner = callerId ?? ctx.players[0]
  ctx.clearDeadline()
  state.phase = 'air'
  state.callerId = callerId
  state.sides = { [owner]: side, [ctx.opponentOf(owner)]: other }
  ctx.after(FLIGHT_MS, () => {
    state.phase = 'landed'
    state.result = pick(ctx.random, SIDES)
    ctx.finish(ctx.players.find((id) => state.sides![id] === state.result) ?? null, 2600)
  })
  ctx.sync()
}

export const coinflip: GameRules<State, CoinFlipView> = {
  id: 'coinflip',

  start(ctx) {
    const state: State = { phase: 'call', callerId: null, sides: null, result: null }
    ctx.deadline(CALL_MS, () => toss(ctx, state, null, pick(ctx.random, SIDES)))
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'call' || state.phase !== 'call') return
    if (!(SIDES as readonly unknown[]).includes(input.side)) return
    toss(ctx, state, playerId, input.side as Side)
  },

  view: (state) => ({ ...state }),

  bot(ctx) {
    let called = false
    return (view) => {
      if (called || view.phase !== 'call') return
      called = true
      ctx.after(1600 + ctx.random() * 2200, () =>
        ctx.send({ type: 'call', side: pick(ctx.random, SIDES) }),
      )
    }
  },
}
