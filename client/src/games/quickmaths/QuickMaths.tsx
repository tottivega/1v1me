import { useEffect, useState } from 'react'
import { MATHS_PENALTY_MS, type QuickMathsView } from '@shared/games/quickmaths'
import { noise, notes, sfx } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import type { StageProps } from '../types'
import { ChalkFilter, Classroom } from './Classroom'
import { Desk } from './Desk'
import { Keypad } from './Keypad'
import styles from './QuickMaths.module.css'

/** No verdict after this long means the answer got lost with the connection. */
const LOST_MS = 1200
const MAX_DIGITS = 3

/**
 * A classroom. An answer goes in by itself once it is as long as the real one,
 * which saves a key press per sum and only ever sends a finished answer. The
 * rules punish a wrong guess either way, so nothing is given away for free.
 * Enter hands in a shorter answer.
 */
export default function QuickMaths({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<QuickMathsView>) {
  const board = view.boards[me.id]!
  const theirs = view.boards[rival.id]!
  const [entry, setEntry] = useState('')
  /** Handed in, verdict still on its way. */
  const [pending, setPending] = useState(false)
  const [last, setLast] = useState<string | null>(null)
  const [hit, setHit] = useState({ key: '', count: 0 })
  const mine = useVerdicts(board.solved, board.misses)
  const other = useVerdicts(theirs.solved, theirs.misses)

  // The board has moved on, so the entry belongs to a sum that is gone.
  const [seen, setSeen] = useState(board)
  if (seen.solved !== board.solved || seen.misses !== board.misses) {
    setSeen(board)
    setPending(false)
    if (seen.solved !== board.solved) {
      setLast(entry && `${seen.sum} = ${entry}`)
      setEntry('')
    }
  }
  // A wrong answer stays up, crossed out, until the freeze is over.
  const [wasFrozen, setWasFrozen] = useState(false)
  if (wasFrozen !== mine.frozen) {
    setWasFrozen(mine.frozen)
    if (!mine.frozen) setEntry('')
  }

  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => {
      setPending(false)
      setEntry('')
    }, LOST_MS)
    return () => clearTimeout(timer)
  }, [pending])

  const blocked = watching || !!result || pending || mine.frozen || board.sum === null
  const submit = (value: string) => {
    setPending(true)
    send('answer', { sum: board.solved, value: Number(value) })
  }
  const press = (key: string) => {
    setHit(({ count }) => ({ key, count: count + 1 }))
    if (blocked) {
      if (mine.frozen) noise({ f: 2600, t: 0.04, gain: 0.12, q: 4 })
      return
    }
    if (key === 'Enter') {
      if (entry) submit(entry)
      return
    }
    chalkTap(key)
    if (key === 'Backspace') return setEntry(entry.slice(0, -1))
    const next = (entry === '0' ? '' : entry) + key
    if (next.length > MAX_DIGITS) return
    setEntry(next)
    if (next.length >= answerLength(board.sum!)) submit(next)
  }

  useStageKeys(({ key }) => {
    if (watching || (!/^\d$/.test(key) && key !== 'Backspace' && key !== 'Enter')) return false
    press(key)
    return true
  })

  useEffect(() => {
    if (mine.last === 'right') sfx.good()
    if (mine.last === 'wrong') iceOver(1)
  }, [mine.last, mine.count])
  useEffect(() => {
    if (other.last === 'right') notes({ f: 1760, t: 0.05, gain: 0.05 })
    if (other.last === 'wrong') iceOver(0.35)
  }, [other.last, other.count])
  useEffect(() => {
    if (!result) return
    // Three strokes of chalk on the board, in time with the drawing.
    noise(
      { f: [2200, 3400], t: 0.16, at: 0.25, gain: 0.3, q: 3 },
      { f: [3200, 2300], t: 0.16, at: 0.45, gain: 0.3, q: 3 },
      { f: [2400, 3000], t: 0.12, at: 0.65, gain: 0.3, q: 3 },
    )
  }, [result])

  const desks = [
    { player: me, board, verdicts: mine, behindBy: theirs.solved - board.solved },
    { player: rival, board: theirs, verdicts: other, behindBy: board.solved - theirs.solved },
  ]
  const winner = result && [me, rival].find((p) => p.id === result.winnerId)
  return (
    <div className={styles.room}>
      <ChalkFilter />
      <Classroom />
      <div className={styles.layout} data-watching={watching}>
        <div className={styles.board}>
          <div className={styles.slate}>
            <Smears />
            {result ? (
              <Report
                name={winner?.nickname ?? null}
                mine={!watching && winner?.id === me.id}
                best={winner ? [me.id, rival.id].indexOf(winner.id) : -1}
                scores={[board.solved, theirs.solved]}
              />
            ) : watching ? (
              <div className={styles.sums}>
                {desks.map(({ player, board }) => (
                  <div key={player.id}>
                    <b>{player.nickname}</b>
                    {board.sum ? (
                      <Sum key={board.solved} text={board.sum} answer="?" />
                    ) : (
                      <p className={styles.ahead}>Ahead</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <>
                <p className={styles.last} key={`last${board.solved}`}>
                  {last && (
                    <>
                      {last}
                      <Tick />
                    </>
                  )}
                </p>
                <Sum
                  key={`sum${board.solved}`}
                  text={board.sum}
                  answer={entry}
                  wrong={mine.frozen}
                  caret={!pending}
                />
                <p className="visually-hidden" role="status">
                  {mine.frozen ? 'Wrong. Try again.' : board.sum}
                </p>
              </>
            )}
          </div>
          <Tray />
        </div>
        {desks.map(({ player, board, verdicts, behindBy }, i) => (
          <Desk
            key={player.id}
            player={player}
            place={i === 0 ? 'left' : 'right'}
            solved={board.solved}
            behindBy={behindBy}
            frozen={verdicts.frozen && !result}
            result={result}
          />
        ))}
        {!watching && (
          <Keypad
            hit={hit}
            onPress={press}
            frozen={mine.frozen && !result}
            canSubmit={entry !== '' && !blocked}
            done={!!result}
          />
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
    const thaw = setTimeout(() => setState((now) => ({ ...now, frozen: false })), MATHS_PENALTY_MS)
    return () => clearTimeout(thaw)
  }, [state.frozen, state.misses])
  return state
}

/** How many digits the sum on the board asks for. */
function answerLength(sum: string): number {
  const [a, op, b] = sum.split(' ')
  const x = Number(a)
  const y = Number(b)
  return String(op === '+' ? x + y : op === '×' ? x * y : x - y).length
}

function chalkTap(key: string) {
  const f = key === 'Backspace' ? 320 : 520 + Number(key) * 34
  notes({ f: [f, f * 0.8], t: 0.05, gain: 0.2 })
  noise({ f: 3200, t: 0.035, gain: 0.22, q: 2 })
}

function iceOver(gain: number) {
  noise({ f: [5200, 1800], t: 0.22, gain: 0.3 * gain, q: 5 })
  notes(
    { f: [220, 110], t: 0.24, type: 'sawtooth', gain: 0.16 * gain },
    { f: 2637, t: 0.12, at: 0.04, type: 'sine', gain: 0.12 * gain },
    { f: 3136, t: 0.16, at: 0.1, type: 'sine', gain: 0.1 * gain },
  )
}

function Sum({
  text,
  answer,
  wrong = false,
  caret = false,
}: {
  text: string | null
  answer: string
  wrong?: boolean
  caret?: boolean
}) {
  if (text === null) return <p className={styles.sum}>All done</p>
  return (
    <p className={styles.sum} data-wrong={wrong}>
      <span>{text}</span>
      <span>=</span>
      <span className={styles.answer} data-empty={answer === ''}>
        {answer}
        {caret && answer === '' && <i className={styles.caret} />}
        {wrong && (
          <svg viewBox="0 0 100 60" preserveAspectRatio="none" className={styles.cross}>
            <path d="M4 50 96 8M10 8l80 46" pathLength="1" />
          </svg>
        )}
      </span>
    </p>
  )
}

/** The ending: the winner's grade, chalked over the whole board. */
function Report({
  name,
  mine,
  best,
  scores,
}: {
  name: string | null
  mine: boolean
  /** Which of the two scores won. -1 for a draw. */
  best: number
  scores: [number, number]
}) {
  return (
    <div className={styles.report}>
      <span className={styles.final}>
        <b data-best={best === 0}>{scores[0]}</b>
        <i />
        <b data-best={best === 1}>{scores[1]}</b>
      </span>
      <svg viewBox="0 0 200 130" className={styles.grade} aria-hidden="true">
        {name ? (
          <>
            <path d="M34 104 70 22l34 82M48 76h44M122 62h44M144 40v44" pathLength="1" />
            <path
              className={styles.ring}
              d="M172 24C120-6 20 0 8 58c-10 48 60 68 110 62 52-6 84-42 70-76-6-14-22-22-40-26"
              pathLength="1"
            />
          </>
        ) : (
          <path d="M50 48h100M50 82h100" pathLength="1" />
        )}
      </svg>
      <p className={styles.verdict}>
        {name === null ? 'Dead even' : mine ? 'Top of the class' : `${name} is top of the class`}
      </p>
    </div>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 30 24" className={styles.tick} aria-hidden="true">
      <path d="m4 13 8 8L26 3" />
    </svg>
  )
}

function Smears() {
  return (
    <svg
      viewBox="0 0 400 200"
      preserveAspectRatio="none"
      className={styles.smears}
      aria-hidden="true"
    >
      <path d="M-10 60 150-10h70L-10 110ZM150 210 330 60l50 10-150 140ZM330-10h60L280 70Z" />
    </svg>
  )
}

function Tray() {
  return (
    <div className={styles.tray} aria-hidden="true">
      <i style={{ background: '#fff', left: '6%', width: 38 }} />
      <i style={{ background: '#ffd84d', left: '18%', width: 24 }} />
      <i style={{ background: '#ff8fa3', left: '27%', width: 30 }} />
      <b />
    </div>
  )
}
