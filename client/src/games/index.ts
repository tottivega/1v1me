import { useEffect, useState, type ComponentType } from 'react'
import type { GameId } from '@shared/catalog'
import type { StageProps } from './types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each stage narrows its own view
type AnyStage = ComponentType<StageProps<any>>

/** Each stage is its own download, fetched during the intro that precedes it. */
const LOADERS: Record<GameId, () => Promise<{ default: AnyStage }>> = {
  clickspeed: () => import('./clickspeed/ClickSpeed'),
  coinflip: () => import('./coinflip/CoinFlip'),
  colorword: () => import('./colorword/ColorWord'),
  deadstop: () => import('./deadstop/DeadStop'),
  dropfour: () => import('./dropfour/DropFour'),
  fastesttyper: () => import('./fastesttyper/FastestTyper'),
  kaboom: () => import('./kaboom/Kaboom'),
  memorymatch: () => import('./memorymatch/MemoryMatch'),
  penalty: () => import('./penalty/Penalty'),
  quickmaths: () => import('./quickmaths/QuickMaths'),
  reactiontest: () => import('./reactiontest/QuickDraw'),
  rockpaperscissors: () => import('./rockpaperscissors/RockPaperScissors'),
  tapsequence: () => import('./tapsequence/TapSequence'),
}

const loaded: Partial<Record<GameId, AnyStage>> = {}

async function load(id: GameId): Promise<AnyStage> {
  return (loaded[id] ??= (await LOADERS[id]()).default)
}

export function preloadStage(id: GameId): void {
  // A failure here is retried when the round needs the stage.
  load(id).catch(() => {})
}

/**
 * The stage for a game, or null while it downloads. Throws if it cannot be had.
 *
 * Not `React.lazy`: Suspense holds back a reveal for about 300 ms even when the
 * module is ready, and in these games that is time taken from the player.
 */
export function useStage(id: GameId): AnyStage | null {
  const [, setArrived] = useState<GameId>()
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    let gone = false
    load(id).then(
      () => !gone && setArrived(id),
      (reason: unknown) => !gone && setError(reason),
    )
    return () => {
      gone = true
    }
  }, [id])
  if (error) throw error
  return loaded[id] ?? null
}
