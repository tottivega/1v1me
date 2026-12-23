import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { COLUMNS, ROWS, landingCell, type DropFourView } from '@shared/games/dropfour'
import { Fighter, type Mood, type Side } from '../../art/Fighter'
import { noise, notes } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import { useSeconds } from '../../lib/useCountdown'
import { moodAfter } from '../../match/sides'
import { useStore } from '../../store'
import type { Contender, StageProps } from '../types'
import { Picnic } from './Picnic'
import styles from './DropFour.module.css'

const COLUMN_LIST = Array.from({ length: COLUMNS }, (_, i) => i)
/** Few enough spaces left that a full board becomes likely. */
const NEARLY_FULL = 14

/** The rules ignore input while the match waits for someone, so the stage must too. */
const isPaused = () => {
  const { frozenAt, status } = useStore.getState()
  return frozenAt !== null || status === 'offline'
}

/** Milliseconds a disc takes to fall to a row. Falling further takes longer. */
const fallMs = (row: number) => Math.round(190 * Math.sqrt(ROWS - row + 0.6))

const place = (cell: number) =>
  ({
    '--c': cell % COLUMNS,
    '--r': Math.floor(cell / COLUMNS),
    '--ms': `${fallMs(Math.floor(cell / COLUMNS)) / 0.62}ms`,
  }) as CSSProperties

/** The classic, as a big plastic toy on a picnic table. */
export default function DropFour({
  view,
  me,
  rival,
  watching,
  send,
  countdown,
  result,
}: StageProps<DropFourView>) {
  const turn = view.turnId === me.id ? me : rival
  const over = !!result || !!view.line || !!view.filledBy

  // My disc falls at once. The rules put it in the same place a moment later.
  const [tapped, setTapped] = useState<{ move: number; cell: number } | null>(null)
  const pending = tapped?.move === view.move && turn === me && !over ? tapped.cell : null
  const myTurn = !watching && !over && turn === me && pending === null

  const [cursor, setCursor] = useState(3)
  const root = useRef<HTMLDivElement>(null)

  const drop = (column: number) => {
    setCursor(column)
    if (!myTurn || isPaused()) return
    const cell = landingCell(view.board, column)
    if (cell === null) {
      notes({ f: [180, 120], t: 0.12, type: 'square', gain: 0.12 })
      return
    }
    setTapped({ move: view.move, cell })
    send('drop', { column })
  }

  useStageKeys((event) => {
    if (watching) return false
    const number = Number(event.key)
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const next = Math.min(COLUMNS - 1, Math.max(0, cursor + (event.key === 'ArrowLeft' ? -1 : 1)))
      setCursor(next)
      root.current?.querySelectorAll('button')[next]?.focus()
    } else if (number >= 1 && number <= COLUMNS) {
      drop(number - 1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      // A focused column handles these itself.
      if ((event.target as HTMLElement).closest?.('button')) return false
      drop(cursor)
    } else return false
    return true
  })

  // A disc I dropped has already been heard by the time the rules confirm it.
  const newest = pending ?? view.last
  const heard = useRef(newest)
  useEffect(() => {
    if (newest === null || heard.current === newest) return
    heard.current = newest
    const land = fallMs(Math.floor(newest / COLUMNS)) / 1000
    noise({ f: [1500, 600], t: 0.05, gain: 0.2 })
    noise({ f: 1900, t: 0.05, at: land, gain: 0.5, q: 2 })
    noise({ f: 2300, t: 0.04, at: land + 0.17, gain: 0.2, q: 2 })
    notes({ f: [230, 120], t: 0.1, at: land, type: 'sine', gain: 0.5 })
  }, [newest])
  const won = !!view.line
  useEffect(() => {
    if (!won) return
    notes(...[523, 659, 784, 1046].map((f, i) => ({ f, t: 0.16, at: 0.55 + i * 0.12, gain: 0.25 })))
  }, [won])

  const discs = view.board.flatMap((owner, cell) => (owner ? [{ cell, owner }] : []))
  if (pending !== null) discs.push({ cell: pending, owner: me.id })
  const sideOf = (id: string): Side => (id === me.id ? me.side : rival.side)
  const landing = myTurn ? landingCell(view.board, cursor) : null
  const spaces = view.board.filter((owner) => owner === null).length

  return (
    <div className={styles.table} ref={root}>
      <Picnic />
      <div className={styles.toy} data-over={over}>
        <div className={styles.lane}>
          {!over && pending === null && (
            <div
              key={view.turnId}
              className={styles.held}
              data-mine={myTurn}
              style={{ '--c': myTurn ? cursor : 3 } as CSSProperties}
            >
              <Disc side={turn.side} />
            </div>
          )}
        </div>
        <i className={styles.leg} />
        <i className={styles.leg} data-side="right" />
        <div className={styles.board}>
          <div className={styles.well}>
            {myTurn && <i className={styles.beam} style={{ '--c': cursor } as CSSProperties} />}
            {discs.map(({ cell, owner }) => (
              <div
                key={cell}
                className={styles.disc}
                data-new={cell === newest}
                data-win={view.line?.includes(cell) ?? false}
                data-dim={
                  view.line
                    ? !view.line.includes(cell)
                    : view.filledBy !== null && view.filledBy !== owner
                }
                style={place(cell)}
              >
                <Disc side={sideOf(owner)} />
              </div>
            ))}
          </div>
          <Front />
          <div className={styles.over}>
            {landing !== null && (
              <i
                key={landing}
                className={styles.ghost}
                data-side={me.side}
                style={place(landing)}
              />
            )}
            {view.line && <WinLine line={view.line} />}
          </div>
        </div>
        {!watching && (
          <div className={styles.columns} role="group" aria-label="Pick a column">
            {COLUMN_LIST.map((column) => {
              const full = landingCell(view.board, column) === null
              return (
                <button
                  key={column}
                  type="button"
                  aria-label={`Drop in column ${column + 1}${full ? ', full' : ''}`}
                  aria-disabled={!myTurn || full}
                  data-open={myTurn && !full}
                  tabIndex={column === cursor ? 0 : -1}
                  onClick={() => drop(column)}
                  onFocus={() => setCursor(column)}
                  onPointerDown={() => setCursor(column)}
                  onPointerMove={(event) => {
                    if (event.pointerType === 'mouse' && cursor !== column) setCursor(column)
                  }}
                />
              )
            })}
          </div>
        )}
      </div>

      <Seat player={me} {...{ view, watching, over, result }} active={turn === me} />
      <Seat player={rival} {...{ view, watching, over, result }} active={turn === rival} flip />
      <Sign
        {...{ view, me, rival, watching, countdown, spaces, turn }}
        waiting={pending !== null}
        winnerId={result ? result.winnerId : null}
        over={over}
      />
    </div>
  )
}

/** Stars for blue and suns for orange, so colour is never the only difference. */
function Disc({ side }: { side: Side }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill={`var(--${side})`} stroke="#1b1340" strokeWidth="7" />
      <circle cx="50" cy="50" r="32" fill={`var(--${side}-deep)`} />
      {side === 'blue' ? (
        <path
          d="m50 24 8 17 18 2-13 13 3 19-16-9-16 9 3-19-13-13 18-2Z"
          fill="#fff"
          strokeLinejoin="round"
        />
      ) : (
        <g stroke="#fff" strokeWidth="7" strokeLinecap="round">
          <circle cx="50" cy="50" r="10" fill="#fff" stroke="none" />
          <path d="M50 26v5M50 69v5M26 50h5M69 50h5M33 33l3 3M64 64l3 3M67 33l-3 3M36 64l-3 3" />
        </g>
      )}
      <path
        d="M16 40q6-16 20-23"
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        opacity=".55"
      />
    </svg>
  )
}

/** The plastic front, with real holes so the discs pass behind it. */
function Front() {
  const holes = Array.from({ length: COLUMNS * ROWS }, (_, i) => ({
    cx: `${(((i % COLUMNS) + 0.5) / COLUMNS) * 100}%`,
    cy: `${((Math.floor(i / COLUMNS) + 0.5) / ROWS) * 100}%`,
  }))
  return (
    <div className={styles.front}>
      <svg aria-hidden="true">
        <mask id="dropfour-holes">
          <rect className={styles.sheet} fill="#fff" />
          {holes.map((at, i) => (
            <circle key={i} {...at} className={styles.hole} fill="#000" />
          ))}
        </mask>
        <rect className={styles.plastic} mask="url(#dropfour-holes)" />
        {holes.map((at, i) => (
          <circle key={i} {...at} className={styles.lip} />
        ))}
        {holes.map((at, i) => (
          <circle key={i} {...at} className={styles.rim} />
        ))}
      </svg>
    </div>
  )
}

function WinLine({ line }: { line: number[] }) {
  const ends = [line[0]!, line.at(-1)!].map((cell) => [
    `${(((cell % COLUMNS) + 0.5) / COLUMNS) * 100}%`,
    `${(1 - (Math.floor(cell / COLUMNS) + 0.5) / ROWS) * 100}%`,
  ])
  const at = { x1: ends[0]![0], y1: ends[0]![1], x2: ends[1]![0], y2: ends[1]![1] }
  return (
    <svg className={styles.line} aria-hidden="true">
      <line {...at} pathLength="1" stroke="#1b1340" />
      <line {...at} pathLength="1" stroke="#fff" />
    </svg>
  )
}

function Seat({
  player,
  view,
  over,
  result,
  active,
  flip = false,
}: {
  player: Contender
  view: DropFourView
  over: boolean
  result: StageProps<DropFourView>['result']
  active: boolean
  flip?: boolean
}) {
  let mood: Mood = active ? 'focus' : 'idle'
  if (result) mood = moodAfter(result.winnerId, player.id)
  return (
    <div
      className={styles.seat}
      data-active={active && !over}
      data-flip={flip}
      data-won={result?.winnerId === player.id}
      key={over ? 'over' : view.turnId}
    >
      <Fighter
        id={player.fighter}
        side={player.side}
        mood={mood}
        flip={flip}
        look={{ x: 0.5, y: -0.5 }}
      />
    </div>
  )
}

/** Whose turn it is, how long they have, and what a full board means. */
function Sign({
  view,
  me,
  rival,
  watching,
  countdown,
  spaces,
  turn,
  waiting,
  over,
  winnerId,
}: {
  view: DropFourView
  me: Contender
  rival: Contender
  watching: boolean
  countdown: StageProps<DropFourView>['countdown']
  spaces: number
  turn: Contender
  waiting: boolean
  over: boolean
  winnerId: string | null
}) {
  const mine = turn === me && !watching
  const second = view.secondId === me.id ? me : rival
  const secondIsMe = second === me && !watching
  let big = mine ? 'Your turn' : `${turn.nickname}'s turn`
  let small: string | null = null
  if (!over && spaces <= NEARLY_FULL) {
    small = `Full board: ${secondIsMe ? 'you win' : `${second.nickname} wins`}`
  }
  if (view.filledBy) {
    big = 'Board full'
    small = `${secondIsMe ? 'You' : second.nickname} went second, so ${secondIsMe ? 'you win' : `${second.nickname} wins`}`
  } else if (view.line) {
    const winner = (winnerId ?? view.board[view.line[0]!]) === me.id ? me : rival
    big = 'Four in a row!'
    small = winner === me && !watching ? 'You did it' : `${winner.nickname} did it`
  }
  return (
    <div
      className={styles.sign}
      data-side={over ? 'none' : turn.side}
      data-toward={turn === me ? 'left' : 'right'}
      data-over={over}
    >
      <strong key={big} role="status">
        {big}
      </strong>
      {!over && <Fuse key={view.move} countdown={waiting ? null : countdown} tense={mine} />}
      {small && <span className={styles.note}>{small}</span>}
    </div>
  )
}

/** Drains with the turn. Red and restless for the last three seconds. */
function Fuse({
  countdown,
  tense,
}: {
  countdown: StageProps<DropFourView>['countdown']
  tense: boolean
}) {
  const seconds = useSeconds(countdown)
  const frozen = useStore((s) => s.frozenAt !== null)
  const urgent = seconds !== null && seconds <= 3
  const total = countdown?.totalMs ?? 0
  const spent = countdown ? total - (countdown.endsAt - performance.now()) : 0
  // Fixed when the turn starts, or every render would restart the animation.
  const start = useRef<{ endsAt: number; spent: number } | null>(null)
  if (countdown && start.current?.endsAt !== countdown.endsAt) {
    start.current = { endsAt: countdown.endsAt, spent }
  }
  return (
    <span className={styles.fuse} data-urgent={urgent} data-tense={tense} aria-hidden="true">
      {countdown && (
        <i
          key={countdown.endsAt}
          style={{
            animationDuration: `${total}ms`,
            animationDelay: `${-(start.current?.spent ?? 0)}ms`,
            animationPlayState: frozen ? 'paused' : 'running',
          }}
        />
      )}
    </span>
  )
}
