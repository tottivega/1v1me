import styles from './Stadium.module.css'

/** Heads in the stand. Only the eyes are left once the lights go. */
const ROWS = [0, 1, 2, 3]
const CROWD = ROWS.flatMap((row) =>
  Array.from({ length: 26 }, (_, i) => ({
    x: i * 64 + (row % 2) * 32 - 20 + ((i * 7 + row * 5) % 9) - 4,
    y: 96 + row * 58 + ((i * 5 + row * 3) % 7) * 3,
    tone: (i * 3 + row * 7) % 5,
    awake: (i * 5 + row * 11) % 4 !== 0,
    delay: ((i * 13 + row * 29) % 40) / 10,
  })),
)
const TONES = ['#f7a072', '#f6d186', '#7fd0b4', '#e8776b', '#cfe8c9']

export function Stadium({ dark }: { dark: boolean }) {
  return (
    <div className={styles.stadium} data-dark={dark} aria-hidden="true">
      <svg viewBox="0 0 1600 340" preserveAspectRatio="xMidYMax slice" className={styles.stand}>
        <path d="M0 60h1600v290H0Z" className={styles.bank} />
        {ROWS.map((row) => (
          <path key={row} d={`M0 ${122 + row * 58}h1600`} className={styles.step} />
        ))}
        {CROWD.map(({ x, y, tone, awake, delay }, i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path
              d="M-22 40c0-16 8-22 22-22s22 6 22 22M-15 4a15 16 0 0 1 30 0 15 16 0 0 1-30 0"
              className={styles.fan}
              style={{ fill: dark ? undefined : TONES[tone] }}
            />
            {awake && (
              <g className={styles.eyes} style={{ animationDelay: `-${delay}s` }}>
                <circle cx="-5" cy="3" r="4" />
                <circle cx="6" cy="3" r="4" />
              </g>
            )}
          </g>
        ))}
      </svg>
      <Lights className={styles.west!} />
      <Lights className={styles.east!} />
      <div className={styles.track}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 0H100V9H0Z" className={styles.grass} />
          <path
            d="M30 9 -10 100h14L34 9ZM43 9 26 100h9L45 9ZM55 9l10 91h9L57 9ZM66 9l30 91h14L70 9Z"
            className={styles.lane}
          />
        </svg>
      </div>
    </div>
  )
}

function Lights({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 200 420" className={`${styles.lights} ${className}`}>
      <path d="M100 100-260 700H460Z" className={styles.beam} />
      <path d="M92 96h16v330H92Z" className={styles.pole} />
      <rect x="14" y="10" width="172" height="100" rx="12" className={styles.rig} />
      {[48, 100, 152].flatMap((x) =>
        [36, 84].map((y) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="17" className={styles.lamp} />
        )),
      )}
    </svg>
  )
}
