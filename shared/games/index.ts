import type { GameId } from '../catalog'
import type { AnyGameRules } from '../engine/game'
import { clickspeed } from './clickspeed'
import { coinflip } from './coinflip'
import { colorword } from './colorword'
import { deadstop } from './deadstop'
import { dropfour } from './dropfour'
import { fastesttyper } from './fastesttyper'
import { kaboom } from './kaboom'
import { memorymatch } from './memorymatch'
import { penalty } from './penalty'
import { quickmaths } from './quickmaths'
import { reactiontest } from './reactiontest'
import { rockpaperscissors } from './rockpaperscissors'
import { tapsequence } from './tapsequence'

export const GAMES: Record<GameId, AnyGameRules> = {
  clickspeed,
  coinflip,
  colorword,
  deadstop,
  dropfour,
  fastesttyper,
  kaboom,
  memorymatch,
  penalty,
  quickmaths,
  reactiontest,
  rockpaperscissors,
  tapsequence,
}
