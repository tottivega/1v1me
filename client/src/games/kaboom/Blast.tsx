import { useId } from 'react'
import styles from './Blast.module.css'

const INK = '#1b1340'

/** A comic star with uneven points, around 0 0. */
function star(points: number, outer: number, inner: number): string {
  const step = Math.PI / points
  return (
    Array.from({ length: points * 2 }, (_, i) => {
      const wobble = 1 + (((i * 7) % 5) - 2) * 0.055
      const r = (i % 2 ? inner : outer) * wobble
      return `${i ? 'L' : 'M'}${(Math.sin(i * step) * r).toFixed(1)} ${(-Math.cos(i * step) * r).toFixed(1)}`
    }).join('') + 'Z'
  )
}
const DEBRIS = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2 + (i % 3) * 0.14
  const reach = 330 + ((i * 37) % 5) * 46
  return {
    x: Math.sin(angle) * reach,
    y: -Math.cos(angle) * reach * 0.86,
    turn: (i * 83) % 360,
    kind: i % 4,
  }
})
const BITS = [
  <path key="0" d="M-24 10-8-22l30 8-6 30Z" fill="#3a2f66" />,
  <path key="1" d="M-20 14q-4-34 24-32l14 14-12 24Z" fill="#fff" />,
  <path key="2" d="M-6-24h12v48H-6Z" fill="#ff3d5a" />,
  <path key="3" d="M-22 12q2-30 22-32t20 26l-12-4-8 14Z" fill="#fff" />,
]

export function Blast() {
  return (
    <svg viewBox="-500 -500 1000 1000" className={styles.blast} role="img" aria-label="Kaboom!">
      <g stroke={INK} strokeWidth="11" strokeLinejoin="round">
        <path d={star(15, 480, 310)} fill="#ff3d2e" className={styles.outer} />
        <path d={star(13, 385, 262)} fill="#ff9a1f" className={styles.middle} />
        <path d={star(11, 300, 205)} fill="#ffe14d" className={styles.inner} />
        {DEBRIS.map(({ x, y, turn, kind }, i) => (
          <g key={i} transform={`translate(${x} ${y})`} strokeWidth="7">
            <g
              className={styles.bit}
              style={{ '--x': `${-x}px`, '--y': `${-y}px` } as React.CSSProperties}
            >
              <g transform={`rotate(${turn})`}>{BITS[kind]}</g>
            </g>
          </g>
        ))}
      </g>
      <g className={styles.word}>
        <text y="42" transform="rotate(-7)">
          Kaboom!
        </text>
      </g>
    </svg>
  )
}

/** Soot, singed tufts and smoke for a fighter's head, on its 200 x 200 board. */
export function Soot({ heavy }: { heavy: boolean }) {
  const id = useId()
  return (
    <svg viewBox="0 0 200 200" className={styles.soot} aria-hidden="true">
      <g fill={INK} opacity={heavy ? 0.82 : 0.6}>
        <path d="M44 118q12-10 20 2 14 2 8 14-4 14-18 8-16 2-16-12 0-8 6-12Z" />
        {heavy && (
          <>
            <path d="M138 116q14-8 20 4 10 6 2 16-8 12-20 4-14-2-10-14 2-8 8-10Z" />
            <path d="M84 48q16-10 26 2 16 0 12 12-6 12-20 6-16 6-22-6-4-10 4-14Z" />
          </>
        )}
      </g>
      {heavy && (
        <path
          d="M66 40 52 8l22 18L82-8l14 30 14-34 6 36 24-24-4 30 20-8-22 26Z"
          fill="#3a2f55"
          stroke={INK}
          strokeWidth="7"
          strokeLinejoin="round"
        />
      )}
      {[0, 1, 2].slice(heavy ? 0 : 2).map((i) => (
        <g key={`${id}${i}`} className={styles.puff} style={{ animationDelay: `${i * -0.6}s` }}>
          <circle
            cx={66 + i * 34}
            cy={-14}
            r={13 + (i % 2) * 5}
            fill="#e9edff"
            stroke={INK}
            strokeWidth="6"
          />
        </g>
      ))}
    </svg>
  )
}
