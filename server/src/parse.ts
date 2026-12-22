import type { ClientMessage } from '@shared/protocol'

const TYPES: ReadonlySet<string> = new Set<ClientMessage['type']>([
  'join',
  'watch',
  'ready',
  'fighter',
  'config',
  'draft',
  'input',
  'next',
  'rematch',
  'emote',
  'leave',
  'ping',
])

export const ROOM_ID = /^[A-Z0-9-]{3,16}$/

/**
 * Checks the envelope: valid JSON, a known type, a usable room id. The room and
 * the games check the fields inside, because only they know what is legal.
 */
export function parseMessage(raw: string): ClientMessage | null {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null) return null
  const { type, roomId } = value as Record<string, unknown>
  if (typeof type !== 'string' || !TYPES.has(type)) return null
  if (type === 'join' || type === 'watch') {
    if (typeof roomId !== 'string' || !ROOM_ID.test(roomId)) return null
  }
  return value as ClientMessage
}
