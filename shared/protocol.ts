/**
 * Everything that crosses the wire.
 *
 * The server never sends patches. Each change sends the whole `RoomView`, so a
 * player who reconnects, a spectator who arrives late and a player who never
 * left all end up in the same state by the same path.
 */
import type { FighterId, GameId } from './catalog'

export const EMOTES = ['laugh', 'fire', 'skull', 'clap'] as const
export type Emote = (typeof EMOTES)[number]

export const BEST_OF = [3, 5, 7, 9] as const
export type BestOf = (typeof BEST_OF)[number]

export interface RoomConfig {
  bestOf: BestOf
  /** Games that may come up. Never empty. */
  games: GameId[]
  draft: 'off' | 'ban' | 'pick'
  /** Games each player bans or picks when the draft is on. */
  draftCount: 1 | 2 | 3
  /** Listed for anyone looking for a rival. Otherwise only the link leads here. */
  open: boolean
}

export interface PlayerView {
  id: string
  nickname: string
  fighter: FighterId
  ready: boolean
  connected: boolean
  streak: number
  /** Wants another match. Only meaningful in `match_end`. */
  rematch: boolean
}

export type RoomPhase = 'lobby' | 'draft' | 'intro' | 'playing' | 'round_end' | 'match_end'

export interface RoundRecord {
  game: GameId
  /** null is a draw: nobody scored. */
  winnerId: string | null
}

export interface DraftView {
  pool: GameId[]
  /** Players who have locked in. Their choices stay secret. */
  submitted: string[]
}

export interface MatchView {
  round: number
  game: GameId | null
  scores: Record<string, number>
  winsNeeded: number
  history: RoundRecord[]
  /** Players who tapped "next round". */
  nextVotes: string[]
  /** null until the match ends, and after one that ended level. */
  winnerId: string | null
  /** Why the match ended. null while it is still going. */
  ending: 'completed' | 'forfeit' | null
  /** No more rounds will be played. */
  decided: boolean
}

/** A countdown, sent as time left so client and server clocks never have to agree. */
export interface ClockView {
  remainingMs: number
  totalMs: number
}

export interface RoomView {
  roomId: string
  phase: RoomPhase
  hostId: string | null
  /** In join order. The first player is blue, the second is orange. */
  players: PlayerView[]
  spectators: number
  config: RoomConfig
  draft: DraftView | null
  match: MatchView | null
  /** Countdown for the current phase. While playing, games drive it. */
  clock: ClockView | null
  /** Set while the match waits for someone to come back. */
  waitingFor: { playerId: string; clock: ClockView } | null
}

/** Inputs are game specific. Each game validates its own fields. */
export interface GameInput {
  type: string
  [field: string]: unknown
}

export type ClientMessage =
  | {
      type: 'join'
      roomId: string
      nickname: string
      fighter?: string
      touch?: boolean
      streak?: number
      /** Secret handed out by `welcome`. Presenting it reclaims the same seat. */
      token?: string
    }
  | { type: 'watch'; roomId: string; nickname?: string }
  | { type: 'ready'; ready: boolean }
  | { type: 'fighter'; fighter: string }
  | { type: 'config'; config: RoomConfig }
  | { type: 'draft'; games: string[] }
  | { type: 'input'; round: number; input: GameInput }
  | { type: 'next' }
  | { type: 'rematch' }
  | { type: 'emote'; emote: string }
  | { type: 'leave' }
  | { type: 'ping' }

/** What a room can be called. Checked on both sides, so a typo never leaves the page. */
export const ROOM_ID = /^[A-Z0-9-]{3,16}$/

export type ErrorCode =
  | 'bad_message'
  | 'room_full'
  | 'room_not_found'
  | 'room_closed'
  | 'too_many_spectators'
  | 'rate_limited'
  | 'seat_moved'
  | 'server_full'

export type ServerMessage =
  | { type: 'welcome'; roomId: string; playerId: string; token: string }
  | { type: 'watching' }
  | { type: 'room'; room: RoomView }
  | {
      type: 'game'
      round: number
      state: unknown
      clock: ClockView | null
      /** Set once the game is decided, while its ending plays out. */
      result: { winnerId: string | null } | null
    }
  | { type: 'emote'; from: string; playerId: string | null; emote: Emote }
  | { type: 'error'; code: ErrorCode; message: string }
  | { type: 'pong' }

/** A room with a free seat, as listed by `GET /api/rooms`. */
export interface OpenRoom {
  roomId: string
  host: string
  fighter: FighterId
  bestOf: BestOf
  /** Epoch ms. */
  since: number
}
