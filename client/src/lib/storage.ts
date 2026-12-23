import { isFighterId, type FighterId, type GameId } from '@shared/catalog'

/** Reads and writes that shrug when storage is blocked, as in some private windows. */
function read(area: () => Storage, key: string): string | null {
  try {
    return area().getItem(key)
  } catch {
    return null
  }
}
function write(area: () => Storage, key: string, value: string | null): void {
  try {
    if (value === null) area().removeItem(key)
    else area().setItem(key, value)
  } catch {
    // Nothing worth telling the player: the game works without it.
  }
}
const local = () => window.localStorage
const session = () => window.sessionStorage

export const getNickname = () => read(local, 'nickname') ?? ''
export const setNickname = (name: string) => write(local, 'nickname', name)

export function getFighter(): FighterId | null {
  const id = read(local, '1v1me_fighter')
  return isFighterId(id) ? id : null
}
export const setFighter = (id: FighterId) => write(local, '1v1me_fighter', id)

export function getVolume(): number {
  const raw = read(local, 'soundVolume')
  const value = raw === null ? NaN : Number(raw)
  return value >= 0 && value <= 1 ? value : 0.7
}
export const setVolume = (value: number) => write(local, 'soundVolume', String(value))

/**
 * The secret that reclaims a seat. Kept per tab: reloading returns to the same
 * seat, while a second tab is a second player.
 */
export const getSeat = (roomId: string) => read(session, `1v1me_seat_${roomId}`)
export const setSeat = (roomId: string, token: string | null) =>
  write(session, `1v1me_seat_${roomId}`, token)

export interface PastMatch {
  rival: string
  fighter: FighterId
  myScore: number
  rivalScore: number
  /** null for a match nobody won. */
  won: boolean | null
  date: string
  games: GameId[]
}
const HISTORY_LENGTH = 5

export function getHistory(): PastMatch[] {
  try {
    const list: unknown = JSON.parse(read(local, '1v1me_matches') ?? '[]')
    if (!Array.isArray(list)) return []
    return (list as PastMatch[]).filter(
      (m) => typeof m?.rival === 'string' && Array.isArray(m.games),
    )
  } catch {
    return []
  }
}

export const getStreak = () => Number(read(local, '1v1me_streak')) || 0

export function recordMatch(match: PastMatch): void {
  if (match.won !== null) write(local, '1v1me_streak', String(match.won ? getStreak() + 1 : 0))
  write(local, '1v1me_matches', JSON.stringify([match, ...getHistory()].slice(0, HISTORY_LENGTH)))
}
