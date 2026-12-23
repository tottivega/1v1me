import { perPlayer, type GameContext, type GameRules } from '../engine/game'
import { randomInt } from '../engine/random'

export const PAD_COUNT = 4
const FIRST_LENGTH = 3
const LEVELS = 7
export const LEAD_IN_MS = 600

/** Gap between flashes. Each level plays a little faster. */
export const stepMs = (level: number) => Math.max(300, 620 - level * 45)
const repeatMs = (length: number) => 2500 + length * 750

interface State {
  level: number
  phase: 'watch' | 'repeat' | 'passed' | 'done'
  sequence: number[]
  progress: Record<string, number>
  finishedAt: Record<string, number>
  slipped: string | null
  /** The round's own clock, so a view can say how far the pattern has got. */
  now: () => number
  shownAt: number
}

export interface TapSequenceView {
  level: number
  levels: number
  length: number
  phase: 'watch' | 'repeat' | 'passed' | 'done'
  /** Only sent while it is being shown, and again once the game is over. */
  sequence: number[] | null
  stepMs: number
  /** Time since this pattern started, so someone who arrives late can catch up. */
  elapsedMs: number
  progress: Record<string, number>
  /** Who pressed the wrong pad. */
  slipped: string | null
}

function startLevel(ctx: GameContext, state: State): void {
  const length = FIRST_LENGTH + state.level - 1
  state.phase = 'watch'
  state.shownAt = ctx.now()
  state.sequence = Array.from({ length }, () => randomInt(ctx.random, 0, PAD_COUNT - 1))
  state.progress = perPlayer(ctx.players, () => 0)
  state.finishedAt = {}
  ctx.after(LEAD_IN_MS + length * stepMs(state.level) + 150, () => {
    state.phase = 'repeat'
    ctx.deadline(repeatMs(length), () => {
      const [a, b] = ctx.players
      const ahead = state.progress[a]! - state.progress[b]!
      state.phase = 'done'
      ctx.finish(ahead === 0 ? null : ahead > 0 ? a : b, 2200)
    })
    ctx.sync()
  })
  ctx.sync()
}

export const tapsequence: GameRules<State, TapSequenceView> = {
  id: 'tapsequence',

  start(ctx) {
    const state: State = {
      level: 1,
      phase: 'watch',
      sequence: [],
      progress: {},
      finishedAt: {},
      slipped: null,
      now: ctx.now,
      shownAt: 0,
    }
    startLevel(ctx, state)
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'press' || state.phase !== 'repeat') return
    const position = state.progress[playerId]!
    if (position >= state.sequence.length) return

    if (input.pad !== state.sequence[position]) {
      state.slipped = playerId
      state.phase = 'done'
      return ctx.finish(ctx.opponentOf(playerId), 2200)
    }

    state.progress[playerId] = position + 1
    if (position + 1 === state.sequence.length) state.finishedAt[playerId] = ctx.now()

    if (ctx.players.every((id) => state.finishedAt[id] !== undefined)) {
      if (state.level >= LEVELS) {
        const [a, b] = ctx.players
        const lead = state.finishedAt[a]! - state.finishedAt[b]!
        state.phase = 'done'
        return ctx.finish(lead === 0 ? null : lead < 0 ? a : b, 2200)
      }
      ctx.clearDeadline()
      state.phase = 'passed'
      ctx.after(1100, () => {
        state.level++
        startLevel(ctx, state)
      })
    }
    ctx.sync()
  },

  view: (state) => ({
    level: state.level,
    levels: LEVELS,
    length: state.sequence.length,
    phase: state.phase,
    sequence: state.phase === 'watch' || state.phase === 'done' ? state.sequence : null,
    stepMs: stepMs(state.level),
    elapsedMs: state.now() - state.shownAt,
    progress: state.progress,
    slipped: state.slipped,
  }),

  bot(ctx) {
    let remembered: number[] = []
    let level = 0
    return (view) => {
      if (view.phase === 'watch' && view.sequence) remembered = view.sequence
      if (view.phase !== 'repeat' || view.level === level) return
      level = view.level
      let wait = 500
      for (const pad of remembered) {
        wait += 280 + ctx.random() * 320
        const pressed = ctx.random() < 0.004 * view.length * view.level ? (pad + 1) % 4 : pad
        ctx.after(wait, () => ctx.send({ type: 'press', pad: pressed }))
      }
    }
  },
}
