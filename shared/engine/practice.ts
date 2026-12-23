import type { GameId } from '../catalog'
import type { ClientMessage, RoomConfig, ServerMessage } from '../protocol'
import { Bot } from './bot'
import { DEFAULT_CONFIG, Room, type JoinRequest } from './room'

export const PRACTICE_ROOM_ID = 'practice'

export interface PracticeOptions {
  player: JoinRequest
  /** Leave out to practise a normal match. */
  game?: GameId
  onMessage: (message: ServerMessage) => void
}

/**
 * A match against the bot, hosted entirely in this browser tab. It is the real
 * room running the real rules, so there is no practice version to keep in step.
 */
export class Practice {
  private readonly room: Room
  private readonly bot: Bot
  private playerId = ''
  private botId = ''

  constructor(options: PracticeOptions) {
    let count = 0
    this.bot = new Bot((message) => this.room.handle(this.botId, message))
    this.room = new Room(PRACTICE_ROOM_ID, {
      createId: () => `local-${++count}`,
      onClose: () => {},
      send: (memberId, message) => {
        // Delivered on a later tick, like a real connection: nobody should be
        // called back while they are still in the middle of sending. Copied for the
        // same reason: the screen must not see the engine's own objects change.
        const copy = structuredClone(message)
        queueMicrotask(() => {
          if (memberId === this.botId) this.bot.receive(copy)
          else options.onMessage(copy)
        })
      },
    })
    const me = this.room.join(options.player)
    if (me.ok) this.playerId = me.playerId

    const config: RoomConfig = options.game
      ? { ...DEFAULT_CONFIG, games: [options.game], bestOf: 3 }
      : DEFAULT_CONFIG
    this.room.handle(this.playerId, { type: 'config', config })

    this.botId = `local-${count + 1}`
    this.room.join({ nickname: 'Bot', fighter: 'robot' })
    this.room.handle(this.playerId, { type: 'ready', ready: true })
  }

  send(message: ClientMessage): void {
    this.room.handle(this.playerId, message)
  }

  dispose(): void {
    this.bot.dispose()
    this.room.dispose()
  }
}
