import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { LIGHTS_OUT_MS, type DeadStopView } from '@shared/games/deadstop'
import { Fighter, type Mood } from '../../art/Fighter'
import { noise, notes } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import { moodAfter } from '../../match/sides'
import { useStore } from '../../store'
import type { Contender, StageProps } from '../types'
import { Stadium } from './Stadium'
import { Stopwatch } from './Stopwatch'
import { missText, toSeconds } from './time'
import styles from './DeadStop.module.css'

const TICK_MS = 500
/** How long the needles take to land. Matches the sweep in Stopwatch.module.css. */
const SWEEP_MS = 850

/** A stopwatch in a stadium. The floodlights die and you count in your head. */
export default function DeadStop({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<DeadStopView>) {
  const { attempt, phase, targetMs } = view
  const frozenAt = useStore((s) => s.frozenAt)
  const running = phase === 'run'

  /** When this screen's clock read zero. Kept for the whole attempt, so a later view cannot jolt it. */
  const zero = useRef(0)
  /** Which attempt I stopped, so the button answers before the network does. */
  const [stoppedIn, setStoppedIn] = useState(0)
  /** Which attempt has gone dark. */
  const [darkIn, setDarkIn] = useState(0)
  const digits = useRef<HTMLSpanElement>(null)
  const hand = useRef<SVGGElement>(null)
  const elapsedAtStart = useRef(0)
  elapsedAtStart.current = view.elapsedMs

  useEffect(() => {
    if (running) {
      zero.current = performance.now() - elapsedAtStart.current
      notes({ f: 1046, t: 0.16, type: 'square', gain: 0.12 })
    }
  }, [running, attempt])

  // A pause stops the clock. The view that ends it says where the clock now stands.
  useEffect(() => {
    if (frozenAt === null) return
    return () => {
      zero.current = performance.now() - elapsedAtStart.current
    }
  }, [frozenAt])

  const dark = running && darkIn === attempt
  useEffect(() => {
    if (!running || dark || frozenAt !== null) return
    let frame = 0
    let ticks = -1
    const draw = () => {
      const elapsed = performance.now() - zero.current
      if (elapsed >= LIGHTS_OUT_MS) {
        setDarkIn(attempt)
        noise({ f: [240, 60], t: 0.3, gain: 0.7 })
        notes({ f: [130, 38], t: 0.7, type: 'sawtooth', gain: 0.2 })
        return
      }
      if (digits.current) digits.current.textContent = toSeconds(elapsed)
      hand.current?.setAttribute('transform', `rotate(${turn(elapsed)})`)
      const tick = Math.floor(elapsed / TICK_MS)
      if (tick !== ticks) {
        ticks = tick
        notes({ f: tick % 2 ? 1100 : 1500, t: 0.035, type: 'square', gain: 0.12 })
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [running, dark, attempt, frozenAt])

  const done = (id: string) => view.stopped.includes(id) || (id === me.id && stoppedIn === attempt)
  const canStop = !watching && running && !done(me.id) && !result
  const stop = () => {
    if (!canStop || !send('stop', { ms: performance.now() - zero.current })) return
    setStoppedIn(attempt)
    noise({ f: [3200, 900], t: 0.05, gain: 0.5 })
    notes({ f: 330, t: 0.08, type: 'square', gain: 0.2 })
  }
  useStageKeys((event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return false
    stop()
    return true
  })

  const rivalDone = running && view.stopped.includes(rival.id)
  useEffect(() => {
    if (rivalDone) notes({ f: 520, t: 0.06, type: 'square', gain: 0.14 })
  }, [rivalDone])

  const revealed = phase === 'reveal'
  const best = view.attemptWinnerId
  /** Which attempt's needles have landed. Until then nobody's face gives it away. */
  const [judgedIn, setJudgedIn] = useState(0)
  const judged = revealed && judgedIn === attempt
  useEffect(() => {
    if (!revealed) return
    const timer = setTimeout(() => setJudgedIn(attempt), SWEEP_MS)
    return () => clearTimeout(timer)
  }, [revealed, attempt])
  useEffect(() => {
    if (!revealed) return
    noise({ f: [80, 500], t: 0.16, gain: 0.6 }, { f: [300, 2400], t: 0.6, at: 0.1, gain: 0.14 })
    const iWon = best === me.id || (watching && best !== null)
    const chord = iWon ? [659, 880, 1318] : [392, 330]
    notes(...chord.map((f, i) => ({ f, t: 0.2, at: 0.85 + i * 0.1 })))
  }, [revealed, best, me.id, watching])

  const moodOf = (id: string): Mood => {
    if (revealed && !judged) return 'worried'
    if (result) return moodAfter(result.winnerId, id)
    if (revealed) return best === null ? 'worried' : moodAfter(best, id)
    if (done(id)) return 'idle'
    return dark ? 'worried' : 'focus'
  }

  let say = ''
  if (phase === 'ready') say = attempt === 1 ? 'Get ready' : `Try ${attempt}. Get ready`
  else if (running) {
    if (watching) say = dark ? 'Counting in the dark' : 'Watch the clock'
    else if (done(me.id)) say = rivalDone ? 'Both stopped' : `Waiting for ${rival.nickname}`
    else say = dark ? 'Keep counting' : 'Lights out soon'
  } else if (!judged) say = 'Lights on'
  else if (best === null) {
    const nobody = view.stops[me.id] === null && view.stops[rival.id] === null
    say = nobody ? 'Nobody stopped' : 'Exactly as close'
  } else if (watching) say = `${(best === me.id ? me : rival).nickname} was closer`
  else say = best === me.id ? 'You were closer' : `${rival.nickname} was closer`

  const plate = (player: Contender, side: 'left' | 'right') => (
    <Corner
      player={player}
      side={side}
      mood={moodOf(player.id)}
      wins={view.wins[player.id]!}
      stopped={running && done(player.id)}
      closest={judged && best === player.id}
      revealed={revealed}
      targetMs={targetMs}
      stop={view.stops[player.id] ?? null}
    />
  )

  return (
    <div className={styles.stage} data-dark={dark} data-phase={phase}>
      <Stadium dark={dark} />
      <p className={styles.say} role="status" key={say}>
        {say}
      </p>
      <div className={styles.watch}>
        <Stopwatch
          key={attempt}
          view={view}
          me={me}
          rival={rival}
          dark={dark}
          pressed={running && done(me.id)}
          hand={hand}
          digits={digits}
        />
      </div>
      {plate(me, 'left')}
      {plate(rival, 'right')}
      {!watching && (
        // The whole stage stops the clock. The big button is where to aim.
        <button
          type="button"
          className={styles.trigger}
          disabled={!canStop}
          onPointerDown={(event) => {
            event.preventDefault()
            stop()
          }}
          onClick={(event) => event.detail === 0 && stop()}
        >
          <span className={styles.button} data-down={running && done(me.id)}>
            <span>{running && done(me.id) ? 'Stopped' : 'Stop'}</span>
          </span>
        </button>
      )}
    </div>
  )
}

/** One lap of the dial is eight seconds, the longest an attempt can last. */
const turn = (ms: number) => (ms / 8000) * 360

function Corner({
  player,
  side,
  mood,
  wins,
  stopped,
  closest,
  revealed,
  targetMs,
  stop,
}: {
  player: Contender
  side: 'left' | 'right'
  mood: Mood
  wins: number
  stopped: boolean
  closest: boolean
  revealed: boolean
  targetMs: number
  stop: number | null
}) {
  return (
    <div
      className={`${styles.corner} ${styles[side]}`}
      style={{ '--side': `var(--${player.side})` } as CSSProperties}
      data-closest={closest}
      data-stopped={stopped}
    >
      <div className={styles.fighter}>
        <Fighter
          id={player.fighter}
          side={player.side}
          mood={mood}
          look={{ x: 0.7, y: -0.6 }}
          flip={side === 'right'}
        />
      </div>
      <div className={styles.podium}>
        {revealed ? (
          <p className={styles.miss}>
            <b data-none={stop === null}>{stop === null ? 'No stop' : toSeconds(stop)}</b>
            {stop !== null && <span>{missText(stop, targetMs)}</span>}
          </p>
        ) : stopped ? (
          <p className={styles.locked}>Stopped</p>
        ) : (
          <p className={styles.lamps}>
            <span role="img" aria-label={`${wins} won`}>
              <i data-on={wins > 0} />
              <i data-on={wins > 1} />
            </span>
            First to 2
          </p>
        )}
      </div>
    </div>
  )
}
