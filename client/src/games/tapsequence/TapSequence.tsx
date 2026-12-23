import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { TapSequenceView } from '@shared/games/tapsequence'
import { Fighter, type Mood } from '../../art/Fighter'
import { moodAfter } from '../../match/sides'
import { noise, notes, sfx } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import type { Contender, StageProps } from '../types'
import { PADS } from './pads'
import { Crowd, Venue } from './Venue'
import { useFlashes } from './useFlashes'
import styles from './TapSequence.module.css'

const PRESS_MS = 190

const play = (pad: number, t = 0.26) =>
  notes(
    { f: PADS[pad]!.pitch, t, type: 'square', gain: 0.1 },
    { f: PADS[pad]!.pitch / 2, t: t * 1.2, gain: 0.26 },
    { f: PADS[pad]!.pitch * 2, t: t * 0.6, type: 'sine', gain: 0.1 },
  )

/** Two acts share one rig. It plays a riff, then both have to play it back. */
export default function TapSequence({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<TapSequenceView>) {
  const { phase, level, length, sequence, slipped } = view
  const flash = useFlashes(view)
  const [pressed, setPressed] = useState<{ pad: number; count: number } | null>(null)
  const [mine, addMine] = useMyProgress(view, me.id, watching || !!result)
  const theirs = view.progress[rival.id] ?? 0
  const canPlay = phase === 'repeat' && !watching && !result && mine < length

  const press = (pad: number) => {
    if (!canPlay || !send('press', { pad })) return
    addMine()
    setPressed((last) => ({ pad, count: (last?.count ?? 0) + 1 }))
    play(pad, 0.2)
    noise({ f: 1400, t: 0.03, gain: 0.2 })
  }
  useStageKeys((event) => {
    const pad = PADS.findIndex((p, i) => p.arrow === event.key || String(i + 1) === event.key)
    if (pad < 0) return false
    press(pad)
    return true
  })

  useEffect(() => {
    if (!pressed) return
    const timer = setTimeout(() => setPressed(null), PRESS_MS)
    return () => clearTimeout(timer)
  }, [pressed])

  const showing = flash.lit && sequence ? sequence[flash.step]! : null
  useEffect(() => {
    if (showing !== null) play(showing)
  }, [showing, flash.step])

  // A rival's note is only a hi-hat: hearing its pitch would give the riff away.
  const heard = useRef(theirs)
  useEffect(() => {
    if (theirs > heard.current) noise({ f: 7000, t: 0.05, gain: 0.12, type: 'highpass' })
    heard.current = theirs
  }, [theirs])

  useEffect(() => {
    if (phase === 'repeat') notes({ f: 880, t: 0.08, type: 'square', gain: 0.1 })
    if (phase === 'passed') {
      sfx.good()
      noise({ f: [600, 1600], t: 0.8, gain: 0.14 })
    }
  }, [phase])
  useEffect(() => {
    if (!slipped) return
    // The needle comes off the record, then the tomatoes.
    noise({ f: [400, 3600], t: 0.16, gain: 0.5, q: 5 }, { f: [3600, 250], t: 0.3, at: 0.15, q: 5 })
    notes({ f: [220, 48], t: 0.7, type: 'sawtooth', gain: 0.22 })
    noise(...[0.62, 0.8, 0.98].map((at) => ({ f: 420, t: 0.12, at, gain: 0.6 })))
  }, [slipped])

  // Once somebody slips, the pad they should have hit answers the question.
  const missed = slipped && sequence ? (sequence[view.progress[slipped]!] ?? null) : null
  const lit = pressed ? pressed.pad : showing
  const hub = phase === 'watch' ? flash.step + 1 : phase === 'repeat' ? mine : null
  return (
    <div
      className={styles.arena}
      data-phase={phase}
      data-lit={lit ?? undefined}
      data-slipped={!!slipped}
    >
      <Venue />
      <Crowd excited={phase === 'passed' || !!result} />
      <div className={styles.layout}>
        <div className={styles.marquee}>
          <p className={styles.sign} role="status" key={`${phase}${level}${mine >= length}`}>
            <span data-long={caption().length > 18}>{caption()}</span>
            <small>{detail()}</small>
          </p>
        </div>
        <Act player={me} progress={mine} view={view} result={result} />
        <Act player={rival} progress={theirs} view={view} result={result} mirrored />
        <div className={styles.rig}>
          <div className={styles.board}>
            {PADS.map((pad, i) => (
              <button
                key={pad.name}
                type="button"
                className={styles.pad}
                data-pad={i}
                data-lit={lit === i}
                data-missed={missed === i}
                data-pressed={pressed?.pad === i}
                aria-label={pad.name}
                aria-disabled={!canPlay}
                tabIndex={watching ? -1 : 0}
                onPointerDown={(event) => {
                  if (event.button === 0) press(i)
                }}
                // Pointers were handled above; this is Enter, Space and screen readers.
                onClick={(event) => event.detail === 0 && press(i)}
              >
                {lit === i && (
                  <i className={styles.ring} key={pressed ? `p${pressed.count}` : flash.step} />
                )}
                <span className={styles.face}>
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    {pad.symbol}
                  </svg>
                  {!watching && <kbd>{i + 1}</kbd>}
                </span>
              </button>
            ))}
          </div>
          <div className={styles.hub} aria-hidden="true">
            {hub !== null && hub > 0 ? (
              <b key={hub}>{hub}</b>
            ) : (
              <svg viewBox="0 0 40 40">
                <path
                  d="M14 30V9l19-4v20"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
                <ellipse cx="10" cy="30" rx="6.5" ry="5" fill="#fff" />
                <ellipse cx="28.5" cy="26" rx="6.5" ry="5" fill="#fff" />
              </svg>
            )}
          </div>
        </div>
      </div>
    </div>
  )

  function caption(): string {
    if (phase === 'watch') return 'Watch the riff'
    if (phase === 'passed') return 'Both nailed it'
    if (phase === 'repeat') {
      if (watching) return 'Play it back'
      return mine >= length ? 'Perfect' : 'Your turn'
    }
    if (slipped) return `${nameOf(slipped)} hit a wrong pad`
    if (!result?.winnerId) return 'Dead even'
    const everyNote = view.progress[me.id] === length && theirs === length
    return `${nameOf(result.winnerId)} ${everyNote ? 'finished first' : 'got further'}`
  }

  function detail(): string {
    if (phase === 'passed') return 'One more note, a bit faster'
    if (phase === 'repeat' && !watching && mine >= length) return `Wait for ${rival.nickname}`
    if (missed !== null) return `It was the ${PADS[missed]!.name}`
    const complete = view.progress[me.id] === length && theirs === length
    if (phase === 'done' && !complete) return 'Time is up'
    return `Level ${level} of ${view.levels}`
  }

  function nameOf(id: string): string {
    if (id !== me.id) return rival.nickname
    return watching ? me.nickname : 'You'
  }
}

/** My notes, counted here first. The server's count wins if they differ for long. */
function useMyProgress(view: TapSequenceView, id: string, follow: boolean) {
  const confirmed = view.progress[id] ?? 0
  const [local, setLocal] = useState({ level: view.level, count: confirmed })
  const own = local.level === view.level ? local.count : 0
  const mine = follow || view.phase !== 'repeat' ? confirmed : Math.max(own, confirmed)
  useEffect(() => {
    if (mine <= confirmed) return
    const timer = setTimeout(() => setLocal({ level: view.level, count: 0 }), 1500)
    return () => clearTimeout(timer)
  }, [mine, confirmed, view.level])
  const add = () => setLocal({ level: view.level, count: mine + 1 })
  return [mine, add] as const
}

interface ActProps {
  player: Contender
  progress: number
  view: TapSequenceView
  result: StageProps<TapSequenceView>['result']
  mirrored?: boolean
}

/** A fighter behind their keys. The lamps on the front count the notes they got right. */
function Act({ player, progress, view, result, mirrored }: ActProps) {
  const { phase, length, slipped } = view
  const won = !!result && result.winnerId === player.id
  const booed = slipped === player.id
  const others = Object.entries(view.progress).find(([id]) => id !== player.id)?.[1] ?? 0
  let mood: Mood = 'idle'
  if (result) mood = moodAfter(result.winnerId, player.id)
  else if (phase === 'passed' || (phase === 'repeat' && progress >= length)) mood = 'happy'
  else if (phase === 'repeat') mood = others - progress > 1 ? 'worried' : 'focus'
  return (
    <section
      className={styles.act}
      data-side={player.side}
      data-mirrored={!!mirrored}
      data-booed={booed}
      data-won={won}
      aria-label={`${player.nickname}: ${progress} of ${length} notes`}
    >
      <div className={styles.player}>
        <div className={styles.bob} key={progress}>
          <Fighter
            id={player.fighter}
            side={player.side}
            mood={mood}
            look={{ x: 0.7, y: phase === 'watch' ? 0.6 : 0.8 }}
            flip={mirrored}
          />
        </div>
        {progress > 0 && phase === 'repeat' && (
          <svg className={styles.note} key={`n${progress}`} viewBox="0 0 40 44" aria-hidden="true">
            <path
              d="M15 32V6l20-4v25"
              fill="none"
              stroke="#1b1340"
              strokeWidth="9"
              strokeLinejoin="round"
            />
            <g fill="#ffd22e" stroke="#1b1340" strokeWidth="3">
              <ellipse cx="10" cy="33" rx="8" ry="6.5" />
              <ellipse cx="30" cy="28" rx="8" ry="6.5" />
            </g>
            <path d="M15 32V6l20-4v25" fill="none" stroke="#ffd22e" strokeWidth="4" />
          </svg>
        )}
      </div>
      <div className={styles.desk}>
        <i className={styles.keys} aria-hidden="true" />
        <ol className={styles.lamps} style={{ '--n': length } as CSSProperties}>
          {Array.from({ length }, (_, i) => (
            <li key={i} data-on={i < progress} data-wrong={booed && i === progress}>
              {booed && i === progress && (
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="m5 5 10 10M15 5 5 15"
                    stroke="#fff"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </li>
          ))}
        </ol>
      </div>
      {booed && [0, 1, 2].map((i) => <Tomato key={i} index={i} />)}
    </section>
  )
}

function Tomato({ index }: { index: number }) {
  const ink = { stroke: '#1b1340', strokeWidth: 5, strokeLinejoin: 'round' } as const
  return (
    <span className={styles.tomato} data-i={index} aria-hidden="true">
      <svg viewBox="0 0 100 100" className={styles.fruit}>
        <circle cx="50" cy="54" r="34" fill="#ff3d5a" {...ink} />
        <path d="m50 28-18-8 14-4 4-12 4 12 14 4Z" fill="#1fbf6b" {...ink} />
      </svg>
      <svg viewBox="0 0 100 100" className={styles.splat}>
        <path
          d="M50 14c10 0 8 14 18 12s14-8 18 0-8 12-6 20 14 6 12 16-14 4-20 10 2 18-8 20-8-14-16-14-10 14-20 10 2-14-4-20S8 66 8 56s14-6 16-14-10-14-4-20 12 6 18 4 2-12 12-12Z"
          fill="#ff3d5a"
          {...ink}
        />
        <path d="M44 34c14-6 26 4 24 18" fill="none" stroke="#ff9aa8" strokeWidth="6" />
        <g fill="#ffd22e">
          <circle cx="40" cy="52" r="4" />
          <circle cx="54" cy="64" r="4" />
          <circle cx="54" cy="48" r="3" />
        </g>
      </svg>
    </span>
  )
}
