import { randomUUID } from 'node:crypto'
import { createClient, type RedisClientType } from 'redis'
import type { RoomSnapshot } from '@shared/engine/room'
import type { OpenRoom } from '@shared/protocol'
import type { Directory } from './directory'

/** Every key and channel starts with this, so a shared database stays tidy. */
const PREFIX = '1v1me'
const CLAIM_MS = 12_000
const SNAPSHOT_SECONDS = 180
const LISTING_SECONDS = 45

const hostKey = (roomId: string) => `${PREFIX}:host:${roomId}`
const roomKey = (roomId: string) => `${PREFIX}:room:${roomId}`
const openKey = (roomId: string) => `${PREFIX}:open:${roomId}`
const channel = (instanceId: string) => `${PREFIX}:to:${instanceId}`

/** Runs `body` only while KEYS[1], the claim, belongs to ARGV[1]. */
const ifMine = (body: string) => `
if redis.call('get', KEYS[1]) ~= ARGV[1] then return 0 end
${body}
return 1`
const RENEW = ifMine(`
redis.call('pexpire', KEYS[1], ARGV[2])
redis.call('expire', KEYS[2], ARGV[3])`)
const SAVE = ifMine(`redis.call('set', KEYS[2], ARGV[2], 'EX', ARGV[3])`)
/** Every key given, the claim among them. */
const DELETE = ifMine(`redis.call('del', unpack(KEYS))`)

export class RedisDirectory implements Directory {
  readonly instanceId = randomUUID()
  readonly shared = true

  private constructor(
    private readonly client: RedisClientType,
    private readonly subscriber: RedisClientType,
  ) {}

  static async connect(url: string): Promise<RedisDirectory> {
    const client: RedisClientType = createClient({ url })
    const subscriber: RedisClientType = client.duplicate()
    for (const c of [client, subscriber]) {
      c.on('error', (error: Error) => console.error('[redis]', error.message))
    }
    await Promise.all([client.connect(), subscriber.connect()])
    return new RedisDirectory(client, subscriber)
  }

  async claim(roomId: string): Promise<string> {
    // The current claim can expire between the two calls, so ask again if it does.
    for (let attempt = 0; attempt < 3; attempt++) {
      const won = await this.client.set(hostKey(roomId), this.instanceId, {
        condition: 'NX',
        expiration: { type: 'PX', value: CLAIM_MS },
      })
      if (won) return this.instanceId
      const host = await this.client.get(hostKey(roomId))
      if (host) return host
    }
    throw new Error(`Could not settle who hosts ${roomId}`)
  }

  async renew(roomId: string): Promise<boolean> {
    const renewed = await this.client.eval(RENEW, {
      keys: [hostKey(roomId), roomKey(roomId)],
      arguments: [this.instanceId, String(CLAIM_MS), String(SNAPSHOT_SECONDS)],
    })
    return renewed === 1
  }

  async release(roomId: string): Promise<void> {
    await this.client.eval(DELETE, { keys: [hostKey(roomId)], arguments: [this.instanceId] })
  }

  async save(snapshot: RoomSnapshot): Promise<void> {
    await this.client.eval(SAVE, {
      keys: [hostKey(snapshot.roomId), roomKey(snapshot.roomId)],
      arguments: [this.instanceId, JSON.stringify(snapshot), String(SNAPSHOT_SECONDS)],
    })
  }

  async load(roomId: string): Promise<RoomSnapshot | null> {
    const raw = await this.client.get(roomKey(roomId))
    return raw ? (JSON.parse(raw) as RoomSnapshot) : null
  }

  async forget(roomId: string): Promise<void> {
    await this.client.eval(DELETE, {
      keys: [hostKey(roomId), roomKey(roomId), openKey(roomId)],
      arguments: [this.instanceId],
    })
  }

  async list(room: OpenRoom): Promise<void> {
    await this.client.set(openKey(room.roomId), JSON.stringify(room), {
      expiration: { type: 'EX', value: LISTING_SECONDS },
    })
  }

  async unlist(roomId: string): Promise<void> {
    await this.client.del(openKey(roomId))
  }

  async openRooms(): Promise<OpenRoom[]> {
    const keys: string[] = []
    for await (const batch of this.client.scanIterator({ MATCH: openKey('*'), COUNT: 200 })) {
      keys.push(...batch)
      if (keys.length >= 100) break
    }
    if (keys.length === 0) return []
    const rows = await this.client.mGet(keys)
    return rows
      .filter((row): row is string => row !== null)
      .map((row) => JSON.parse(row) as OpenRoom)
      .sort((a, b) => b.since - a.since)
  }

  async publish(instanceId: string, message: unknown): Promise<void> {
    await this.client.publish(channel(instanceId), JSON.stringify(message))
  }

  async onMessage(handler: (message: unknown) => void): Promise<void> {
    await this.subscriber.subscribe(channel(this.instanceId), (raw) => handler(JSON.parse(raw)))
  }

  async close(): Promise<void> {
    await Promise.all([this.client.close(), this.subscriber.close()])
  }
}
