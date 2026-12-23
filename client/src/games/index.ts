import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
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

export const STAGES = Object.fromEntries(
  Object.entries(LOADERS).map(([id, load]) => [id, lazy(load)]),
) as Record<GameId, LazyExoticComponent<AnyStage>>

export function preloadStage(id: GameId): void {
  LOADERS[id]().catch(() => {
    // The real render will retry, and show the reload screen if that fails too.
  })
}
