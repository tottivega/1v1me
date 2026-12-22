import { randomUUID } from 'node:crypto'
import { Room, type RoomDeps } from '@shared/engine/room'
import type { ClientMessage, ErrorCode, ServerMessage } from '@shared/protocol'
import type { Directory } from './directory'

export const HEARTBEAT_MS = 4000
/** A remote player whose instance has gone quiet this long is treated as dropped. */
const REMOTE_SILENCE_MS = 3 * HEARTBEAT_MS
const SAVE_DELAY_MS = 150

const ERROR_TEXT: Record<ErrorCode, string> = {
  bad_message: 'That message made no sense.',
  room_full: 'Two players are already in this room.',
  room_not_found: 'This room does not exist or has ended.',
  room_closed: 'This room has closed.',
  too_many_spectators: 'This room has too many spectators.',
  rate_limited: 'Too many messages. Slow down.',
  seat_moved: 'You opened this match somewhere else.',
}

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
  listed: boolean
}

/** Traffic between instances. */
type Wire =
  | { kind: 'client'; roomId: string; from: Address; message: ClientMessage }
  | { kind: 'gone'; roomId: string; from: Address }
  | { kind: 'alive'; from: Address[] }
  | { kind: 'server'; sessionId: string; message: ServerMessage }
  | { kind: 'moved'; roomId: string }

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
  private heartbeat: ReturnType<typeof setInterval>

  constructor(private readonly directory: Directory) {
    this.heartbeat = setInterval(() => void this.beat().catch(logError), HEARTBEAT_MS)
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
        send(message)
      },
      entry: null,
      hostId: null,
      queue: Promise.resolve(),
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
      if (session.entry) await this.depart(session)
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
      if (!hosted || !memberId) return
      if (message.type === 'leave') {
        this.forgetMember(hosted, memberId)
        hosted.room.leave(memberId)
      } else {
        hosted.room.handle(memberId, message)
      }
      return
    }

    const hosted = await this.open(roomId, message.type === 'join')
    if (!hosted) return this.sendTo(from, errorMessage('room_not_found'))

    // The room answers during `join`, before we know the member's id, so replies
    // to an id nobody holds yet belong to whoever is entering.
    this.entering = from
    const memberId = message.type === 'watch' ? randomUUID() : null
    const result =
      message.type === 'watch'
        ? hosted.room.watch(memberId!, message.nickname)
        : hosted.room.join(message)
    this.entering = null
    if (!result.ok) return this.sendTo(from, errorMessage(result.code))
    this.attach(hosted, result.playerId, from)
  }

  private entering: Address | null = null

  private attach(hosted: HostedRoom, memberId: string, address: Address): void {
    hosted.addresses.set(memberId, address)
    hosted.heardFrom.set(memberId, Date.now())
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
    if (hosted) return hosted
    if (create)
      return this.hosted.get(roomId) ?? this.host(roomId, (deps) => new Room(roomId, deps))
    await this.directory.release(roomId)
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
      await this.directory.list({ roomId: room.id, host: room.hostName, since: room.createdAt })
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
    await this.directory.forget(roomId)
    await this.directory.release(roomId)
  }

  private drop(roomId: string): HostedRoom | undefined {
    const hosted = this.hosted.get(roomId)
    if (!hosted) return undefined
    if (hosted.saveTimer) clearTimeout(hosted.saveTimer)
    this.hosted.delete(roomId)
    hosted.room.dispose()
    return hosted
  }

  // ── Moving rooms ────────────────────────────────────────────────────────────

  /**
   * An instance without connections can be suspended at any moment, so a room
   * never stays where all of its members are remote.
   */
  private handOverIfStranded(roomId: string, hosted: HostedRoom): void {
    const homes = [...hosted.addresses.values()].map((a) => a.instanceId)
    if (homes.length === 0 || homes.includes(this.directory.instanceId)) return
    void this.handOver(roomId).catch(logError)
  }

  private async handOver(roomId: string): Promise<void> {
    const snapshot = this.hosted.get(roomId)?.room.snapshot()
    const hosted = this.drop(roomId)
    if (!snapshot || !hosted) return
    await this.directory.save(snapshot)
    await this.directory.release(roomId)
    const homes = new Set([...hosted.addresses.values()].map((a) => a.instanceId))
    const wire: Wire = { kind: 'moved', roomId }
    for (const home of homes) {
      if (home !== this.directory.instanceId) await this.directory.publish(home, wire)
    }
  }

  /** Finds the room's new host and takes this instance's sessions there. */
  private async follow(roomId: string): Promise<void> {
    for (const session of this.localSessionsIn(roomId)) {
      this.enqueue(session, () => this.enter(session))
    }
  }

  private async beat(): Promise<void> {
    for (const [roomId, hosted] of [...this.hosted]) {
      if (!(await this.directory.renew(roomId))) {
        // We were away long enough to lose it. Whoever has it now is right.
        this.drop(roomId)
        await this.follow(roomId)
        continue
      }
      for (const [memberId, address] of [...hosted.addresses]) {
        if (address.instanceId === this.directory.instanceId) continue
        if (Date.now() - (hosted.heardFrom.get(memberId) ?? 0) < REMOTE_SILENCE_MS) continue
        this.forgetMember(hosted, memberId)
        hosted.room.disconnect(memberId)
      }
      await this.updateListing(hosted)
    }

    const remote = new Map<string, LocalSession[]>()
    for (const session of this.sessions.values()) {
      if (!session.entry || !session.hostId) continue
      if (session.hostId === this.directory.instanceId) continue
      remote.set(session.entry.roomId, [...(remote.get(session.entry.roomId) ?? []), session])
    }
    for (const [roomId, sessions] of remote) {
      const host = await this.directory.claim(roomId)
      if (sessions.some((s) => s.hostId !== host)) {
        await this.follow(roomId)
      } else {
        const wire: Wire = { kind: 'alive', from: sessions.map((s) => this.addressOf(s)) }
        await this.directory.publish(host, wire)
      }
    }
  }

  private async onWire(wire: Wire): Promise<void> {
    switch (wire.kind) {
      case 'client':
        return this.onClientMessage(wire.roomId, wire.from, wire.message)
      case 'gone':
        return this.onGone(wire.roomId, wire.from)
      case 'alive': {
        const alive = new Set(wire.from.map(keyOf))
        for (const hosted of this.hosted.values()) {
          for (const [memberId, address] of hosted.addresses) {
            if (alive.has(keyOf(address))) hosted.heardFrom.set(memberId, Date.now())
          }
        }
        return
      }
      case 'server':
        this.sessions.get(wire.sessionId)?.send(wire.message)
        return
      case 'moved':
        return this.follow(wire.roomId)
    }
  }

  // ── Status ──────────────────────────────────────────────────────────────────

  get roomCount(): number {
    return this.hosted.size
  }

  openRooms() {
    return this.directory.openRooms()
  }

  /** Hands every room to another instance, or at least to the next process. */
  async shutdown(): Promise<void> {
    clearInterval(this.heartbeat)
    for (const session of this.sessions.values()) session.send({ type: 'restarting' })
    await Promise.all([...this.hosted.keys()].map((roomId) => this.handOver(roomId)))
    await this.directory.close()
  }
}

function logError(error: unknown): void {
  console.error('[hub]', error)
}
