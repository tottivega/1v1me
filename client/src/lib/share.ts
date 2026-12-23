import { gameInfo } from '@shared/catalog'
import type { PlayerView, RoomView } from '@shared/protocol'

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed'

/** Shares text through the device's own sheet, or copies it where there is none. */
export async function share(text: string, url: string): Promise<ShareOutcome> {
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text, url })
      return 'shared'
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'cancelled'
    }
  }
  return (await copy(`${text} ${url}`)) ? 'copied' : 'failed'
}

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function shareResult(
  room: RoomView,
  left: PlayerView,
  right: PlayerView,
): Promise<ShareOutcome> {
  const match = room.match!
  const winner = room.players.find((p) => p.id === match.winnerId)
  const score = `${left.nickname} ${match.scores[left.id]}, ${right.nickname} ${match.scores[right.id]}`
  const last = match.history.at(-1)
  const text = winner
    ? `${score}. ${winner.nickname} settled it${last ? ` with ${gameInfo(last.game).name}` : ''}. Think you can do better?`
    : `${score}. Nothing settled.`
  return share(text, window.location.origin)
}

export const inviteLink = (roomId: string) => `${window.location.origin}/room/${roomId}`
