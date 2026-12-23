import { randomUUID } from 'node:crypto'
import { Room, type RoomDeps } from '@shared/engine/room'
import type { ClientMessage, ErrorCode, OpenRoom, ServerMessage } from '@shared/protocol'
import type { Directory } from './directory'

export const HEARTBEAT_MS = 4000
/** A remote player whose instance has gone quiet this long is treated as dropped. */
const REMOTE_SILENCE_MS = 3 * HEARTBEAT_MS
const SAVE_DELAY_MS = 150
/** Long enough for a page to reload and find its round exactly where it was. */
const HANDOVER_GRACE_MS = 1500
/** More than one instance can sensibly run. Beyond this, new rooms are turned away. */
export const MAX_ROOMS = 1000
const OPEN_ROOMS_CACHE_MS = 1500

const ERROR_TEXT: Record<ErrorCode, string> = {
  bad_message: 'That message made no sense.',
  room_full: 'Two players are already in this room.',
  room_not_found: 'This room does not exist or has ended.',
  room_closed: 'This room has closed.',
  too_many_spectators: 'This room has too many spectators.',
  rate_limited: 'Too many messages. Slow down.',
  seat_moved: 'You opened this match somewhere else.',
  server_full: 'Every room on this server is taken.',
}
/** After these, the session is in no room. */
const EVICTIONS: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  'room_full',
  'room_not_found',
  'room_closed',
  'too_many_spectators',
  'seat_moved',
  'server_full',
])

export function errorMessage(code: ErrorCode): ServerMessage {
  return { type: 'error', code, message: ERROR_TEXT[code] }
}

type Entry = Extract<ClientMessage, { type: 'join' | 'watch' }>

/** One browser connected to this instance. */
export interface Session {
  readonly id: string
  send(message: ServerMessage): void
}

interface LocalSession extends Session {
  /** How it entered its room. Replayed, with its token, if the room moves. */
  entry: Entry | null
  hostId: string | null
  /** Entering a room is asynchronous; later messages wait their turn. */
  queue: Promise<void>
  /** Already on its way back into a room that moved. */
  returning: boolean
  closed: boolean
}

/** Where a room member's messages go. */
interface Address {
  instanceId: string
  sessionId: string
}

interface HostedRoom {
  room: Room
  addresses: Map<string, Address>
  heardFrom: Map<string, number>
  saveTimer: ReturnType<typeof setTimeout> | null
  handOverTimer: ReturnType<typeof setTimeout> | null
  listed: boolean
}

/** Traffic between instances. */
type Wire =
  | { kind: 'client'; roomId: string; from: Address; message: ClientMessage }
  | { kind: 'gone'; roomId: string; from: Address }
  | { kind: 'alive'; roomId: string; from: Address[] }
  | { kind: 'server'; sessionId: string; message: ServerMessage }
  /** Without a session it concerns everyone in the room. */
  | { kind: 'moved'; roomId: string; sessionId?: string }

const keyOf = (address: Address) => `${address.instanceId}/${address.sessionId}`

/**
 * Connects sessions to rooms.
 *
 * Each room is hosted by exactly one instance, which runs its timers and rules.
 * Sessions on other instances are relayed to it. If the host disappears, another
 * instance claims the room, restores the last snapshot and carries on.
 */
export class Hub {
  private sessions = new Map<string, LocalSession>()
  private hosted = new Map<string, HostedRoom>()
  private opening = new Map<string, Promise<HostedRoom | null>>()
  /** Rooms being let go. Whoever wants in waits until that is finished. */
  private leaving = new Map<string, Promise<void>>()
  private heartbeat: ReturnType<typeof setInterval>
  private beating = false

  constructor(private readonly directory: Directory) {
    this.heartbeat = setInterval(() => void this.beat(), HEARTBEAT_MS)
    this.heartbeat.unref()
  }

  async start(): Promise<void> {
    await this.directory.onMessage((message) => {
      void this.onWire(message as Wire).catch(logError)
    })
  }

  // ── Sessions ────────────────────────────────────────────────────────────────

  connect(send: (message: ServerMessage) => void): Session {
    const session: LocalSession = {
      id: randomUUID(),
      send: (message) => {
        // Remembered so this seat can be reclaimed if the room has to move.
        if (message.type === 'welcome' && session.entry?.type === 'join') {
          session.entry = { ...session.entry, token: message.token }
        }
        // Forgotten, or it would walk back in uninvited when the room moves.
        if (message.type === 'error' && EVICTIONS.has(message.code)) {
          session.entry = null
          session.hostId = null
        }
        send(message)
      },
      entry: null,
      hostId: null,
      queue: Promise.resolve(),
      returning: false,
      closed: false,
    }
    this.sessions.set(session.id, session)
    return session
  }

  receive(sessionId: string, message: ClientMessage): void {
    const session = this.sessions.get(sessionId)
    if (!session) return
    if (message.type === 'ping') return session.send({ type: 'pong' })
    this.enqueue(session, () => this.route(session, message))
  }

  disconnect(sessionId: string): void {
    const session = this.sessions.get(sessionId)
    if (!session) return
    session.closed = true
    this.enqueue(session, async () => {
      this.sessions.delete(sessionId)
      await this.depart(session)
    })
  }

  private enqueue(session: LocalSession, task: () => Promise<void>): void {
    session.queue = session.queue.then(task).catch(logError)
  }

  private async route(session: LocalSession, message: ClientMessage): Promise<void> {
    if (message.type === 'join' || message.type === 'watch') {
      // One browser, one room: going elsewhere gives up the seat here.
      if (session.entry) await this.toHost(session, { type: 'leave' })
      session.entry = message
      return this.enter(session)
    }
    if (!session.entry) return
    await this.toHost(session, message)
    if (message.type === 'leave') {
      session.entry = null
      session.hostId = null
    }
  }

  private async enter(session: LocalSession): Promise<void> {
    if (!session.entry || session.closed) return
    await this.leaving.get(session.entry.roomId)
    session.hostId = await this.directory.claim(session.entry.roomId)
    await this.toHost(session, session.entry)
  }

  private async toHost(session: LocalSession, message: ClientMessage): Promise<void> {
    const { entry, hostId } = session
    if (!entry || !hostId) return
    const from = this.addressOf(session)
    if (hostId === this.directory.instanceId) {
      return this.onClientMessage(entry.roomId, from, message)
    }
    const wire: Wire = { kind: 'client', roomId: entry.roomId, from, message }
    await this.directory.publish(hostId, wire)
  }

  private async depart(session: LocalSession): Promise<void> {
    const { entry, hostId } = session
    session.entry = null
    session.hostId = null
    if (!entry || !hostId) return
    const from = this.addressOf(session)
    if (hostId === this.directory.instanceId) return this.onGone(entry.roomId, from)
    const wire: Wire = { kind: 'gone', roomId: entry.roomId, from }
    await this.directory.publish(hostId, wire)
  }

  private addressOf(session: Session): Address {
    return { instanceId: this.directory.instanceId, sessionId: session.id }
  }

  private localSessionsIn(roomId: string): LocalSession[] {
    return [...this.sessions.values()].filter((s) => s.entry?.roomId === roomId)
  }

  // ── Hosting ─────────────────────────────────────────────────────────────────

  private async onClientMessage(
    roomId: string,
    from: Address,
    message: ClientMessage,
  ): Promise<void> {
    if (message.type !== 'join' && message.type !== 'watch') {
      const hosted = this.hosted.get(roomId)
      const memberId = hosted && this.memberAt(hosted, from)
      if (!hosted || !memberId) return this.redirect(roomId, from)
      if (message.type === 'leave') {
        this.forgetMember(hosted, memberId)
        hosted.room.leave(memberId)
        this.handOverIfStranded(roomId, hosted)
      } else {
        hosted.room.handle(memberId, message)
      }
      return
    }

    if (!this.hosted.has(roomId)) {
      // The claim that led here may have been let go since.
      await this.leaving.get(roomId)
      if ((await this.directory.claim(roomId)) !== this.directory.instanceId) {
        return this.redirect(roomId, from)
      }
    }
    const joining = message.type === 'join'
    const hosted = await this.open(roomId, joining)
    if (!hosted) return this.sendTo(from, errorMessage(joining ? 'server_full' : 'room_not_found'))

    // Entering again, because the room moved or a message went missing.
    const before = this.memberAt(hosted, from)
    if (before && !joining) {
      this.forgetMember(hosted, before)
      hosted.room.disconnect(before)
    }

    // The room answers during `join`, before we know the member's id, so replies
    // to an id nobody holds yet belong to whoever is entering.
    this.entering = from
    const memberId = message.type === 'watch' ? randomUUID() : null
    const result =
      message.type === 'watch'
        ? hosted.room.watch(memberId!, message.nickname)
        : hosted.room.join(before ? { ...message, token: hosted.room.tokenOf(before) } : message)
    this.entering = null
    if (!result.ok) return this.sendTo(from, errorMessage(result.code))
    this.attach(hosted, result.playerId, from)
    this.handOverIfStranded(roomId, hosted)
  }

  /** Someone here is unknown: the room moved without them hearing. They enter again. */
  private async redirect(roomId: string, from: Address): Promise<void> {
    const { instanceId, sessionId } = from
    if (instanceId === this.directory.instanceId) return this.follow(roomId, sessionId)
    const wire: Wire = { kind: 'moved', roomId, sessionId }
    await this.directory.publish(from.instanceId, wire)
  }

  private entering: Address | null = null

  private attach(hosted: HostedRoom, memberId: string, address: Address): void {
    hosted.addresses.set(memberId, address)
    hosted.heardFrom.set(memberId, performance.now())
  }

  private async open(roomId: string, create: boolean): Promise<HostedRoom | null> {
    const existing = this.hosted.get(roomId)
    if (existing) return existing
    // Two players arriving together must not each restore their own copy.
    let opening = this.opening.get(roomId)
    if (!opening) {
      opening = this.openRoom(roomId).finally(() => this.opening.delete(roomId))
      this.opening.set(roomId, opening)
    }
    const hosted = await opening
    const found = hosted ?? this.hosted.get(roomId)
    if (found) return found
    if (create && this.hosted.size < MAX_ROOMS) {
      return this.host(roomId, (deps) => new Room(roomId, deps))
    }
    await this.directory.release(roomId)
    // Somebody may have opened it while we were letting go.
    if (this.hosted.has(roomId) || this.opening.has(roomId)) await this.directory.claim(roomId)
    return null
  }

  private async openRoom(roomId: string): Promise<HostedRoom | null> {
    const snapshot = await this.directory.load(roomId)
    if (!snapshot) return null
    return this.host(roomId, (deps) => Room.restore(snapshot, deps))
  }

  private host(roomId: string, make: (deps: RoomDeps) => Room): HostedRoom {
    const addresses = new Map<string, Address>()
    const hosted: HostedRoom = {
      room: null as unknown as Room,
      addresses,
      heardFrom: new Map(),
      saveTimer: null,
      handOverTimer: null,
      listed: false,
    }
    const deps: RoomDeps = {
      createId: randomUUID,
      send: (memberId, message) => {
        if (message.type === 'welcome' && this.entering) {
          // A seat claimed from a new place: tell the old one it has moved.
          const previous = addresses.get(memberId)
          if (previous && keyOf(previous) !== keyOf(this.entering)) {
            this.sendTo(previous, errorMessage('seat_moved'))
          }
          this.attach(hosted, memberId, this.entering)
        }
        const address = addresses.get(memberId) ?? this.entering
        if (address) this.sendTo(address, message)
      },
      onChange: () => this.changed(roomId),
      onClose: () => void this.retire(roomId).catch(logError),
    }
    hosted.room = make(deps)
    this.hosted.set(roomId, hosted)
    return hosted
  }

  private changed(roomId: string): void {
    const hosted = this.hosted.get(roomId)
    if (!hosted) return
    hosted.saveTimer ??= setTimeout(() => {
      hosted.saveTimer = null
      if (this.hosted.get(roomId) !== hosted) return
      void this.directory.save(hosted.room.snapshot()).catch(logError)
      void this.updateListing(hosted).catch(logError)
    }, SAVE_DELAY_MS)
  }

  private async updateListing(hosted: HostedRoom): Promise<void> {
    const { room } = hosted
    if (room.isOpen) {
      hosted.listed = true
      await this.directory.list(room.listing)
    } else if (hosted.listed) {
      hosted.listed = false
      await this.directory.unlist(room.id)
    }
  }

  private onGone(roomId: string, from: Address): void {
    const hosted = this.hosted.get(roomId)
    const memberId = hosted && this.memberAt(hosted, from)
    if (!hosted || !memberId) return
    this.forgetMember(hosted, memberId)
    hosted.room.disconnect(memberId)
    this.handOverIfStranded(roomId, hosted)
  }

  private memberAt(hosted: HostedRoom, address: Address): string | undefined {
    const key = keyOf(address)
    for (const [memberId, a] of hosted.addresses) if (keyOf(a) === key) return memberId
    return undefined
  }

  private forgetMember(hosted: HostedRoom, memberId: string): void {
    hosted.addresses.delete(memberId)
    hosted.heardFrom.delete(memberId)
  }

  private sendTo(address: Address, message: ServerMessage): void {
    if (address.instanceId === this.directory.instanceId) {
      this.sessions.get(address.sessionId)?.send(message)
      return
    }
    const wire: Wire = { kind: 'server', sessionId: address.sessionId, message }
    void this.directory.publish(address.instanceId, wire).catch(logError)
  }

  /** The room ended for good. */
  private async retire(roomId: string): Promise<void> {
    this.drop(roomId)
    await this.letGo(roomId, () => this.directory.forget(roomId))
  }

  private async letGo(roomId: string, work: () => Promise<void>): Promise<void> {
    const done = work()
    const settled = done.catch(() => {})
    this.leaving.set(roomId, settled)
    try {
      await done
    } finally {
      if (this.leaving.get(roomId) === settled) this.leaving.delete(roomId)
    }
  }

  private drop(roomId: string): HostedRoom | undefined {
    const hosted = this.hosted.get(roomId)
    if (!hosted) return undefined
    if (hosted.saveTimer) clearTimeout(hosted.saveTimer)
    if (hosted.handOverTimer) clearTimeout(hosted.handOverTimer)
    this.hosted.delete(roomId)
    hosted.room.dispose()
    return hosted
  }

  // ── Moving rooms ────────────────────────────────────────────────────────────

  /**
   * An instance without connections can be suspended at any moment, so a room
   * never stays where nobody is connected directly.
   */
  private handOverIfStranded(roomId: string, hosted: HostedRoom): void {
    if (!this.directory.shared || !this.isStranded(hosted)) return
    const move = () => {
      hosted.handOverTimer = null
      if (this.hosted.get(roomId) !== hosted || !this.isStranded(hosted)) return
      void this.handOver(roomId).catch(logError)
    }
    // Nobody left means nobody to spare a restarted round, so there is no reason to wait.
    if (hosted.addresses.size === 0) move()
    else hosted.handOverTimer ??= setTimeout(move, HANDOVER_GRACE_MS)
  }

  private isStranded(hosted: HostedRoom): boolean {
    const here = this.directory.instanceId
    return [...hosted.addresses.values()].every((address) => address.instanceId !== here)
  }

  private async handOver(roomId: string): Promise<void> {
    const hosted = this.hosted.get(roomId)
    if (!hosted) return
    const snapshot = hosted.room.snapshot()
    this.drop(roomId)
    await this.letGo(roomId, async () => {
      await this.directory.save(snapshot)
      if (hosted.listed) await this.directory.unlist(roomId)
      await this.directory.release(roomId)
    })
    await this.announceMove(roomId, hosted)
  }

  private async announceMove(roomId: string, hosted: HostedRoom): Promise<void> {
    const homes = new Set([...hosted.addresses.values()].map((address) => address.instanceId))
    homes.delete(this.directory.instanceId)
    const wire: Wire = { kind: 'moved', roomId }
    await Promise.all([...homes].map((home) => this.directory.publish(home, wire)))
  }

  /** Finds the room's new host and takes this instance's sessions there. */
  private follow(roomId: string, sessionId?: string): void {
    for (const session of this.localSessionsIn(roomId)) {
      if (session.returning || (sessionId && session.id !== sessionId)) continue
      session.returning = true
      this.enqueue(session, async () => {
        session.returning = false
        // They may have gone elsewhere while this waited its turn.
        if (session.entry?.roomId === roomId) await this.enter(session)
      })
    }
  }

  private async beat(): Promise<void> {
    // A slow directory must not leave beats piling up behind each other.
    if (this.beating) return
    this.beating = true
    try {
      const hosted = [...this.hosted].map(([roomId, room]) => this.keep(roomId, room))
      const relayed = [...this.relayedRooms()].map(([roomId, s]) => this.checkHost(roomId, s))
      // One room's trouble is not another's.
      await Promise.all([...hosted, ...relayed].map((work) => work.catch(logError)))
    } finally {
      this.beating = false
    }
  }

  /** Holds on to a room this instance hosts. */
  private async keep(roomId: string, hosted: HostedRoom): Promise<void> {
    const kept = await this.directory.renew(roomId)
    if (this.hosted.get(roomId) !== hosted) return
    if (!kept) {
      // We were away long enough to lose it. Whoever has it now is right.
      this.drop(roomId)
      this.follow(roomId)
      return this.announceMove(roomId, hosted)
    }
    for (const [memberId, address] of [...hosted.addresses]) {
      if (address.instanceId === this.directory.instanceId) continue
      if (performance.now() - (hosted.heardFrom.get(memberId) ?? 0) < REMOTE_SILENCE_MS) continue
      this.forgetMember(hosted, memberId)
      hosted.room.disconnect(memberId)
    }
    this.handOverIfStranded(roomId, hosted)
    await this.updateListing(hosted)
  }

  /** Rooms hosted elsewhere that sessions here are playing in. */
  private relayedRooms(): Map<string, LocalSession[]> {
    const rooms = new Map<string, LocalSession[]>()
    for (const session of this.sessions.values()) {
      if (!session.entry || !session.hostId) continue
      if (session.hostId === this.directory.instanceId) continue
      const { roomId } = session.entry
      rooms.set(roomId, [...(rooms.get(roomId) ?? []), session])
    }
    return rooms
  }

  private async checkHost(roomId: string, sessions: LocalSession[]): Promise<void> {
    const host = await this.directory.claim(roomId)
    if (sessions.some((s) => s.hostId !== host)) return this.follow(roomId)
    const from = sessions.map((s) => this.addressOf(s))
    const wire: Wire = { kind: 'alive', roomId, from }
    await this.directory.publish(host, wire)
  }

  private async onWire(wire: Wire): Promise<void> {
    switch (wire.kind) {
      case 'client':
        return this.onClientMessage(wire.roomId, wire.from, wire.message)
      case 'gone':
        return this.onGone(wire.roomId, wire.from)
      case 'alive': {
        const hosted = this.hosted.get(wire.roomId)
        const members = wire.from.map((address) => hosted && this.memberAt(hosted, address))
        for (const id of members) if (id) hosted?.heardFrom.set(id, performance.now())
        const strangers = wire.from.filter((_, i) => !members[i])
        await Promise.all(strangers.map((stranger) => this.redirect(wire.roomId, stranger)))
        return
      }
      case 'server':
        this.sessions.get(wire.sessionId)?.send(wire.message)
        return
      case 'moved':
        return this.follow(wire.roomId, wire.sessionId)
    }
  }

  // ── Status ──────────────────────────────────────────────────────────────────

  get roomCount(): number {
    return this.hosted.size
  }

  private openRoomsCache: { at: number; rooms: Promise<OpenRoom[]> } | null = null

  /** Everyone on the list page asks every few seconds, so one answer serves them all. */
  openRooms(): Promise<OpenRoom[]> {
    const cache = this.openRoomsCache
    if (cache && performance.now() - cache.at < OPEN_ROOMS_CACHE_MS) return cache.rooms
    const rooms = this.directory.openRooms()
    this.openRoomsCache = { at: performance.now(), rooms }
    rooms.catch(() => (this.openRoomsCache = null))
    return rooms
  }

  /** Hands every room to another instance, or at least to the next process. */
  async shutdown(): Promise<void> {
    clearInterval(this.heartbeat)
    await Promise.all([...this.hosted.keys()].map((roomId) => this.handOver(roomId)))
    await this.directory.close()
  }
}

function logError(error: unknown): void {
  console.error('[hub]', error)
}
