/**
 * The game catalog: the one place that says which minigames exist.
 *
 * Adding an id here makes TypeScript demand the rest: rules in `shared/games`
 * and a stage in `client/src/games`.
 */

export type GameKind = 'reflex' | 'skill' | 'brain' | 'luck' | 'mind'

export interface GameInfo {
  name: string
  /** One plain sentence. Shown on the round intro, so it has to teach the game. */
  howTo: string
  /** Used to vary consecutive rounds. */
  kind: GameKind
  /** Needs a physical keyboard, so it is left out when anyone is on a touch device. */
  needsKeyboard?: boolean
}

export const CATALOG = {
  clickspeed: {
    name: 'Click Speed',
    howTo: 'Mash the button. Most clicks in 10 seconds wins.',
    kind: 'skill',
  },
  reactiontest: {
    name: 'Quick Draw',
    howTo: 'Wait for the signal, then hit first. Jump early and you lose.',
    kind: 'reflex',
  },
  quickmaths: {
    name: 'Quick Maths',
    howTo: 'Solve more sums than your rival in 20 seconds.',
    kind: 'brain',
  },
  colorword: {
    name: 'Color Word',
    howTo: 'Tap the color the word says and ignore the ink.',
    kind: 'reflex',
  },
  memorymatch: {
    name: 'Memory Match',
    howTo: 'Memorize the row of gems, then rebuild it in order.',
    kind: 'brain',
  },
  tapsequence: {
    name: 'Tap Sequence',
    howTo: 'Watch the pads light up and repeat the pattern. One slip loses.',
    kind: 'brain',
  },
  fastesttyper: {
    name: 'Fastest Typer',
    howTo: 'Type all five lines before your rival does.',
    kind: 'skill',
    needsKeyboard: true,
  },
  deadstop: {
    name: 'Dead Stop',
    howTo: 'The clock goes dark. Stop it as close to the target as you can.',
    kind: 'skill',
  },
  rockpaperscissors: {
    name: 'Rock Paper Scissors',
    howTo: 'Pick in secret. First to win two throws.',
    kind: 'mind',
  },
  penalty: {
    name: 'Penalty Shootout',
    howTo: 'Take turns shooting and saving. Out-guess your rival.',
    kind: 'mind',
  },
  dropfour: {
    name: 'Drop Four',
    howTo: 'Line up four discs. If the board fills up, whoever went second wins.',
    kind: 'mind',
  },
  kaboom: {
    name: 'Kaboom',
    howTo: 'Take turns cutting wires. One of them is live.',
    kind: 'luck',
  },
  coinflip: {
    name: 'Coin Flip',
    howTo: 'Call it before your rival does. The coin does the rest.',
    kind: 'luck',
  },
} as const satisfies Record<string, GameInfo>

export type GameId = keyof typeof CATALOG

export const GAME_IDS = Object.keys(CATALOG) as GameId[]

export function gameInfo(id: GameId): GameInfo {
  return CATALOG[id]
}

export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CATALOG, value)
}

/** Fighters a player can choose. The client owns the drawings. */
export const FIGHTERS = [
  'wolf',
  'fox',
  'bear',
  'tiger',
  'frog',
  'koala',
  'unicorn',
  'octopus',
  'dino',
  'bee',
  'cat',
  'robot',
] as const
export type FighterId = (typeof FIGHTERS)[number]

export function isFighterId(value: unknown): value is FighterId {
  return (FIGHTERS as readonly unknown[]).includes(value)
}
