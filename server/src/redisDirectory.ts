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

const RENEW_IF_MINE = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('pexpire', KEYS[1], ARGV[2])
end
return 0`
const DELETE_IF_MINE = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
end
return 0`

export class RedisDirectory implements Directory {
  readonly instanceId = randomUUID()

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
    const renewed = await this.client.eval(RENEW_IF_MINE, {
      keys: [hostKey(roomId)],
      arguments: [this.instanceId, String(CLAIM_MS)],
    })
    return renewed === 1
  }

  async release(roomId: string): Promise<void> {
    await this.client.eval(DELETE_IF_MINE, {
      keys: [hostKey(roomId)],
      arguments: [this.instanceId],
    })
  }

  async save(snapshot: RoomSnapshot): Promise<void> {
    await this.client.set(roomKey(snapshot.roomId), JSON.stringify(snapshot), {
      expiration: { type: 'EX', value: SNAPSHOT_SECONDS },
    })
  }

  async load(roomId: string): Promise<RoomSnapshot | null> {
    const raw = await this.client.get(roomKey(roomId))
    return raw ? (JSON.parse(raw) as RoomSnapshot) : null
  }

  async forget(roomId: string): Promise<void> {
    await this.client.del([roomKey(roomId), openKey(roomId)])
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
