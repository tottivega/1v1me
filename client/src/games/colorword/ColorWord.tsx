import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  COLOR_PENALTY_MS,
  COLORS,
  type ColorBoard,
  type ColorCard,
  type ColorName,
  type ColorWordView,
} from '@shared/games/colorword'
import { noise, notes } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import type { StageProps } from '../types'
import { Buckets } from './Buckets'
import { Painter } from './Painter'
import { PAINT } from './paint'
import { Portrait } from './Portrait'
import { Splats, type Origin } from './Splats'
import styles from './ColorWord.module.css'

/** No verdict after this long means the pick got lost with the connection. */
const LOST_MS = 1000
/** Nobody reads a word this fast: such a tap was meant for the card before. */
const TOO_SOON_MS = 140

/** A paint studio that gets messier with every card. */
export default function ColorWord({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<ColorWordView>) {
  const board = view.boards[me.id]!
  const theirs = view.boards[rival.id]!
  const mine = useVerdicts(board.solved, board.misses)
  const other = useVerdicts(theirs.solved, theirs.misses)
  const [pending, setPending] = useState(false)
  /** The last bucket used, and how often, so each use restarts its animation. */
  const [used, setUsed] = useState<{ color: ColorName | null; count: number }>({
    color: null,
    count: 0,
  })
  const [origin, setOrigin] = useState<Origin | null>(null)

  const [seen, setSeen] = useState(board)
  if (seen.solved !== board.solved || seen.misses !== board.misses) {
    setSeen(board)
    setPending(false)
  }
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setPending(false), LOST_MS)
    return () => clearTimeout(timer)
  }, [pending])

  const shownAt = useRef(0)
  useLayoutEffect(() => {
    shownAt.current = performance.now()
  }, [board.solved])

  const room = useRef<HTMLDivElement>(null)
  const pick = (color: ColorName) => {
    if (watching || result || pending || !board.card) return
    if (mine.frozen) {
      notes({ f: 140, t: 0.05, type: 'square', gain: 0.07 })
      return
    }
    if (performance.now() - shownAt.current < TOO_SOON_MS) return
    setPending(true)
    setUsed(({ count }) => ({ color, count: count + 1 }))
    // Where the paint takes off, as a share of the room.
    const bucket = room.current?.querySelector(`[data-color=${color}]`)?.getBoundingClientRect()
    const box = room.current?.getBoundingClientRect()
    if (bucket && box) {
      setOrigin({
        x: ((bucket.left + bucket.width / 2 - box.left) / box.width) * 100,
        y: ((bucket.top + bucket.height * 0.3 - box.top) / box.height) * 100,
      })
    }
    // The card number travels along, so a late tap can never hit the next card.
    send('pick', { card: board.solved, color })
    noise({ f: [700, 1900], t: 0.09, gain: 0.3, q: 1.5 })
    notes({ f: [260, 420], t: 0.07, type: 'sine', gain: 0.3 })
  }

  useStageKeys((event) => {
    const color = /^[1-6]$/.test(event.key) && COLORS[Number(event.key) - 1]
    if (watching || !color) return false
    pick(color)
    return true
  })

  useEffect(() => {
    if (mine.last === 'right') splash(1)
    if (mine.last === 'wrong') splat(1)
  }, [mine.last, mine.count])
  useEffect(() => {
    if (other.last === 'right') splash(0.22)
    if (other.last === 'wrong') splat(0.4)
  }, [other.last, other.count])
  useEffect(() => {
    if (!result) return
    for (const at of [0.05, 0.17, 0.27, 0.36]) {
      noise({ f: [1500, 260], t: 0.2, at, gain: 0.34, q: 1.2 })
      notes({ f: [230, 70], t: 0.14, at, type: 'sine', gain: 0.3 })
    }
  }, [result])

  const winner = result && [me, rival].find((p) => p.id === result.winnerId)
  const lead = board.solved - theirs.solved
  const share = 50 + Math.max(-40, Math.min(40, lead * 7))
  return (
    <div className={styles.room} ref={room}>
      <PaintFilter />
      <Studio />
      <Splats
        mine={board.solved}
        theirs={theirs.solved}
        word={board.card?.word ?? null}
        origin={origin}
        flood={winner ? `var(--${winner.side})` : null}
      />
      <div className={styles.layout} data-watching={watching}>
        <div className={styles.easel}>
          <i className={styles.leg} />
          <i className={styles.leg} />
          <i className={styles.leg} />
          {result ? (
            <Portrait
              winner={winner ?? null}
              mine={!watching && winner?.id === me.id}
              pair={[me, rival]}
            />
          ) : (
            <div
              className={styles.canvas}
              data-wrong={mine.frozen && !watching}
              key={mine.frozen ? `miss${mine.count}` : 'canvas'}
            >
              {watching ? (
                <div className={styles.pair}>
                  <div>
                    <b>{me.nickname}</b>
                    <WatchedWord board={board} />
                  </div>
                  <div>
                    <b>{rival.nickname}</b>
                    <WatchedWord board={theirs} />
                  </div>
                </div>
              ) : (
                <Word card={board.card} key={board.solved} />
              )}
              {!watching && (
                <p className={styles.hint} data-on={mine.frozen}>
                  Read the word
                </p>
              )}
            </div>
          )}
        </div>
        <Painter
          player={me}
          place="left"
          solved={board.solved}
          behindBy={-lead}
          splat={mine.frozen && !result ? PAINT[used.color ?? 'pink'].fill : null}
          result={result}
          drenchedIn={winner && winner.id !== me.id ? winner.side : null}
        />
        <Painter
          player={rival}
          place="right"
          solved={theirs.solved}
          behindBy={lead}
          splat={
            other.frozen && !result
              ? PAINT[COLORS[(theirs.misses * 5) % COLORS.length]!].fill
              : null
          }
          result={result}
          drenchedIn={winner && winner.id !== rival.id ? winner.side : null}
        />
        <div className={styles.race}>
          <span key={`a${board.solved}`}>{board.solved}</span>
          <div className={styles.tube} aria-hidden="true">
            <i style={{ background: `var(--${rival.side})` }} />
            <i
              className={styles.push}
              style={{
                background: `var(--${me.side})`,
                transform: `translateX(${share - 100}%)`,
              }}
            />
          </div>
          <span key={`b${theirs.solved}`}>{theirs.solved}</span>
        </div>
        {!watching && (
          <Buckets used={used} onPick={pick} closed={mine.frozen && !result} done={!!result} />
        )}
      </div>
    </div>
  )
}

/** Turns the counters into "that was right" and "that was wrong, sit out". */
function useVerdicts(solved: number, misses: number) {
  const [state, setState] = useState({
    solved,
    misses,
    last: null as 'right' | 'wrong' | null,
    count: 0,
    frozen: false,
  })
  if (state.solved !== solved || state.misses !== misses) {
    const wrong = misses > state.misses
    setState({
      solved,
      misses,
      last: wrong ? 'wrong' : 'right',
      count: state.count + 1,
      frozen: wrong,
    })
  }
  useEffect(() => {
    if (!state.frozen) return
    const thaw = setTimeout(() => setState((now) => ({ ...now, frozen: false })), COLOR_PENALTY_MS)
    return () => clearTimeout(thaw)
  }, [state.frozen, state.misses])
  return state
}

function splash(gain: number) {
  noise({ f: [1700, 380], t: 0.16, at: 0.1, gain: 0.42 * gain, q: 1.2 })
  notes(
    { f: [300, 90], t: 0.1, at: 0.1, type: 'sine', gain: 0.4 * gain },
    { f: 784, t: 0.07, gain: 0.2 * gain },
    { f: 1175, t: 0.11, at: 0.06, gain: 0.2 * gain },
  )
}
function splat(gain: number) {
  noise({ f: [900, 200], t: 0.22, gain: 0.5 * gain })
  notes({ f: [240, 80], t: 0.26, type: 'sawtooth', gain: 0.17 * gain })
}

/** Where paint runs down from each word, in em from its left edge. */
const DRIPS: Record<ColorName, readonly (readonly [x: number, length: number])[]> = {
  red: [
    [0.12, 0.34],
    [1.34, 0.22],
  ],
  yellow: [
    [0.26, 0.26],
    [1.12, 0.36],
    [2.1, 0.2],
  ],
  green: [
    [0.3, 0.2],
    [1.36, 0.32],
    [2.32, 0.24],
  ],
  blue: [
    [0.14, 0.24],
    [0.66, 0.36],
    [1.68, 0.2],
  ],
  purple: [
    [0.13, 0.36],
    [1.16, 0.2],
    [2.12, 0.3],
  ],
  pink: [
    [0.13, 0.3],
    [0.66, 0.2],
    [1.62, 0.34],
  ],
}

function Word({ card }: { card: ColorCard | null }) {
  if (!card) return <p className={styles.word}>Done</p>
  return (
    <p className={styles.word} role="status" style={{ color: PAINT[card.ink].fill }}>
      {DRIPS[card.word].map(([x, length]) => (
        <i key={x} style={{ left: `${x}em`, height: `${length + 0.3}em` }} />
      ))}
      <span>{PAINT[card.word].name}</span>
    </p>
  )
}

/** What a spectator sees. The leader's card stays secret: the other player gets it next. */
function WatchedWord({ board }: { board: ColorBoard }) {
  if (!board.card) return <p className={styles.ahead}>Ahead</p>
  return <Word card={board.card} key={board.solved} />
}

/** Everything that never moves. */
function Studio() {
  return (
    <div className={styles.studio} aria-hidden="true">
      <div className={styles.floor} />
      <svg viewBox="0 0 1000 200" preserveAspectRatio="none" className={styles.sheet}>
        <path
          d="M40 46c90-26 170 8 270-8s180-22 290-4 230-14 360 12l36 154H4Z"
          fill="#fbf8ff"
          stroke="#1b1340"
          strokeWidth="4"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M180 60 130 200h70l34-142ZM700 50l40 150h60L760 48Z" fill="#dcd5f3" />
      </svg>
    </div>
  )
}

/** Gives letters the uneven edge of a loaded brush. */
function PaintFilter() {
  return (
    <svg width="0" height="0" className={styles.defs} aria-hidden="true">
      <filter id="colorword-brush" x="-5%" y="-10%" width="110%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="1" seed="8" />
        <feDisplacementMap
          in="SourceGraphic"
          scale="12"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  )
}
