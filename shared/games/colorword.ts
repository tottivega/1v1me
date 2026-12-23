import { byScore, perPlayer, type GameRules } from '../engine/game'
import { pick, type Random } from '../engine/random'

export const COLOR_ROUND_MS = 20_000
export const COLOR_PENALTY_MS = 800
const CARD_COUNT = 120

/** Six hues that stay apart on a bad screen. */
export const COLORS = ['red', 'yellow', 'green', 'blue', 'purple', 'pink'] as const
export type ColorName = (typeof COLORS)[number]

export interface ColorCard {
  word: ColorName
  ink: ColorName
}

interface State {
  /** Shared, so both players face the same cards in the same order. */
  cards: ColorCard[]
  solved: Record<string, number>
  misses: Record<string, number>
  frozenUntil: Record<string, number>
  lastSolvedAt: Record<string, number>
}

export interface ColorBoard {
  /** null for a rival's card, which could be your next one. */
  card: ColorCard | null
  solved: number
  misses: number
}
export interface ColorWordView {
  boards: Record<string, ColorBoard>
}

export function makeCards(random: Random, count: number): ColorCard[] {
  const cards: ColorCard[] = []
  let previous: ColorName | null = null
  for (let i = 0; i < count; i++) {
    const word: ColorName = pick(
      random,
      COLORS.filter((c) => c !== previous),
    )
    const ink = pick(
      random,
      COLORS.filter((c) => c !== word),
    )
    cards.push({ word, ink })
    previous = word
  }
  return cards
}

export const colorword: GameRules<State, ColorWordView> = {
  id: 'colorword',

  start(ctx) {
    const state: State = {
      cards: makeCards(ctx.random, CARD_COUNT),
      solved: perPlayer(ctx.players, () => 0),
      misses: perPlayer(ctx.players, () => 0),
      frozenUntil: perPlayer(ctx.players, () => 0),
      lastSolvedAt: {},
    }
    ctx.deadline(COLOR_ROUND_MS, () =>
      ctx.finish(byScore(ctx.players, state.solved, state.lastSolvedAt)),
    )
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'pick') return
    const now = ctx.now()
    if (now < state.frozenUntil[playerId]!) return
    // Two quick taps must not answer a card the player has not seen.
    if (input.card !== state.solved[playerId]) return
    const card = state.cards[state.solved[playerId]!]
    if (!card) return
    if (input.color === card.word) {
      state.solved[playerId]!++
      state.lastSolvedAt[playerId] = now
    } else {
      state.misses[playerId]!++
      state.frozenUntil[playerId] = now + COLOR_PENALTY_MS
    }
    ctx.sync()
  },

  view(state, viewer) {
    // Whoever is ahead sees what the other will get next, so only the player still
    // has it on screen. A spectator could be the rival in a second tab.
    const behind = Math.min(...Object.values(state.solved))
    const boards: Record<string, ColorBoard> = {}
    for (const id of Object.keys(state.solved)) {
      const solved = state.solved[id]!
      const visible = viewer === null ? solved === behind : viewer === id
      boards[id] = {
        card: visible ? (state.cards[solved] ?? null) : null,
        solved,
        misses: state.misses[id]!,
      }
    }
    return { boards }
  },

  bot(ctx) {
    let working = ''
    return (view) => {
      const board = view.boards[ctx.me]!
      const key = `${board.solved}/${board.misses}`
      if (key === working || !board.card) return
      working = key
      const { word, ink } = board.card
      const wait = (board.misses > 0 ? COLOR_PENALTY_MS : 0) + 750 + ctx.random() * 650
      ctx.after(wait, () =>
        ctx.send({ type: 'pick', card: board.solved, color: ctx.random() < 0.09 ? ink : word }),
      )
    }
  },
}
