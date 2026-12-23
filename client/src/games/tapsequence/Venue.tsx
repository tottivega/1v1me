import styles from './TapSequence.module.css'

const line = { stroke: '#1b1340', strokeWidth: 5, strokeLinejoin: 'round' } as const

/** Lamp positions along the truss, and where each beam lands. */
const BEAMS = [
  [240, 40],
  [470, 330],
  [700, 800],
  [900, 800],
  [1130, 1270],
  [1360, 1560],
] as const

export function Venue() {
  return (
    <div className={styles.venue} aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#2b1a78" />
        {/* Screen wall */}
        <g className={styles.wall}>
          {Array.from({ length: 60 }, (_, i) => {
            const column = i % 12
            const row = Math.floor(i / 12)
            // Taller towards the middle, like a graphic equaliser.
            const tall = 4 - Math.abs(column - 5.5) * 0.62
            return (
              <rect
                key={i}
                x={128 + column * 113}
                y={130 + row * 96}
                width="99"
                height="82"
                rx="12"
                data-on={4 - row < tall}
              />
            )
          })}
        </g>
        <g className={styles.beams}>
          {BEAMS.map(([x, to], i) => (
            <path key={i} d={`M${x - 14} 74h28L${to + 150} 760H${to - 150}Z`} data-i={i % 2} />
          ))}
        </g>
        <rect y="640" x="-10" width="1620" height="270" fill="#3d2796" {...line} />
        <path d="M-10 700h1620M-10 780h1620" stroke="#33207f" strokeWidth="10" />
        {[90, 1510].map((x) => (
          <Speakers key={x} x={x} />
        ))}
        {/* Truss and lamps */}
        <path d="M-10 30h1620M-10 66h1620" fill="none" stroke="#1b1340" strokeWidth="16" />
        <path
          d={`M-10 30${Array.from({ length: 27 }, (_, i) => `L${20 + i * 60} ${i % 2 ? 30 : 66}`).join('')}`}
          fill="none"
          stroke="#1b1340"
          strokeWidth="11"
        />
        <path d="M-10 30h1620M-10 66h1620" fill="none" stroke="#8f7fe0" strokeWidth="6" />
        {BEAMS.map(([x, to], i) => (
          <g key={i} transform={`translate(${x} 70) rotate(${(x - to) / 14})`}>
            <path d="M-20-6h40l8 44h-56Z" fill="#564f80" {...line} />
            <ellipse cy="40" rx="28" ry="9" className={styles.lamp} {...line} />
          </g>
        ))}
      </svg>
    </div>
  )
}

function Speakers({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      {[270, 456].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <rect x="-86" width="172" height="184" rx="12" fill="#40327e" {...line} />
          <g className={styles.cone}>
            <circle cy="104" r="62" fill="#1b1340" />
            <circle cy="104" r="46" fill="#6a5ab8" />
            <circle cy="104" r="20" fill="#1b1340" />
          </g>
          <circle cy="22" r="11" fill="#1b1340" />
        </g>
      ))}
    </g>
  )
}

/** Heads and hands. They bob to the beat and go off when a riff is nailed. */
export function Crowd({ excited }: { excited: boolean }) {
  return (
    <div className={styles.crowd} data-excited={excited} aria-hidden="true">
      {[0, 1].map((row) => (
        <svg key={row} viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice">
          {Array.from({ length: 17 }, (_, i) => {
            const x = i * 100 + (row ? 50 : 0)
            const y = 70 + ((i * 37 + row * 23) % 34)
            const hand = (i + row) % 3 === 0
            return (
              <g key={i} className={styles.fan} data-i={i % 3}>
                {hand && (
                  <path
                    d={`M${x + 46} 210V${y - 26}`}
                    stroke={row ? '#1b1340' : '#2a1d5e'}
                    strokeWidth="22"
                    strokeLinecap="round"
                  />
                )}
                <circle cx={x} cy={y + 14} r="38" fill={row ? '#1b1340' : '#2a1d5e'} />
                <rect
                  x={x - 52}
                  y={y + 50}
                  width="104"
                  height="150"
                  rx="40"
                  fill={row ? '#1b1340' : '#2a1d5e'}
                />
              </g>
            )
          })}
        </svg>
      ))}
    </div>
  )
}
