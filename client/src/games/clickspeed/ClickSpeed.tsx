import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { ClickSpeedView } from '@shared/games/clickspeed'
import { Fighter, type Mood, type Side } from '../../art/Fighter'
import { moodAfter } from '../../match/sides'
import { noise, notes } from '../../lib/sound'
import type { Contender, StageProps } from '../types'
import styles from './ClickSpeed.module.css'

/** Clicks that take a rocket to the top of the sky. Few people get past it. */
const SUMMIT = 110

/** Two rockets, one button. Every click is a puff of thrust. */
export default function ClickSpeed({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<ClickSpeedView>) {
  // Counted here first so the rocket answers the finger, not the network.
  const [mine, setMine] = useState(0)
  const counted = view.clicks[me.id]!
  const count = watching || result ? counted : Math.max(mine, counted)
  const theirs = view.clicks[rival.id]!
  const held = useRef(false)

  const thrust = () => {
    if (watching || result) return
    setMine((n) => n + 1)
    send('click')
    notes({ f: 240 + Math.min(count, 120) * 6, t: 0.05, type: 'square', gain: 0.09 })
    noise({ f: [500, 1800], t: 0.06, gain: 0.16 })
  }
  const press = useRef(thrust)
  press.current = thrust

  // Space and Enter work too, once per press: holding a key is not mashing.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key !== ' ' && event.key !== 'Enter') return
      event.preventDefault()
      if (held.current || event.repeat) return
      held.current = true
      press.current()
    }
    const up = () => (held.current = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  // The sky follows whoever leads, so both rockets always stay in frame.
  const lead = Math.max(count, theirs)
  return (
    <div className={styles.sky}>
      <Sky altitude={Math.min(1, lead / SUMMIT)} />
      <div className={styles.lanes}>
        <Lane player={me} side="left" clicks={count} lead={lead} result={result} />
        <Lane player={rival} side="right" clicks={theirs} lead={lead} result={result} />
      </div>
      <div className={styles.controls}>
        {watching ? null : (
          <button
            type="button"
            className={styles.button}
            disabled={!!result}
            // pointerdown fires before click and lets two thumbs alternate.
            onPointerDown={(event) => {
              event.preventDefault()
              thrust()
            }}
          >
            <span>Mash</span>
          </button>
        )}
      </div>
    </div>
  )
}

function Lane({
  player,
  side,
  clicks,
  lead,
  result,
}: {
  player: Contender
  side: 'left' | 'right'
  clicks: number
  lead: number
  result: StageProps<ClickSpeedView>['result']
}) {
  const ahead = clicks >= lead
  // Height within the frame: the leader rises and the gap below them shows.
  const height = Math.min(1, lead / 40) * 62 - Math.min(46, (lead - clicks) * 2.4)
  const mood: Mood = result ? moodAfter(result.winnerId, player.id) : ahead ? 'focus' : 'worried'
  return (
    <div className={styles.lane}>
      <div
        className={styles.rocket}
        style={{ bottom: `${Math.max(0, height)}%` }}
        data-lost={!!result && result.winnerId !== player.id && result.winnerId !== null}
      >
        <span className={styles.count}>{clicks}</span>
        <div className={styles.ship} key={clicks % 2}>
          <Rocket side={player.side} lit={clicks > 0} />
          <div className={styles.pilot}>
            <Fighter id={player.fighter} side={player.side} mood={mood} flip={side === 'right'} />
          </div>
        </div>
      </div>
    </div>
  )
}

function Rocket({ side, lit }: { side: Side; lit: boolean }) {
  const ink = { stroke: '#1b1340', strokeWidth: 6, strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 160 250" className={styles.hull} aria-hidden="true">
      {lit && (
        <g className={styles.flame}>
          <path d="M52 186c0 30 14 38 28 62 14-24 28-32 28-62Z" fill="#ff7a1a" {...ink} />
          <path d="M66 186c0 18 8 24 14 36 6-12 14-18 14-36Z" fill="#ffd22e" />
        </g>
      )}
      <path
        d="M36 120 8 158v34l34-14ZM124 120l28 38v34l-34-14Z"
        fill={`var(--${side}-deep)`}
        {...ink}
      />
      <path
        d="M80 4c36 30 50 70 50 110 0 28-6 50-14 72H44c-8-22-14-44-14-72C30 74 44 34 80 4Z"
        fill="#fff"
        {...ink}
      />
      <path d="M80 4c16 13 28 29 36 46H44C52 33 64 17 80 4Z" fill={`var(--${side})`} {...ink} />
      <path d="M118 74c8 36 2 74-12 108h10c8-22 14-44 14-72 0-13-2-25-5-37Z" fill="#cbd4fb" />
      <path d="M44 186h72l-6 14H50Z" fill="#564f80" {...ink} />
      <circle cx="80" cy="108" r="41" fill="#8fdcff" {...ink} />
    </svg>
  )
}

/** One tall painting, from launch pad to deep space, that slides past. */
function Sky({ altitude }: { altitude: number }) {
  return (
    <div
      className={styles.painting}
      style={{ transform: `translateY(${altitude * 72}%)` }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 400 1400" preserveAspectRatio="none" className={styles.gradient}>
        <defs>
          <linearGradient id="clickspeed-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#170f45" />
            <stop offset=".3" stopColor="#3b2a94" />
            <stop offset=".52" stopColor="#c45fc0" />
            <stop offset=".68" stopColor="#ff9f8a" />
            <stop offset=".84" stopColor="#8fdcff" />
            <stop offset="1" stopColor="#c9f0ff" />
          </linearGradient>
        </defs>
        <rect width="400" height="1400" fill="url(#clickspeed-sky)" />
      </svg>
      {STARS.map(([x, y, r], i) => (
        <i
          key={i}
          className={styles.star}
          style={{ left: `${x}%`, top: `${y}%`, width: r, height: r }}
        />
      ))}
      <i className={styles.moon} />
      {CLOUDS.map(([x, y, w], i) => (
        <Cloud key={i} style={{ left: `${x}%`, top: `${y}%`, width: w }} />
      ))}
      <svg viewBox="0 0 400 60" preserveAspectRatio="none" className={styles.ground}>
        <path
          d="M0 24c60-22 120-18 190-6s140 10 210-10v52H0Z"
          fill="#57c46a"
          stroke="#1b1340"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M0 44c90-12 260-10 400-2v18H0Z" fill="#3aa355" />
      </svg>
    </div>
  )
}

const STARS = Array.from({ length: 46 }, (_, i) => {
  const x = (i * 37.7) % 100
  const y = (i * 13.3) % 40
  return [x, y, 3 + (i % 3) * 2] as const
})
const CLOUDS = [
  [4, 66, 150],
  [70, 62, 190],
  [38, 73, 130],
  [78, 78, 150],
  [-4, 82, 200],
  [48, 87, 170],
] as const

function Cloud({ style }: { style: CSSProperties }) {
  return (
    <svg viewBox="0 0 160 70" className={styles.cloud} style={style}>
      <path
        d="M30 62a22 22 0 0 1-2-44 32 32 0 0 1 58-6 26 26 0 0 1 40 14 19 19 0 0 1 4 36Z"
        fill="#fff"
        stroke="#1b1340"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
