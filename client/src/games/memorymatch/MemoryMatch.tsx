import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { GEM_COUNT, type MemoryView } from '@shared/games/memorymatch'
import { Fighter, type Mood } from '../../art/Fighter'
import { moodAfter } from '../../match/sides'
import { noise, notes, sfx } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import type { Contender, StageProps } from '../types'
import { GEMS, Gem, Pouch } from './Gem'
import { Gallery } from './Gallery'
import styles from './MemoryMatch.module.css'

/** One pitch per stone, so a row can be hummed as well as seen. */
const PITCH = [523, 587, 659, 784, 880, 1047]

/** A jewel heist. The case shows its row, the lights drop, both crews rebuild it. */
export default function MemoryMatch({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<MemoryView>) {
  const { phase, length, level } = view
  const recalling = phase === 'recall' && !result
  const [mine, setMine] = useMyRow(view, me.id, watching)
  const theirs = view.answers[rival.id] ?? []
  const checked = useCheck(phase === 'reveal', view)
  const judged = checked > length
  const full = mine.length >= length
  const canAct = recalling && !watching

  const place = (gem: number) => {
    if (!canAct || full || !send('place', { gem })) return
    setMine([...mine, gem])
    notes(
      { f: PITCH[gem]!, t: 0.16, gain: 0.26 },
      { f: PITCH[gem]! * 2, t: 0.22, at: 0.03, type: 'sine', gain: 0.12 },
    )
    noise({ f: 2600, t: 0.03, gain: 0.14 })
  }
  const undo = () => {
    if (!canAct || full || mine.length === 0 || !send('undo')) return
    setMine(mine.slice(0, -1))
    sfx.back()
  }
  useStageKeys((event) => {
    const gem = Number(event.key) - 1
    if (event.key === 'Backspace') undo()
    else if (Number.isInteger(gem) && gem >= 0 && gem < GEM_COUNT) place(gem)
    else return false
    return true
  })

  // The rival's hand is heard going into the bag, but not what it holds.
  const heard = useRef(theirs.length)
  useEffect(() => {
    if (phase === 'recall' && theirs.length > heard.current) {
      noise({ f: [700, 300], t: 0.07, gain: 0.16 })
    }
    heard.current = theirs.length
  }, [phase, theirs.length])

  // Shutter and lights.
  const before = useRef(phase)
  useEffect(() => {
    if (before.current === phase) return
    before.current = phase
    if (phase === 'recall') {
      noise({ f: [1800, 200], t: 0.24, gain: 0.3 }, { f: 160, t: 0.16, at: 0.22, gain: 0.7 })
      notes({ f: [150, 55], t: 0.22, at: 0.22, type: 'sine', gain: 0.6 })
    } else noise({ f: [200, 1800], t: 0.26, gain: 0.22 })
  }, [phase])

  const caught = (id: string) => judged && !!result && result.winnerId !== id
  const anyCaught = judged && !!result
  useEffect(() => {
    if (!anyCaught) return
    noise({ f: [3200, 900], t: 0.3, at: 0.2, gain: 0.4 })
    notes(
      { f: 311, t: 0.5, at: 0.2, type: 'square', gain: 0.1 },
      { f: 466, t: 0.4, at: 0.2, type: 'square', gain: 0.08 },
      { f: [150, 50], t: 0.25, at: 0.2, type: 'sine', gain: 0.6 },
    )
  }, [anyCaught])

  return (
    <div
      className={styles.vault}
      data-phase={phase}
      data-alarm={anyCaught}
      style={{ '--n': length } as CSSProperties}
    >
      <Gallery />
      <div className={styles.layout} data-watching={watching}>
        <section className={styles.exhibit}>
          <Case view={view} checked={checked} />
          <p
            className={styles.plaque}
            role="status"
            data-long={caption().length > 24}
            key={`${phase}${level}${judged}${full}`}
          >
            {caption()}
          </p>
        </section>
        <Crew
          player={me}
          gems={recalling ? mine : (view.answers[me.id] ?? [])}
          mood={moodOf(me.id)}
          caught={caught(me.id)}
          won={anyCaught && result?.winnerId === me.id}
          view={view}
          checked={checked}
        />
        <Crew
          player={rival}
          mirrored
          gems={theirs}
          mood={moodOf(rival.id)}
          caught={caught(rival.id)}
          won={anyCaught && result?.winnerId === rival.id}
          view={view}
          checked={checked}
        />
        {!watching && (
          <div className={styles.controls} data-open={canAct && !full}>
            {GEMS.map((gem, i) => (
              <button
                key={gem.name}
                type="button"
                className={styles.pick}
                style={{ '--tint': gem.tint } as CSSProperties}
                aria-label={gem.name}
                disabled={!canAct || full}
                onPointerDown={(event) => {
                  if (event.button !== 0) return
                  place(i)
                }}
                // Pointers were handled above; this is Enter, Space and screen readers.
                onClick={(event) => event.detail === 0 && place(i)}
              >
                <Gem kind={i} />
                <kbd>{i + 1}</kbd>
              </button>
            ))}
            <button
              type="button"
              className={styles.undo}
              disabled={!canAct || full || mine.length === 0}
              onClick={undo}
            >
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <path
                  d="M16 7 6 17l10 10M7 17h16a9 9 0 0 1 0 17h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Undo</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )

  function moodOf(id: string): Mood {
    if (judged && result) return moodAfter(result.winnerId, id)
    if (phase === 'reveal') return 'worried'
    return phase === 'recall' ? 'focus' : 'idle'
  }

  function caption(): string {
    if (phase === 'memorize') {
      return watching ? `${length} gems to memorize` : `Memorize these ${length} gems`
    }
    if (phase === 'recall') {
      if (watching) return 'Rebuilding from memory'
      return full ? `Locked in. Wait for ${rival.nickname}` : 'Now rebuild the row'
    }
    if (!judged) return 'Checking the loot'
    if (!result) return `Level! Next row has ${length + 1}`
    if (result.winnerId === null) return 'Both caught'
    const even = view.correct[me.id] === view.correct[rival.id]
    if (result.winnerId === me.id && !watching) {
      return even ? 'Level, but you were faster' : 'You got away with it'
    }
    const name = result.winnerId === me.id ? me.nickname : rival.nickname
    return even ? `Level, but ${name} was faster` : `${name} got away with it`
  }
}

/** My row, answered here first. Falls back to the server's if they ever disagree for long. */
function useMyRow(view: MemoryView, id: string, watching: boolean) {
  const confirmed = view.answers[id] ?? []
  const [local, setLocal] = useState({ level: view.level, gems: confirmed })
  const mine = watching || local.level !== view.level ? confirmed : local.gems
  const agree = mine.join() === confirmed.join()
  const latest = useRef(confirmed)
  latest.current = confirmed
  useEffect(() => {
    if (agree) return
    const timer = setTimeout(() => setLocal({ level: view.level, gems: latest.current }), 1500)
    return () => clearTimeout(timer)
  }, [agree, mine.length, view.level])
  const set = (gems: number[]) => setLocal({ level: view.level, gems })
  return [mine, set] as const
}

/** Walks along the row one gem at a time. Past `length` means all are checked. */
function useCheck(active: boolean, view: MemoryView): number {
  const [checked, setChecked] = useState(0)
  const latest = useRef(view)
  latest.current = view
  useEffect(() => {
    if (!active) return setChecked(0)
    const { length, row, answers } = latest.current
    const gap = Math.min(240, 1300 / length)
    const timers = Array.from({ length: length + 1 }, (_, i) =>
      setTimeout(
        () => {
          setChecked(i + 1)
          if (i === length) return
          const right = Object.values(answers).filter((gems) => gems[i] === row![i]).length
          if (right > 0) notes({ f: 523 * 1.09 ** i, t: 0.12, gain: 0.12 + right * 0.08 })
          else notes({ f: [180, 120], t: 0.14, type: 'sawtooth', gain: 0.12 })
        },
        380 + i * gap,
      ),
    )
    return () => timers.forEach(clearTimeout)
  }, [active])
  return active ? checked : 0
}

function Case({ view, checked }: { view: MemoryView; checked: number }) {
  // The last row stays inside while the shutter falls over it.
  const [kept, setKept] = useState(view.row)
  if (view.row && view.row !== kept) setKept(view.row)
  const row = view.row ?? kept
  return (
    <div className={styles.case}>
      <div className={styles.velvet}>
        {Array.from({ length: view.length }, (_, i) => (
          <span
            key={`${view.level}-${i}`}
            className={styles.cushion}
            style={{ '--i': i } as CSSProperties}
            data-now={view.phase === 'reveal' && checked === i + 1}
          >
            {row?.[i] !== undefined && (
              <>
                <Gem kind={row[i]} />
                {view.row && <span className="visually-hidden">{GEMS[row[i]]!.name}</span>}
              </>
            )}
          </span>
        ))}
        <div className={styles.shutter} aria-hidden="true">
          <svg viewBox="0 0 80 80">
            <path d="M24 38V26a16 16 0 0 1 32 0v12" fill="none" stroke="#1b1340" strokeWidth="17" />
            <path d="M24 38V26a16 16 0 0 1 32 0v12" fill="none" stroke="#e9edff" strokeWidth="7" />
            <rect
              x="12"
              y="35"
              width="56"
              height="40"
              rx="9"
              fill="#ffd22e"
              stroke="#1b1340"
              strokeWidth="5"
            />
            <path d="M40 45a6 6 0 0 1 4 11l2 10H34l2-10a6 6 0 0 1 4-11Z" fill="#1b1340" />
          </svg>
        </div>
      </div>
    </div>
  )
}

interface CrewProps {
  player: Contender
  gems: number[]
  mood: Mood
  caught: boolean
  won: boolean
  view: MemoryView
  checked: number
  mirrored?: boolean
}

/** A thief behind their loot tray. */
function Crew({ player, gems, mood, caught, won, view, checked, mirrored }: CrewProps) {
  const { phase, length, row, level } = view
  const reveal = phase === 'reveal'
  const look = { x: 0.35, y: phase === 'recall' ? 0.9 : -0.8 }
  return (
    <section
      className={styles.crew}
      data-side={player.side}
      data-mirrored={!!mirrored}
      data-caught={caught}
      data-won={won}
      aria-label={`${player.nickname}: ${gems.length} of ${length} placed`}
    >
      <div className={styles.thief}>
        {won && (
          <div className={styles.burst} aria-hidden="true">
            {[5, 0, 2, 4, 1].map((kind, i) => (
              <i key={kind} style={{ '--i': i, '--turn': `${i * 34 - 68}deg` } as CSSProperties}>
                <Gem kind={kind} />
              </i>
            ))}
          </div>
        )}
        <div className={styles.hop} key={gems.length}>
          <Fighter id={player.fighter} side={player.side} mood={mood} look={look} flip={mirrored} />
        </div>
        {caught && <Cage />}
      </div>
      {reveal && checked > length && (
        <strong className={styles.tally}>
          {view.correct[player.id]}
          <small> of {length}</small>
        </strong>
      )}
      <ol className={styles.tray}>
        {Array.from({ length }, (_, i) => {
          const gem = gems[i]
          const seen = reveal && checked > i
          const right = seen && gem !== undefined && gem === row?.[i]
          return (
            <li
              key={`${level}-${i}`}
              className={styles.slot}
              data-next={phase === 'recall' && i === gems.length}
              data-mark={seen ? (right ? 'right' : 'wrong') : undefined}
            >
              {gem !== undefined && (
                <span className={styles.loot} key={gem}>
                  {gem < 0 ? <Pouch /> : <Gem kind={gem} />}
                </span>
              )}
              {seen && <Mark right={right} />}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Mark({ right }: { right: boolean }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={styles.mark}
      role="img"
      aria-label={right ? 'Right' : 'Wrong'}
    >
      <circle
        cx="20"
        cy="20"
        r="17"
        fill={right ? '#1fbf6b' : '#ff3d5a'}
        stroke="#1b1340"
        strokeWidth="4"
      />
      <path
        d={right ? 'm12 21 6 6 11-13' : 'm13 13 14 14m0-14L13 27'}
        fill="none"
        stroke="#fff"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Cage() {
  return (
    <svg viewBox="0 0 200 200" className={styles.cage} aria-hidden="true">
      <path
        className={styles.chain}
        d="M100 14V-400"
        stroke="#1b1340"
        strokeWidth="14"
        strokeDasharray="16 8"
        strokeLinecap="round"
      />
      {[18, 50, 100, 150, 182].map((x) => (
        <rect
          key={x}
          x={x - 5}
          y="24"
          width="10"
          height="170"
          fill="#c3cfe6"
          stroke="#1b1340"
          strokeWidth="5"
        />
      ))}
      <path
        d="M4 40Q100-24 196 40v12H4ZM4 178h192v20H4Z"
        fill="#7285ad"
        stroke="#1b1340"
        strokeWidth="6"
        strokeLinejoin="round"
      />
    </svg>
  )
}
