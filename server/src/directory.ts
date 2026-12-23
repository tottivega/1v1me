import type { OpenRoom } from '@shared/protocol'
import type { RoomSnapshot } from '@shared/engine/room'

/**
 * Where rooms are findable from.
 *
 * On one process a room is simply in memory. On Vercel, two players can land on
 * different instances, so instances need to agree on who hosts a room and pass
 * messages to each other. This is the whole of what they have to agree on.
 */
export interface Directory {
  readonly instanceId: string
  /** Whether other instances could take a room over. */
  readonly shared: boolean
  /** Becomes the room's host if nobody is, and says who the host is. */
  claim(roomId: string): Promise<string>
  /** Extends the claim, and keeps the snapshot alive with it. False means another instance has taken over. */
  renew(roomId: string): Promise<boolean>
  release(roomId: string): Promise<void>

  /** Saving and forgetting do nothing unless this instance holds the claim. */
  save(snapshot: RoomSnapshot): Promise<void>
  load(roomId: string): Promise<RoomSnapshot | null>
  /** Removes every trace, the claim included. */
  forget(roomId: string): Promise<void>

  list(room: OpenRoom): Promise<void>
  unlist(roomId: string): Promise<void>
  openRooms(): Promise<OpenRoom[]>

  /** Delivers to one instance. */
  publish(instanceId: string, message: unknown): Promise<void>
  onMessage(handler: (message: unknown) => void): Promise<void>
  close(): Promise<void>
}

/** For a single process, which hosts every room itself. */
export class MemoryDirectory implements Directory {
  readonly instanceId = 'local'
  readonly shared = false
  private open = new Map<string, OpenRoom>()

  async claim(): Promise<string> {
    return this.instanceId
  }
  async renew(): Promise<boolean> {
    return true
  }
  async release(): Promise<void> {}
  async save(): Promise<void> {}
  async load(): Promise<null> {
    return null
  }
  async forget(roomId: string): Promise<void> {
    this.open.delete(roomId)
  }

  async list(room: OpenRoom): Promise<void> {
    this.open.set(room.roomId, room)
  }
  async unlist(roomId: string): Promise<void> {
    this.open.delete(roomId)
  }
  async openRooms(): Promise<OpenRoom[]> {
    return [...this.open.values()].sort((a, b) => b.since - a.since)
  }

  async publish(): Promise<void> {}
  async onMessage(): Promise<void> {}
  async close(): Promise<void> {}
}
