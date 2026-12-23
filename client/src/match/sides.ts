import type { PlayerView, RoomView } from '@shared/protocol'
import type { Mood, Side } from '../art/Fighter'

/** Join order decides the colour, so both players agree on who is blue. */
export function sideOf(room: RoomView, playerId: string): Side {
  return room.players[0]?.id === playerId ? 'blue' : 'orange'
}

/** Whoever is looking stands on the left. Spectators see join order. */
export function corners(room: RoomView, me: string | null): [PlayerView, PlayerView | undefined] {
  const [first, second] = room.players as [PlayerView, PlayerView | undefined]
  return second && second.id === me ? [second, first] : [first, second]
}

/** How a fighter feels about a result. */
export function moodAfter(winnerId: string | null, playerId: string): Mood {
  if (winnerId === null) return 'worried'
  return winnerId === playerId ? 'happy' : 'hurt'
}
