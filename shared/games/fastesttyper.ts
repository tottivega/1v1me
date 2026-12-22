import { perPlayer, type GameRules } from '../engine/game'
import { shuffle } from '../engine/random'

export const TYPER_ROUND_MS = 60_000
export const LINE_COUNT = 5
/** 25 characters a second is 300 words a minute, past any human. */
const MAX_CHARS_PER_SECOND = 25

export const LINES = [
  'my grandma types faster than this',
  'winner picks the next pizza topping',
  'blink and you will miss me winning',
  'please hold your tears until the end',
  'this keyboard is on fire right now',
  'loser has to wash every single dish',
  'i was born with ten very fast thumbs',
  'the crowd goes wild for the left hand',
  'never trust a fox with your sandwich',
  'spelling is hard but losing is harder',
  'coffee first and world records later',
  'a frog in a cape is still just a frog',
  'nobody practices this except for you',
  'my cat walked here and still beat you',
  'nine quick wolves jog past the bakery',
  'bring snacks because this takes a while',
  'the robot said beep and then said ouch',
  'tiny hands can still make a big noise',
  'somebody call a doctor for that typing',
  'save some letters for the rest of us',
] as const

interface Progress {
  line: number
  chars: number
}

interface State {
  lines: string[]
  progress: Record<string, Progress>
  lastMoveAt: Record<string, number>
}

export interface TyperView {
  lines: string[]
  progress: Record<string, Progress>
}

export const fastesttyper: GameRules<State, TyperView> = {
  id: 'fastesttyper',

  start(ctx) {
    const state: State = {
      lines: shuffle(ctx.random, LINES).slice(0, LINE_COUNT),
      progress: perPlayer(ctx.players, () => ({ line: 0, chars: 0 })),
      lastMoveAt: {},
    }
    ctx.deadline(TYPER_ROUND_MS, () => {
      const [a, b] = ctx.players
      const ahead = typed(state, a) - typed(state, b)
      const lead = (state.lastMoveAt[a] ?? Infinity) - (state.lastMoveAt[b] ?? Infinity)
      if (ahead !== 0) return ctx.finish(ahead > 0 ? a : b)
      // NaN when neither player typed anything.
      ctx.finish(lead < 0 ? a : lead > 0 ? b : null)
    })
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'type' || typeof input.text !== 'string') return
    const progress = state.progress[playerId]!
    const line = state.lines[progress.line]
    // The client sends the text itself, so progress is checked and never claimed.
    if (!line || input.line !== progress.line || !line.startsWith(input.text)) return

    const gained = input.text.length - progress.chars
    const allowed = (ctx.now() / 1000) * MAX_CHARS_PER_SECOND + 5
    if (typed(state, playerId) + gained > allowed) return

    if (gained > 0) state.lastMoveAt[playerId] = ctx.now()
    if (input.text.length === line.length) {
      progress.line++
      progress.chars = 0
      if (progress.line === state.lines.length) return ctx.finish(playerId)
      return ctx.sync()
    }
    progress.chars = input.text.length
    ctx.syncSoon()
  },

  view: (state) => ({ lines: state.lines, progress: state.progress }),

  bot(ctx) {
    let started = false
    return (view) => {
      if (started) return
      started = true
      const pace = 150 + ctx.random() * 60
      let line = 0
      let chars = 0
      const press = () => {
        const text = view.lines[line]
        if (!text) return
        chars++
        ctx.send({ type: 'type', line, text: text.slice(0, chars) })
        if (chars === text.length) {
          line++
          chars = 0
        }
        ctx.after(pace * (0.6 + ctx.random() * 0.8) + (chars === 0 ? 350 : 0), press)
      }
      ctx.after(700, press)
    }
  },
}

function typed(state: State, playerId: string): number {
  const { line, chars } = state.progress[playerId]!
  return state.lines.slice(0, line).reduce((sum, l) => sum + l.length, 0) + chars
}
