import { create } from 'zustand'
import type { GameId } from '@shared/catalog'
import type {
  ClientMessage,
  ClockView,
  Emote,
  ErrorCode,
  RoomView,
  ServerMessage,
} from '@shared/protocol'
import { getFighter, getNickname, getSeat, getStreak, recordMatch, setSeat } from './lib/storage'
import { openSocket, type Connection } from './net/connection'

/** A server countdown, pinned to this device's own clock. */
export interface Countdown {
  endsAt: number
  totalMs: number
}

export interface GameFrame {
  round: number
  state: unknown
  countdown: Countdown | null
  result: { winnerId: string | null } | null
}

export interface EmoteEvent {
  key: number
  from: string
  playerId: string | null
  emote: Emote
}

export type Failure = ErrorCode | 'practice_unavailable'
export type Role = 'player' | 'spectator' | 'practice'

interface Store {
  role: Role | null
  status: 'connecting' | 'online' | 'offline'
  /** My player id. null while watching. */
  me: string | null
  room: RoomView | null
  roomCountdown: Countdown | null
  waitingCountdown: Countdown | null
  game: GameFrame | null
  /** When the match froze, so countdowns can stand still. */
  frozenAt: number | null
  emotes: EmoteEvent[]
  /** Why we cannot be in this room. Final until the player does something. */
  failure: Failure | null

  enter(roomId: string): void
  watch(roomId: string): void
  practice(game?: GameId): void
  /** Gives up the seat for good. */
  leave(): void
  /** Closes the connection but keeps the seat, as when the page goes away. */
  hangUp(): void
  send(message: ClientMessage): void
  receive(message: ServerMessage): void
}

const EMOTE_MS = 2200
/** Errors that mean "you are not in this room". Others are noise to a player. */
const FATAL: readonly ErrorCode[] = [
  'room_full',
  'room_not_found',
  'room_closed',
  'too_many_spectators',
  'seat_moved',
  'server_full',
]

let connection: Connection | null = null
/** Guards against a slow practice import finishing after the player moved on. */
let visit = 0
let emoteKey = 0

export const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches

const pin = (clock: ClockView | null): Countdown | null =>
  clock && { endsAt: performance.now() + clock.remainingMs, totalMs: clock.totalMs }

const BLANK = {
  me: null,
  room: null,
  roomCountdown: null,
  waitingCountdown: null,
  game: null,
  frozenAt: null,
  emotes: [],
  failure: null,
} satisfies Partial<Store>

export const useStore = create<Store>((set, get) => {
  const begin = (role: Role) => {
    connection?.close()
    connection = null
    set({ ...BLANK, role, status: 'connecting' })
    return ++visit
  }

  /** Losing our own connection stops the clocks here, as it does on the server. */
  const onStatus = (status: 'online' | 'offline') =>
    set(
      status === 'offline' ? { status, frozenAt: get().frozenAt ?? performance.now() } : { status },
    )
  const isQuiet = () => get().room?.phase !== 'playing'

  return {
    ...BLANK,
    role: null,
    status: 'connecting',

    enter(roomId) {
      begin('player')
      connection = openSocket({
        hello: () => ({
          type: 'join',
          roomId,
          nickname: getNickname(),
          fighter: getFighter() ?? undefined,
          touch: isTouchDevice(),
          streak: getStreak(),
          token: getSeat(roomId) ?? undefined,
        }),
        onMessage: get().receive,
        onStatus,
        isQuiet,
      })
    },

    watch(roomId) {
      begin('spectator')
      connection = openSocket({
        hello: () => ({ type: 'watch', roomId, nickname: getNickname() }),
        onMessage: get().receive,
        onStatus,
        isQuiet,
      })
    },

    practice(game) {
      const mine = begin('practice')
      // The rules are a separate download that only practice needs.
      const start = ({ Practice }: typeof import('@shared/engine/practice')) => {
        if (mine !== visit) return
        const practice = new Practice({
          player: {
            nickname: getNickname() || 'You',
            fighter: getFighter() ?? undefined,
            // Asking for a game by name gets that game, keyboard or not.
            touch: isTouchDevice() && !game,
          },
          game,
          onMessage: (message) => mine === visit && get().receive(message),
        })
        connection = { send: (m) => practice.send(m), close: () => practice.dispose() }
        set({ status: 'online' })
      }
      import('@shared/engine/practice').then(start).catch((error: unknown) => {
        console.error(error)
        if (mine === visit) set({ failure: 'practice_unavailable' })
      })
    },

    leave() {
      const { room, role } = get()
      if (role === 'player' && room) setSeat(room.roomId, null)
      connection?.send({ type: 'leave' })
      get().hangUp()
    },

    hangUp() {
      connection?.close()
      connection = null
      visit++
      set({ ...BLANK, role: null })
    },

    send(message) {
      connection?.send(message)
    },

    receive(message) {
      switch (message.type) {
        case 'welcome':
          set({ me: message.playerId })
          if (get().role === 'player') setSeat(message.roomId, message.token)
          break

        case 'room': {
          const { room } = message
          const before = get()
          const { me, role } = before
          const roundChanged = room.phase !== 'playing' || room.match?.round !== before.game?.round
          set({
            room,
            roomCountdown: pin(room.clock),
            waitingCountdown: pin(room.waitingFor?.clock ?? null),
            frozenAt: room.waitingFor ? (before.frozenAt ?? performance.now()) : null,
            ...(roundChanged && room.phase !== 'round_end' ? { game: null } : {}),
          })
          if (role === 'player' && me && room.phase === 'match_end') {
            if (before.room && before.room.phase !== 'match_end') keepScore(room, me)
          }
          connection?.refresh?.()
          break
        }

        case 'game':
          set({
            game: {
              round: message.round,
              state: message.state,
              countdown: pin(message.clock),
              result: message.result,
            },
          })
          break

        case 'emote': {
          const key = ++emoteKey
          const { from, playerId, emote } = message
          // One bubble per person: a new one replaces the last.
          const others = get().emotes.filter((e) => e.from !== from)
          set({ emotes: [...others.slice(-3), { key, from, playerId, emote }] })
          setTimeout(() => set({ emotes: get().emotes.filter((e) => e.key !== key) }), EMOTE_MS)
          break
        }

        case 'error':
          if (FATAL.includes(message.code)) {
            const roomId = get().room?.roomId
            if (roomId && message.code !== 'seat_moved') setSeat(roomId, null)
            connection?.close()
            connection = null
            set({ failure: message.code })
          }
          break
      }
    },
  }
})

function keepScore(room: RoomView, me: string): void {
  const rival = room.players.find((p) => p.id !== me)
  if (!room.match || !rival) return
  recordMatch({
    rival: rival.nickname,
    fighter: rival.fighter,
    myScore: room.match.scores[me] ?? 0,
    rivalScore: room.match.scores[rival.id] ?? 0,
    won: room.match.winnerId === null ? null : room.match.winnerId === me,
    date: new Date().toISOString(),
    games: room.match.history.map((round) => round.game),
  })
}
