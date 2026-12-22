import { byScore, perPlayer, type GameRules } from '../engine/game'

export const CLICK_ROUND_MS = 10_000
/** Fast humans peak around 14 clicks a second. Anything past this is a script. */
export const CLICKS_PER_SECOND_CAP = 20

interface State {
  clicks: Record<string, number>
  recent: Record<string, number[]>
  lastClickAt: Record<string, number>
}

export interface ClickSpeedView {
  clicks: Record<string, number>
}

export const clickspeed: GameRules<State, ClickSpeedView> = {
  id: 'clickspeed',

  start(ctx) {
    const state: State = {
      clicks: perPlayer(ctx.players, () => 0),
      recent: perPlayer(ctx.players, () => []),
      lastClickAt: {},
    }
    ctx.deadline(CLICK_ROUND_MS, () =>
      ctx.finish(byScore(ctx.players, state.clicks, state.lastClickAt)),
    )
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'click') return
    const now = ctx.now()
    const recent = state.recent[playerId]!.filter((t) => now - t < 1000)
    state.recent[playerId] = recent
    if (recent.length >= CLICKS_PER_SECOND_CAP) return
    recent.push(now)
    state.clicks[playerId]!++
    state.lastClickAt[playerId] = now
    ctx.syncSoon()
  },

  view: (state) => ({ clicks: state.clicks }),

  bot(ctx) {
    let started = false
    const pace = 125 + ctx.random() * 40
    const click = () => {
      ctx.send({ type: 'click' })
      ctx.after(pace * (0.7 + ctx.random() * 0.6), click)
    }
    return () => {
      if (started) return
      started = true
      ctx.after(300, click)
    }
  },
}
