import type { ClockView, GameInput } from '../protocol'
import type { AnyGameRules, GameContext } from './game'
import type { Random } from './random'
import { Scheduler, type Timer } from './scheduler'

const SYNC_SOON_MS = 60
const DEFAULT_LINGER_MS = 1600

interface RoundOptions {
  rules: AnyGameRules
  players: readonly [string, string]
  random: Random
  /** The game changed; everyone needs a fresh view. */
  onSync: () => void
  onFinish: (winnerId: string | null) => void
}

/** One minigame being played, from first view to final result. */
export class Round {
  private readonly scheduler = new Scheduler()
  /** Separate, so finishing can drop the game's timers but keep the linger. */
  private readonly outro = new Scheduler()
  private readonly ctx: GameContext
  private state: unknown
  private started = false
  private finished = false
  /** Set once the game is decided, while its ending plays out. */
  result: { winnerId: string | null } | null = null
  private clock: { timer: Timer; totalMs: number } | null = null
  private pendingSync: Timer | null = null

  constructor(private readonly options: RoundOptions) {
    const { players, random } = options
    this.ctx = {
      players,
      random,
      now: () => this.scheduler.now(),
      opponentOf: (id) => (id === players[0] ? players[1] : players[0]),
      after: (ms, fn) => this.scheduler.after(ms, fn),
      deadline: (ms, fn) => {
        this.clock?.timer.cancel()
        const timer = this.scheduler.after(ms, () => {
          this.clock = null
          fn()
        })
        this.clock = { timer, totalMs: ms }
      },
      clearDeadline: () => {
        this.clock?.timer.cancel()
        this.clock = null
      },
      sync: () => this.sync(),
      syncSoon: () => {
        if (this.finished || this.pendingSync) return
        this.pendingSync = this.scheduler.after(SYNC_SOON_MS, () => this.sync())
      },
      finish: (winnerId, lingerMs = DEFAULT_LINGER_MS) => {
        if (this.finished) return
        this.finished = true
        this.result = { winnerId }
        this.clock = null
        this.scheduler.dispose()
        if (this.started) options.onSync()
        this.outro.after(lingerMs, () => options.onFinish(winnerId))
      },
    }
  }

  start(): void {
    this.state = this.options.rules.start(this.ctx)
    this.started = true
    this.options.onSync()
  }

  input(playerId: string, input: GameInput): void {
    if (!this.started || this.finished) return
    this.options.rules.input(this.ctx, this.state, playerId, input)
  }

  view(viewer: string | null): unknown {
    return this.options.rules.view(this.state, viewer)
  }

  clockView(): ClockView | null {
    if (!this.clock) return null
    return { remainingMs: this.clock.timer.remaining(), totalMs: this.clock.totalMs }
  }

  pause(): void {
    this.scheduler.pause()
    this.outro.pause()
  }

  resume(): void {
    this.scheduler.resume()
    this.outro.resume()
  }

  dispose(): void {
    this.finished = true
    this.scheduler.dispose()
    this.outro.dispose()
  }

  private sync(): void {
    if (this.finished || !this.started) return
    this.pendingSync?.cancel()
    this.pendingSync = null
    this.options.onSync()
  }
}
