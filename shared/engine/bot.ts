import type { ClientMessage, RoomView, ServerMessage } from '../protocol'
import { GAMES } from '../games'
import { shuffle, type Random } from './random'
import { Scheduler } from './scheduler'

/**
 * Plays a whole match through the same messages a person's browser sends and
 * receives, so it can sit in any seat: practice in the browser, or a test.
 */
export class Bot {
  private id = ''
  private room: RoomView | null = null
  private round = 0
  private think: ((view: unknown) => void) | null = null
  /** Thoughts about the current round. Dropped when it ends. */
  private timers = new Scheduler()
  private phaseKey = ''

  constructor(
    private readonly send: (message: ClientMessage) => void,
    private readonly random: Random = Math.random,
  ) {}

  receive(message: ServerMessage): void {
    if (message.type === 'welcome') this.id = message.playerId
    if (message.type === 'room') this.onRoom(message.room)
    if (message.type === 'game') this.onGame(message.round, message.state)
  }

  dispose(): void {
    this.timers.dispose()
  }

  private onRoom(room: RoomView): void {
    this.room = room
    // The rest reacts to phases, not to every update within one.
    const key = `${room.phase}/${room.match?.round ?? 0}/${room.players.length}/${room.config.bestOf}`
    const rivalWantsRematch = room.players.some((p) => p.id !== this.id && p.rematch)
    if (room.phase === 'match_end' && rivalWantsRematch) return this.later(500, { type: 'rematch' })
    if (room.phase === 'lobby' && !room.players.find((p) => p.id === this.id)?.ready) {
      return this.later(400, { type: 'ready', ready: true })
    }
    if (key === this.phaseKey) return
    this.phaseKey = key
    if (room.phase !== 'playing') {
      this.timers.dispose()
      this.timers = new Scheduler()
      this.think = null
    }
    if (room.phase === 'draft' && room.draft) {
      const games = shuffle(this.random, room.draft.pool).slice(0, room.config.draftCount)
      this.later(1500, { type: 'draft', games })
    }
    if (room.phase === 'round_end') this.later(900, { type: 'next' })
  }

  private onGame(round: number, state: unknown): void {
    const game = this.room?.match?.game
    if (!game) return
    if (!this.think || round !== this.round) {
      this.round = round
      const timers = this.timers
      this.think = GAMES[game].bot({
        me: this.id,
        rival: this.room!.players.find((p) => p.id !== this.id)!.id,
        random: this.random,
        send: (input) => this.send({ type: 'input', round, input }),
        after: (ms, fn) => timers.after(ms, fn),
      })
    }
    this.think(state)
  }

  private later(ms: number, message: ClientMessage): void {
    this.timers.after(ms, () => this.send(message))
  }
}
