import type { CSSProperties } from 'react'
import styles from './Penalty.module.css'

const INK = '#1b1340'
const FANS = ['#6f63c9', '#8f7fe0', '#5a4fb0', '#a58be8', '#7d6fd6', '#5a4fb0', '#9484e2'] as const

/** One row of heads, repeated across any width. */
function Row({ index }: { index: number }) {
  const id = `penalty-fans-${index}`
  return (
    <svg className={styles.fans} style={{ '--i': index } as CSSProperties} height="58" width="100%">
      <defs>
        <pattern id={id} width="308" height="58" patternUnits="userSpaceOnUse" x={index * -53}>
          {FANS.map((color, i) => {
            const x = i * 44 + 22
            const cloth =
              (i + index) % 5 === 1 ? '#2f6bff' : (i + index) % 5 === 3 ? '#ff7a1a' : color
            const cheering = (i * 3 + index) % 4 === 0
            return (
              <g key={i} stroke={INK} strokeWidth="3" strokeLinejoin="round">
                {cheering && (
                  <path
                    d={`M${x - 14} 44 ${x - 18} 14M${x + 14} 44l4-30`}
                    stroke={color}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                )}
                <path d={`M${x - 19} 62q0-22 19-22t19 22Z`} fill={cloth} />
                <circle cx={x} cy={29} r={12} fill={color} />
              </g>
            )
          })}
        </pattern>
      </defs>
      <rect width="100%" height="58" fill={`url(#${id})`} />
    </svg>
  )
}

function Tower({ right = false }: { right?: boolean }) {
  return (
    <svg viewBox="0 0 200 400" className={styles.tower} data-right={right} aria-hidden="true">
      <path d="M52 92 900 420V900H130Z" fill="#fff6c9" opacity=".1" />
      <path
        d="M46 100V400M74 100V400M46 160l28 40M74 160l-28 40M46 240l28 40M74 240l-28 40"
        stroke={INK}
        strokeWidth="9"
      />
      <g transform="rotate(-8 60 60)">
        <rect
          x="8"
          y="18"
          width="104"
          height="84"
          rx="10"
          fill="#4b4391"
          stroke={INK}
          strokeWidth="7"
        />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle
            key={i}
            cx={30 + (i % 3) * 30}
            cy={42 + Math.floor(i / 3) * 34}
            r="12"
            fill="#fff6c9"
            stroke={INK}
            strokeWidth="5"
          />
        ))}
      </g>
    </svg>
  )
}

/** Night sky, floodlights, a full house and striped turf. */
export function Stadium({ roaring }: { roaring: boolean }) {
  return (
    <div className={styles.stadium} data-roaring={roaring} aria-hidden="true">
      <Tower />
      <Tower right />
      <div className={styles.stand}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Row key={i} index={i} />
        ))}
        {roaring &&
          FLASHES.map(([x, y], i) => (
            <i
              key={i}
              className={styles.flash}
              style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 5) * 0.13}s` }}
            />
          ))}
      </div>
      <div className={styles.boards} />
      <svg viewBox="0 0 1000 400" preserveAspectRatio="none" className={styles.turf}>
        <rect width="1000" height="400" fill="#35b45c" />
        <g fill="#48c96d">
          {[0, 2, 4, 6, 8, 10].map((i) => {
            const near = (x: number) => (x - 500) * 2.3 + 500
            const a = i * 91 - 1
            return <path key={i} d={`M${a} 0h91L${near(a + 91)} 400H${near(a)}Z`} />
          })}
        </g>
        <path
          d="M90 0-190 318H1190L910 0"
          fill="none"
          stroke="#fff"
          strokeWidth="6"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M0 0H1000" stroke={INK} strokeWidth="8" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  )
}

const FLASHES = Array.from(
  { length: 14 },
  (_, i) => [(i * 37 + 6) % 97, 12 + ((i * 23) % 70)] as const,
)
