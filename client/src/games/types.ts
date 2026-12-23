import type { PlayerView } from '@shared/protocol'
import type { Side } from '../art/Fighter'
import type { Countdown } from '../store'

/** A player plus the color they fight in. */
export type Contender = PlayerView & { side: Side }

/**
 * What every game's stage receives. A stage draws the view it is given and
 * reports input. It never decides anything.
 */
export interface StageProps<View> {
  view: View
  /** Stands on the left. For spectators, simply the first player. */
  me: Contender
  rival: Contender
  /** True for spectators, who see the stage but cannot act. */
  watching: boolean
  /**
   * Reports input to the rules. Returns false if it went nowhere, because the
   * match is paused, decided or offline. Show input as done only after a true.
   */
  send: (type: string, fields?: Record<string, unknown>) => boolean
  countdown: Countdown | null
  /** The game is decided and its ending is playing. A null winner is a draw. */
  result: { winnerId: string | null } | null
}
