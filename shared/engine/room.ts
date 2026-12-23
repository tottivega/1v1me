import { FIGHTERS, GAME_IDS, isFighterId, isGameId, type FighterId, type GameId } from '../catalog'
import {
  BEST_OF,
  EMOTES,
  type ClientMessage,
  type ClockView,
  type Emote,
  type ErrorCode,
  type GameInput,
  type OpenRoom,
  type RoomConfig,
  type RoomPhase,
  type RoomView,
  type RoundRecord,
  type ServerMessage,
} from '../protocol'
import { GAMES } from '../games'
import { applyDraft, nextGame, playablePool } from './queue'
import { pick, type Random } from './random'
import { Round } from './round'
import { Scheduler, type Timer } from './scheduler'

export const TIMING = {
  draftMs: 20_000,
  introMs: 4_000,
  roundEndMs: 7_000,
  finalRoundEndMs: 2_600,
  /** How long a match waits for a dropped player before they forfeit. */
  reconnectMs: 20_000,
  /** Outside a match a seat is held longer: sharing the link on a phone often drops the socket. */
  lobbySeatMs: 90_000,
  /** A room nobody is connected to is kept this long. */
  emptyRoomMs: 90_000,
  /** A room where nothing happens closes eventually, even with tabs left open. */
  idleRoomMs: 30 * 60_000,
  emoteCooldownMs: 1_200,
} as const

export const MAX_SPECTATORS = 30
const NICKNAME_MAX = 16

export const DEFAULT_CONFIG: RoomConfig = {
  bestOf: 5,
  games: [...GAME_IDS],
  draft: 'off',
  draftCount: 1,
}

interface Player {
  id: string
  token: string
  nickname: string
  fighter: FighterId
  touch: boolean
  streak: number
  ready: boolean
  connected: boolean
  rematch: boolean
  lastEmoteAt: number
  seatTimer: Timer | null
}

interface Spectator {
  nickname: string
  lastEmoteAt: number
}

interface Match {
  round: number
  pool: GameId[]
  game: GameId | null
  scores: Record<string, number>
  history: RoundRecord[]
  nextVotes: Set<string>
  winnerId: string | null
  ending: 'completed' | 'forfeit' | null
}

export interface JoinRequest {
  nickname: string
  fighter?: unknown
  touch?: unknown
  streak?: unknown
  token?: unknown
}

export type JoinResult = { ok: true; playerId: string } | { ok: false; code: ErrorCode }

export interface RoomDeps {
  /** Delivers a message to one player or spectator, if they are connected. */
  send(memberId: string, message: ServerMessage): void
  /** The room is over and should be forgotten. */
  onClose(): void
  /** Called whenever the state worth keeping has changed. */
  onChange?(): void
  createId(): string
  random?: Random
}

/** What survives if the process hosting a room goes away. Rounds restart from their intro. */
export interface RoomSnapshot {
  roomId: string
  config: RoomConfig
  phase: RoomPhase
  players: Array<
    Pick<Player, 'id' | 'token' | 'nickname' | 'fighter' | 'touch' | 'streak' | 'ready' | 'rematch'>
  >
  match: (Omit<Match, 'nextVotes'> & { nextVotes: string[] }) | null
  draft: { pool: GameId[]; choices: Record<string, GameId[]> } | null
}

/**
 * One room and everything that happens in it: lobby, draft, rounds, rematches,
 * people dropping out and coming back.
 *
 * It has no idea how messages travel. The server puts sockets behind `send`,
 * and practice mode puts the browser's own store there.
 */
export class Room {
  readonly id: string
  readonly createdAt = Date.now()
  private phase: RoomPhase = 'lobby'
  private config: RoomConfig = { ...DEFAULT_CONFIG, games: [...DEFAULT_CONFIG.games] }
  private players: Player[] = []
  private spectators = new Map<string, Spectator>()
  private match: Match | null = null
  private draft: { pool: GameId[]; choices: Map<string, GameId[]> } | null = null
  private round: Round | null = null

  /** Drives the current phase. Paused while someone is missing. */
  private phaseTimers = new Scheduler()
  private phaseClock: { timer: Timer; totalMs: number } | null = null
  /** Seats, forfeits and cleanup. Never paused. */
  private readonly life = new Scheduler()
  private emptyTimer: Timer | null = null
  private idleTimer: Timer | null = null
  private waiting: { playerId: string; timer: Timer } | null = null
  private closed = false
  private readonly random: Random

  constructor(
    id: string,
    private readonly deps: RoomDeps,
  ) {
    this.id = id
    this.random = deps.random ?? Math.random
    this.touchIdle()
    this.watchForEmpty()
  }

  // ── Membership ──────────────────────────────────────────────────────────────

  join(request: JoinRequest): JoinResult {
    const returning =
      typeof request.token === 'string'
        ? this.players.find((p) => p.token === request.token)
        : undefined

    if (returning) {
      returning.connected = true
      returning.touch = !!request.touch
      returning.seatTimer?.cancel()
      returning.seatTimer = null
      this.welcome(returning)
      this.settleWaiting()
      this.changed()
      this.sendGame(returning.id)
      return { ok: true, playerId: returning.id }
    }

    if (this.players.length >= 2) return { ok: false, code: 'room_full' }

    const player: Player = {
      id: this.deps.createId(),
      token: this.deps.createId(),
      nickname: this.uniqueNickname(cleanNickname(request.nickname)),
      fighter: this.freeFighter(request.fighter),
      touch: !!request.touch,
      streak: clampStreak(request.streak),
      ready: false,
      connected: true,
      rematch: false,
      lastEmoteAt: -Infinity,
      seatTimer: null,
    }
    this.players.push(player)
    this.welcome(player)
    this.changed()
    return { ok: true, playerId: player.id }
  }

  watch(spectatorId: string, nickname: unknown): JoinResult {
    if (this.spectators.size >= MAX_SPECTATORS) return { ok: false, code: 'too_many_spectators' }
    const name = typeof nickname === 'string' ? cleanNickname(nickname, '') : ''
    this.spectators.set(spectatorId, { nickname: name || 'Spectator', lastEmoteAt: -Infinity })
    this.deps.send(spectatorId, { type: 'watching' })
    this.changed()
    this.sendGame(spectatorId)
    return { ok: true, playerId: spectatorId }
  }

  /** The connection dropped. They may come back. */
  disconnect(memberId: string): void {
    if (this.spectators.delete(memberId)) return this.changed()
    const player = this.player(memberId)
    if (!player?.connected) return
    player.connected = false

    if (this.inMatch) {
      this.waitFor(player)
    } else {
      if (this.phase === 'lobby') player.ready = false
      player.seatTimer = this.life.after(TIMING.lobbySeatMs, () => this.vacate(player))
    }
    this.changed()
  }

  /** They chose to go. There is nothing to wait for. */
  leave(memberId: string): void {
    if (this.spectators.delete(memberId)) return this.changed()
    const player = this.player(memberId)
    if (!player) return
    player.connected = false
    if (this.inMatch) this.forfeit(player)
    this.vacate(player)
  }

  get memberCount(): number {
    return this.players.filter((p) => p.connected).length + this.spectators.size
  }

  /** Someone is alone in the lobby, so a stranger could join. */
  get isOpen(): boolean {
    return this.phase === 'lobby' && this.players.length === 1 && this.players[0]!.connected
  }

  /** How this room introduces itself in the list of open rooms. */
  get listing(): OpenRoom {
    const host = this.players[0]
    return {
      roomId: this.id,
      host: host?.nickname ?? '',
      fighter: host?.fighter ?? FIGHTERS[0],
      bestOf: this.config.bestOf,
      since: this.createdAt,
    }
  }

  // ── Messages ────────────────────────────────────────────────────────────────

  handle(memberId: string, message: ClientMessage): void {
    if (this.closed) return
    this.touchIdle()

    if (message.type === 'emote') return this.emote(memberId, message.emote)

    const player = this.player(memberId)
    if (!player) return

    switch (message.type) {
      case 'ready':
        if (this.phase !== 'lobby') return
        player.ready = message.ready === true
        if (this.players.length === 2 && this.players.every((p) => p.ready && p.connected)) {
          return this.startMatch()
        }
        return this.changed()

      case 'fighter':
        if (this.phase !== 'lobby' || !isFighterId(message.fighter)) return
        if (this.players.some((p) => p !== player && p.fighter === message.fighter)) return
        player.fighter = message.fighter
        return this.changed()

      case 'config': {
        if (this.phase !== 'lobby' || this.players[0] !== player) return
        const config = parseConfig(message.config)
        if (!config) return
        this.config = config
        // Agreeing to one set of rules is not agreeing to another.
        for (const p of this.players) p.ready = false
        return this.changed()
      }

      case 'draft':
        return this.submitDraft(player, message.games)

      case 'input':
        if (this.phase !== 'playing' || this.waiting || message.round !== this.match?.round) return
        if (!isGameInput(message.input)) return
        return this.round?.input(player.id, message.input)

      case 'next':
        return this.voteNext(player)

      case 'rematch':
        return this.voteRematch(player)
    }
  }

  // ── Match flow ──────────────────────────────────────────────────────────────

  private startMatch(): void {
    const pool = playablePool(
      this.config.games,
      this.players.some((p) => p.touch),
    )
    this.match = {
      round: 0,
      pool: pool.length > 0 ? pool : GAME_IDS.filter((id) => playablePool([id], true).length > 0),
      game: null,
      scores: Object.fromEntries(this.players.map((p) => [p.id, 0])),
      history: [],
      nextVotes: new Set(),
      winnerId: null,
      ending: null,
    }
    for (const p of this.players) {
      p.ready = false
      p.rematch = false
    }
    // Drafting needs something left to choose from.
    if (this.config.draft === 'off' || this.match.pool.length < 3) return this.nextRound()

    this.draft = { pool: this.match.pool, choices: new Map() }
    this.enter('draft', TIMING.draftMs, () => this.finishDraft())
  }

  private submitDraft(player: Player, games: unknown): void {
    if (this.phase !== 'draft' || !this.draft || this.draft.choices.has(player.id)) return
    const pool = this.draft.pool
    const wanted = Array.isArray(games) ? games : []
    const choices = [...new Set(wanted)].filter(isGameId).filter((id) => pool.includes(id))
    this.draft.choices.set(player.id, choices.slice(0, this.config.draftCount))
    if (this.draft.choices.size === this.players.length) return this.finishDraft()
    this.changed()
  }

  private finishDraft(): void {
    if (!this.match || !this.draft) return
    const choices = [...this.draft.choices.values()].flat()
    this.match.pool = applyDraft(this.draft.pool, this.config.draft, choices)
    this.draft = null
    this.nextRound()
  }

  private nextRound(): void {
    const match = this.match
    if (!match) return
    match.round++
    match.nextVotes.clear()
    match.game = nextGame(
      match.pool,
      match.history.map((r) => r.game),
      this.random,
    )
    this.introduceRound()
  }

  private introduceRound(): void {
    this.enter('intro', TIMING.introMs, () => this.playRound())
  }

  private playRound(): void {
    const match = this.match
    const [a, b] = this.players
    if (!match?.game || !a || !b) return
    const round = new Round({
      rules: GAMES[match.game],
      players: [a.id, b.id],
      random: this.random,
      onSync: () => {
        for (const id of this.memberIds()) this.sendGame(id)
      },
      onFinish: (winnerId) => this.endRound(winnerId),
    })
    this.round = round
    // Players have to hear that the round is on before its first state arrives.
    this.enter('playing')
    round.start()
  }

  private endRound(winnerId: string | null): void {
    const match = this.match
    if (!match?.game) return
    this.round?.dispose()
    this.round = null
    match.history.push({ game: match.game, winnerId })
    if (winnerId) match.scores[winnerId] = (match.scores[winnerId] ?? 0) + 1

    const champion = this.champion(match)
    if (champion) {
      this.enter('round_end', TIMING.finalRoundEndMs, () => this.endMatch(champion, 'completed'))
    } else {
      this.enter('round_end', TIMING.roundEndMs, () => this.nextRound())
    }
  }

  private champion(match: Match): string | null {
    const needed = winsNeeded(this.config)
    const [a, b] = this.players
    if (!a || !b) return null
    const scoreA = match.scores[a.id] ?? 0
    const scoreB = match.scores[b.id] ?? 0
    if (scoreA >= needed) return a.id
    if (scoreB >= needed) return b.id
    // Draws extend a match, but not forever.
    if (match.history.length < this.config.bestOf * 2) return null
    if (scoreA === scoreB) return pick(this.random, [a.id, b.id])
    return scoreA > scoreB ? a.id : b.id
  }

  private voteNext(player: Player): void {
    const match = this.match
    if (this.phase !== 'round_end' || !match || this.waiting || this.champion(match)) return
    match.nextVotes.add(player.id)
    if (match.nextVotes.size === this.players.length) return this.nextRound()
    this.changed()
  }

  private endMatch(winnerId: string, ending: 'completed' | 'forfeit'): void {
    if (!this.match) return
    this.round?.dispose()
    this.round = null
    this.draft = null
    this.match.winnerId = winnerId
    this.match.ending = ending
    this.clearWaiting()
    for (const p of this.players) p.streak = p.id === winnerId ? p.streak + 1 : 0
    this.enter('match_end')
  }

  private forfeit(player: Player): void {
    const rival = this.players.find((p) => p !== player)
    if (rival) this.endMatch(rival.id, 'forfeit')
  }

  private voteRematch(player: Player): void {
    if (this.phase !== 'match_end') return
    player.rematch = true
    const rival = this.players.find((p) => p !== player)
    if (!rival?.connected) return this.returnToLobby()
    if (rival.rematch) return this.startMatch()
    this.changed()
  }

  private returnToLobby(): void {
    for (const p of this.players) p.seatTimer?.cancel()
    this.players = this.players.filter((p) => p.connected)
    this.match = null
    for (const p of this.players) {
      p.ready = false
      p.rematch = false
    }
    this.enter('lobby')
  }

  // ── Dropped players ─────────────────────────────────────────────────────────

  private get inMatch(): boolean {
    return this.phase !== 'lobby' && this.phase !== 'match_end'
  }

  private waitFor(player: Player): void {
    if (this.waiting) return
    this.phaseTimers.pause()
    this.round?.pause()
    this.waiting = {
      playerId: player.id,
      timer: this.life.after(TIMING.reconnectMs, () => {
        this.waiting = null
        // With nobody left there is no one to award the match to.
        if (this.players.every((p) => !p.connected)) return this.close()
        this.forfeit(player)
      }),
    }
  }

  /** Someone came back: carry on, or wait for whoever is still missing. */
  private settleWaiting(): void {
    if (!this.waiting) return
    const missing = this.players.find((p) => !p.connected)
    if (missing) {
      if (missing.id !== this.waiting.playerId) {
        this.waiting.timer.cancel()
        this.waiting = null
        this.waitFor(missing)
      }
      return
    }
    this.clearWaiting()
    this.phaseTimers.resume()
    this.round?.resume()
    // Clocks were frozen, so everyone needs the corrected time.
    for (const id of this.memberIds()) this.sendGame(id)
  }

  private clearWaiting(): void {
    this.waiting?.timer.cancel()
    this.waiting = null
  }

  /** Gives up a seat for good. After a match they stay listed until the room moves on. */
  private vacate(player: Player): void {
    player.seatTimer?.cancel()
    player.token = this.deps.createId()
    if (this.phase === 'match_end') {
      const rival = this.players.find((p) => p !== player)
      if (rival?.connected && rival.rematch) return this.returnToLobby()
    } else {
      this.players = this.players.filter((p) => p !== player)
    }
    this.changed()
  }

  // ── Output ──────────────────────────────────────────────────────────────────

  view(): RoomView {
    const match = this.match
    return {
      roomId: this.id,
      phase: this.phase,
      hostId: this.players[0]?.id ?? null,
      players: this.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        fighter: p.fighter,
        ready: p.ready,
        connected: p.connected,
        streak: p.streak,
        rematch: p.rematch,
      })),
      spectators: this.spectators.size,
      config: this.config,
      draft: this.draft && {
        pool: this.draft.pool,
        submitted: [...this.draft.choices.keys()],
      },
      match: match && {
        round: match.round,
        game: match.game,
        scores: match.scores,
        winsNeeded: winsNeeded(this.config),
        history: match.history,
        nextVotes: [...match.nextVotes],
        winnerId: match.winnerId,
        ending: match.ending,
      },
      clock: this.clockView(),
      waitingFor: this.waiting && {
        playerId: this.waiting.playerId,
        clock: { remainingMs: this.waiting.timer.remaining(), totalMs: TIMING.reconnectMs },
      },
    }
  }

  private clockView(): ClockView | null {
    if (!this.phaseClock) return null
    return { remainingMs: this.phaseClock.timer.remaining(), totalMs: this.phaseClock.totalMs }
  }

  private welcome(player: Player): void {
    this.deps.send(player.id, {
      type: 'welcome',
      roomId: this.id,
      playerId: player.id,
      token: player.token,
    })
  }

  private changed(): void {
    if (this.closed) return
    this.watchForEmpty()
    const room = this.view()
    for (const id of this.memberIds()) this.deps.send(id, { type: 'room', room })
    this.deps.onChange?.()
  }

  private sendGame(memberId: string): void {
    if (!this.round || !this.match || this.phase !== 'playing') return
    const viewer = this.player(memberId) ? memberId : null
    this.deps.send(memberId, {
      type: 'game',
      round: this.match.round,
      state: this.round.view(viewer),
      clock: this.round.clockView(),
      result: this.round.result,
    })
  }

  private emote(memberId: string, emote: string): void {
    if (!(EMOTES as readonly string[]).includes(emote)) return
    const player = this.player(memberId)
    const sender = player ?? this.spectators.get(memberId)
    if (!sender || this.life.now() - sender.lastEmoteAt < TIMING.emoteCooldownMs) return
    sender.lastEmoteAt = this.life.now()
    for (const id of this.memberIds()) {
      this.deps.send(id, {
        type: 'emote',
        from: sender.nickname,
        playerId: player?.id ?? null,
        emote: emote as Emote,
      })
    }
  }

  private memberIds(): string[] {
    return [...this.players.filter((p) => p.connected).map((p) => p.id), ...this.spectators.keys()]
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  private enter(phase: RoomPhase, durationMs?: number, onTimeout?: () => void): void {
    this.phaseTimers.dispose()
    this.phaseTimers = new Scheduler()
    this.phase = phase
    this.phaseClock =
      durationMs !== undefined && onTimeout
        ? { timer: this.phaseTimers.after(durationMs, onTimeout), totalMs: durationMs }
        : null
    this.changed()
  }

  private watchForEmpty(): void {
    if (this.memberCount > 0) {
      this.emptyTimer?.cancel()
      this.emptyTimer = null
    } else if (!this.emptyTimer) {
      this.emptyTimer = this.life.after(TIMING.emptyRoomMs, () => this.close())
    }
  }

  private touchIdle(): void {
    this.idleTimer?.cancel()
    this.idleTimer = this.life.after(TIMING.idleRoomMs, () => this.close())
  }

  close(): void {
    if (this.closed) return
    for (const id of this.memberIds()) {
      this.deps.send(id, { type: 'error', code: 'room_closed', message: 'This room has closed.' })
    }
    this.dispose()
    this.deps.onClose()
  }

  /** Stops everything without telling anyone. The room may live on elsewhere. */
  dispose(): void {
    this.closed = true
    this.round?.dispose()
    this.phaseTimers.dispose()
    this.life.dispose()
  }

  // ── Moving between processes ────────────────────────────────────────────────

  snapshot(): RoomSnapshot {
    return {
      roomId: this.id,
      config: this.config,
      phase: this.phase,
      players: this.players.map(
        ({ id, token, nickname, fighter, touch, streak, ready, rematch }) => ({
          id,
          token,
          nickname,
          fighter,
          touch,
          streak,
          ready,
          rematch,
        }),
      ),
      match: this.match && { ...this.match, nextVotes: [...this.match.nextVotes] },
      draft: this.draft && {
        pool: this.draft.pool,
        choices: Object.fromEntries(this.draft.choices),
      },
    }
  }

  /** Rebuilds a room with everyone away. The match resumes when both are back. */
  static restore(snapshot: RoomSnapshot, deps: RoomDeps): Room {
    const room = new Room(snapshot.roomId, deps)
    room.config = snapshot.config
    room.players = snapshot.players.map((p) => ({
      ...p,
      connected: false,
      lastEmoteAt: -Infinity,
      seatTimer: null,
    }))
    room.match = snapshot.match && {
      ...snapshot.match,
      nextVotes: new Set(snapshot.match.nextVotes),
    }
    switch (snapshot.phase) {
      case 'draft':
        room.draft = snapshot.draft && {
          pool: snapshot.draft.pool,
          choices: new Map(Object.entries(snapshot.draft.choices)),
        }
        room.enter('draft', TIMING.draftMs, () => room.finishDraft())
        break
      case 'intro':
      case 'playing':
        room.introduceRound()
        break
      case 'round_end': {
        const champion = room.match && room.champion(room.match)
        if (champion) {
          room.enter('round_end', TIMING.finalRoundEndMs, () =>
            room.endMatch(champion, 'completed'),
          )
        } else {
          room.enter('round_end', TIMING.roundEndMs, () => room.nextRound())
        }
        break
      }
      default:
        room.enter(snapshot.phase)
    }
    if (room.inMatch && room.players[0]) {
      room.waitFor(room.players[0])
    } else {
      for (const p of room.players) {
        p.seatTimer = room.life.after(TIMING.lobbySeatMs, () => room.vacate(p))
      }
    }
    return room
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private player(id: string): Player | undefined {
    return this.players.find((p) => p.id === id)
  }

  private uniqueNickname(nickname: string): string {
    const taken = this.players.some((p) => p.nickname.toLowerCase() === nickname.toLowerCase())
    return taken ? `${nickname.slice(0, NICKNAME_MAX - 2)} 2` : nickname
  }

  /** Two identical fighters would be impossible to tell apart. */
  private freeFighter(wanted: unknown): FighterId {
    const free = FIGHTERS.filter((id) => this.players.every((p) => p.fighter !== id))
    return isFighterId(wanted) && free.includes(wanted) ? wanted : pick(this.random, free)
  }
}

export function winsNeeded(config: RoomConfig): number {
  return Math.ceil(config.bestOf / 2)
}

export function cleanNickname(raw: unknown, fallback = 'Player'): string {
  if (typeof raw !== 'string') return fallback
  const clean = raw
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  return [...clean].slice(0, NICKNAME_MAX).join('').trim() || fallback
}

function clampStreak(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw)
    ? Math.max(0, Math.min(999, Math.floor(raw)))
    : 0
}

export function parseConfig(raw: unknown): RoomConfig | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { bestOf, games, draft, draftCount } = raw as Record<string, unknown>
  if (!(BEST_OF as readonly unknown[]).includes(bestOf)) return null
  if (!Array.isArray(games)) return null
  const known = GAME_IDS.filter((id) => games.includes(id))
  if (known.length === 0) return null
  return {
    bestOf: bestOf as RoomConfig['bestOf'],
    games: known,
    draft: draft === 'ban' || draft === 'pick' ? draft : 'off',
    draftCount: draftCount === 2 || draftCount === 3 ? draftCount : 1,
  }
}

function isGameInput(raw: unknown): raw is GameInput {
  return typeof raw === 'object' && raw !== null && typeof (raw as GameInput).type === 'string'
}
