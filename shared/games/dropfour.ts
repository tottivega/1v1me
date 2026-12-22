import type { GameContext, GameRules } from '../engine/game'
import { pick } from '../engine/random'

/** The classic size. A smaller board is quicker, but good players mostly draw on it. */
export const COLUMNS = 7
export const ROWS = 6
const TURN_MS = 8000

/** Indexed as row * COLUMNS + column, with row 0 at the bottom. */
export type Board = Array<string | null>

interface State {
  board: Board
  secondId: string
  turnId: string
  move: number
  last: number | null
  line: number[] | null
  filledBy: string | null
}

export interface DropFourView {
  board: Board
  turnId: string
  /** Counts up with every disc. */
  move: number
  /** Cell of the newest disc. */
  last: number | null
  /** The four winning cells. */
  line: number[] | null
  /** Went second, so wins if the board fills up. */
  secondId: string
  /** Set to that player once it has. */
  filledBy: string | null
}

export function landingCell(board: Board, column: number): number | null {
  for (let row = 0; row < ROWS; row++) {
    const cell = row * COLUMNS + column
    if (board[cell] === null) return cell
  }
  return null
}

export function lineThrough(board: Board, cell: number): number[] | null {
  const owner = board[cell]
  if (!owner) return null
  const row = Math.floor(cell / COLUMNS)
  const column = cell % COLUMNS
  const directions: Array<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ]
  for (const [dr, dc] of directions) {
    const walk = (sign: 1 | -1): number[] => {
      const cells: number[] = []
      for (let i = 1; i < 4; i++) {
        const r = row + dr * i * sign
        const c = column + dc * i * sign
        if (r < 0 || r >= ROWS || c < 0 || c >= COLUMNS) break
        if (board[r * COLUMNS + c] !== owner) break
        cells.push(r * COLUMNS + c)
      }
      return cells
    }
    const line = [...walk(-1).reverse(), cell, ...walk(1)]
    if (line.length >= 4) return line
  }
  return null
}

const openColumns = (board: Board) =>
  Array.from({ length: COLUMNS }, (_, c) => c).filter((c) => landingCell(board, c) !== null)

function drop(ctx: GameContext, state: State, playerId: string, column: number): void {
  const cell = landingCell(state.board, column)
  if (cell === null) return
  state.board[cell] = playerId
  state.last = cell
  state.move++
  state.line = lineThrough(state.board, cell)
  if (state.line) return ctx.finish(playerId, 2600)
  if (openColumns(state.board).length === 0) {
    // Moving first is an advantage, so the draw goes the other way.
    state.filledBy = state.secondId
    return ctx.finish(state.secondId, 2800)
  }
  state.turnId = ctx.opponentOf(playerId)
  startTurn(ctx, state)
}

function startTurn(ctx: GameContext, state: State): void {
  // Running out of time drops a disc at random. It hurts, but the game goes on.
  ctx.deadline(TURN_MS, () =>
    drop(ctx, state, state.turnId, pick(ctx.random, openColumns(state.board))),
  )
  ctx.sync()
}

export const dropfour: GameRules<State, DropFourView> = {
  id: 'dropfour',

  start(ctx) {
    const firstId = pick(ctx.random, ctx.players)
    const state: State = {
      board: Array<string | null>(COLUMNS * ROWS).fill(null),
      secondId: ctx.opponentOf(firstId),
      turnId: firstId,
      move: 0,
      last: null,
      line: null,
      filledBy: null,
    }
    startTurn(ctx, state)
    return state
  },

  input(ctx, state, playerId, input) {
    if (input.type !== 'drop' || playerId !== state.turnId) return
    const column = input.column
    if (typeof column !== 'number' || !Number.isInteger(column)) return
    if (column < 0 || column >= COLUMNS) return
    drop(ctx, state, playerId, column)
  },

  view: (state) => ({ ...state }),

  bot(ctx) {
    let answered = -1
    return (view) => {
      if (view.turnId !== ctx.me || view.line || view.move === answered) return
      if (openColumns(view.board).length === 0) return
      answered = view.move
      const column = chooseColumn(view.board, ctx.me, ctx.rival, ctx.random)
      ctx.after(800 + ctx.random() * 1300, () => ctx.send({ type: 'drop', column }))
    }
  },
}

/** Takes a win, blocks a loss, avoids handing one over, and otherwise likes the middle. */
export function chooseColumn(
  board: Board,
  me: string,
  rival: string,
  random: () => number,
): number {
  const open = openColumns(board)
  const winsAt = (b: Board, column: number, who: string) => {
    const cell = landingCell(b, column)
    if (cell === null) return false
    const next = [...b]
    next[cell] = who
    return lineThrough(next, cell) !== null
  }
  const winning = open.find((c) => winsAt(board, c, me))
  if (winning !== undefined) return winning
  const blocking = open.find((c) => winsAt(board, c, rival))
  if (blocking !== undefined) return blocking

  const safe = open.filter((c) => {
    const next = [...board]
    next[landingCell(board, c)!] = me
    return !winsAt(next, c, rival)
  })
  const options = safe.length > 0 ? safe : open
  const middle = (COLUMNS - 1) / 2
  return options
    .map((c) => ({ c, score: random() * 2.5 - Math.abs(c - middle) }))
    .sort((x, y) => y.score - x.score)[0]!.c
}
