import type { CSSProperties, RefObject } from 'react'
import type { DeadStopView } from '@shared/games/deadstop'
import type { Side } from '../../art/Fighter'
import type { Contender } from '../types'
import { toSeconds } from './time'
import styles from './Stopwatch.module.css'

const INK = '#1b1340'
const ink = {
  stroke: INK,
  strokeWidth: 7,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

/** One lap is eight seconds, so nothing a player can do wraps past the top. */
const LAP_MS = 8000
const degrees = (ms: number) => (ms / LAP_MS) * 360
const at = (ms: number, r: number) => {
  const a = (degrees(ms) * Math.PI) / 180
  return [Math.sin(a) * r, -Math.cos(a) * r] as const
}
/** A slice of the dial between two moments. */
const wedge = (from: number, to: number, r: number) => {
  const [a, b] = from < to ? [from, to] : [to, from]
  return `M0 0L${at(a, r).join(' ')}A${r} ${r} 0 ${b - a > LAP_MS / 2 ? 1 : 0} 1 ${at(b, r).join(' ')}Z`
}

export function Stopwatch({
  view,
  me,
  rival,
  dark,
  pressed,
  hand,
  digits,
}: {
  view: DeadStopView
  me: Contender
  rival: Contender
  dark: boolean
  pressed: boolean
  hand: RefObject<SVGGElement | null>
  digits: RefObject<HTMLSpanElement | null>
}) {
  const { phase, targetMs, stops } = view
  const revealed = phase === 'reveal'
  const mine = revealed ? (stops[me.id] ?? null) : null
  const theirs = revealed ? (stops[rival.id] ?? null) : null
  return (
    <div className={styles.watch} data-dark={dark} data-phase={phase}>
      <svg viewBox="-250 -310 500 560" className={styles.svg} aria-hidden="true">
        <g transform="rotate(42)">
          <path d="M-15-262h30v36h-30Z" fill="#eda912" {...ink} />
          <rect x="-26" y="-282" width="52" height="28" rx="9" fill="#ff5d52" {...ink} />
        </g>
        <g className={styles.crown} data-pressed={pressed}>
          <path d="M-20-272h40v44h-40Z" fill="#eda912" {...ink} />
          <rect x="-42" y="-304" width="84" height="40" rx="12" fill="#ffd22e" {...ink} />
          <path d="M-20-296v24M0-296v24M20-296v24" {...ink} strokeWidth="5" />
        </g>
        <circle r="240" fill="#ffd22e" {...ink} />
        <path d="M170-170A240 240 0 0 1-170 170 252 252 0 0 0 170-170Z" fill="#eda912" />
        <circle r="206" className={styles.dial} {...ink} />

        {/* The gap between each stop and the target, the whole point of the reveal. */}
        {theirs !== null && (
          <path
            d={wedge(targetMs, theirs, 146)}
            className={styles.wedge}
            fill={`var(--${rival.side})`}
          />
        )}
        {mine !== null && (
          <path
            d={wedge(targetMs, mine, 194)}
            className={styles.wedge}
            fill={`var(--${me.side})`}
          />
        )}

        <g className={styles.marks}>
          {Array.from({ length: 80 }, (_, i) => (
            <path
              key={i}
              d={`M0-${i % 10 ? (i % 5 ? 190 : 182) : 174}V-198`}
              strokeWidth={i % 10 ? 3 : 8}
              transform={`rotate(${i * 4.5})`}
            />
          ))}
          {Array.from({ length: 8 }, (_, i) => {
            const [x, y] = at(i * 1000, 148)
            return (
              <text key={i} x={x} y={y + 13}>
                {i}
              </text>
            )
          })}
        </g>

        <g transform={`rotate(${degrees(targetMs)})`}>
          <path className={styles.target} d="M0-174-20-216q20-12 40 0Z" fill="#ff3d5a" {...ink} />
          {revealed && (
            <path
              d="M0-170V-60"
              stroke="#ff3d5a"
              strokeWidth="5"
              strokeDasharray="4 12"
              strokeLinecap="round"
            />
          )}
        </g>

        {revealed ? (
          <>
            {theirs !== null && (
              <Needle ms={theirs} side={rival.side} length={136} shape="diamond" />
            )}
            {mine !== null && <Needle ms={mine} side={me.side} length={184} shape="arrow" />}
          </>
        ) : (
          <g ref={hand} className={styles.hand}>
            {/* Only the tip, so it never crosses the numbers in the middle. */}
            <path d="M0-192 15-126q-15-12-30 0Z" fill="#ff3d5a" {...ink} strokeWidth="6" />
          </g>
        )}
        {revealed && <circle r="64" fill="#fff" {...ink} />}
        <path
          d="M-150-104A184 184 0 0 1-60-172"
          fill="none"
          stroke="#fff"
          strokeWidth="13"
          strokeLinecap="round"
          opacity=".55"
        />
      </svg>
      <p className={styles.read}>
        <span className={styles.label}>{revealed ? 'Target' : 'Stop at'}</span>
        <b className={styles.goal}>{toSeconds(targetMs)}</b>
        {!revealed && (
          <span className={styles.now}>
            {phase === 'ready' ? '0.00' : dark ? '?' : <span ref={digits}>0.00</span>}
          </span>
        )}
      </p>
    </div>
  )
}

/** Sweeps up from zero to where its owner stopped. */
function Needle({
  ms,
  side,
  length,
  shape,
}: {
  ms: number
  side: Side
  length: number
  shape: 'arrow' | 'diamond'
}) {
  return (
    <g className={styles.needle} style={{ '--turn': `${degrees(ms)}deg` } as CSSProperties}>
      <path d={`M0 0V-${length - 30}`} stroke={INK} strokeWidth="17" strokeLinecap="round" />
      <path
        d={`M0 0V-${length - 30}`}
        stroke={`var(--${side})`}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d={
          shape === 'arrow'
            ? `M0-${length} 17-${length - 40}H-17Z`
            : `M0-${length} 17-${length - 24} 0-${length - 48}-17-${length - 24}Z`
        }
        fill={`var(--${side})`}
        {...ink}
        strokeWidth="6"
      />
    </g>
  )
}
