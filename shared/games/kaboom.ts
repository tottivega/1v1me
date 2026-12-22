import type { GameContext, GameRules } from '../engine/game'
import { pick, randomInt } from '../engine/random'

/** Even, so going first and going second carry exactly the same risk. */
export const WIRE_COUNT = 8
const CUT_MS = 8000
const REVEAL_MS = 1500

interface State {
  liveWire: number
  /** Safe wires already cut, and by whom. */
  cuts: Array<{ wire: number; playerId: string }>
  phase: 'cut' | 'safe' | 'boom'
  turnId: string
}

export interface KaboomView {
  cuts: Array<{ wire: number; playerId: string }>
  phase: 'cut' | 'safe' | 'boom'
  /** Whose turn it is, or who just cut. */
  turnId: string
  /** The live wire, once it no longer matters. */
  liveWire: number | null
}

const wiresLeft = (cuts: State['cuts']) =>
  Array.from({ length: WIRE_COUNT }, (_, i) => i).filter((w) => !cuts.some((c) => c.wire === w))

function startTurn(ctx: GameContext, state: State): void {
  state.phase = 'cut'
  // Freezing up does not save you: the bomb picks for you.
  ctx.deadline(CUT_MS, () => cut(ctx, state, pick(ctx.random, wiresLeft(state.cuts))))
  ctx.sync()
}

function cut(ctx: GameContext, state: State, wire: number): void {
  ctx.clearDeadline()
  const playerId = state.turnId
  state.cuts.push({ wire, playerId })
  if (wire === state.liveWire) {
    state.phase = 'boom'
    return ctx.finish(ctx.opponentOf(playerId), 2800)
  }
  state.phase = 'safe'
  ctx.after(REVEAL_MS, () => {
    state.turnId = ctx.opponentOf(playerId)
    startTurn(ctx, state)
  })
  ctx.sync()
}

export const kaboom: GameRules<State, KaboomView> = {
  id: 'kaboom',

  start(ctx) {
    const state: State = {
      liveWire: randomInt(ctx.random, 0, WIRE_COUNT - 1),
      cuts: [],
      phase: 'cut',
      turnId: pick(ctx.random, ctx.players),
    }
    startTurn(ctx, state)
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'cut' || state.phase !== 'cut' || playerId !== state.turnId) return
    if (typeof input.wire !== 'number' || !wiresLeft(state.cuts).includes(input.wire)) return
    cut(ctx, state, input.wire)
  },

  view: (state) => ({
    cuts: state.cuts,
    phase: state.phase,
    turnId: state.turnId,
    liveWire: state.phase === 'boom' ? state.liveWire : null,
  }),

  bot(ctx) {
    let answered = -1
    return (view) => {
      if (view.phase !== 'cut' || view.turnId !== ctx.me || view.cuts.length === answered) return
      answered = view.cuts.length
      const wire = pick(ctx.random, wiresLeft(view.cuts))
      ctx.after(1100 + ctx.random() * 1500, () => ctx.send({ type: 'cut', wire }))
    }
  },
}
