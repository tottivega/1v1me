import styles from './MemoryMatch.module.css'

const line = { stroke: '#1b1340', strokeWidth: 5, strokeLinejoin: 'round' } as const

/** The museum after closing time. The middle is kept plain: the case hangs there. */
export function Gallery() {
  return (
    <div className={styles.gallery} aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <rect width="1600" height="900" fill="#1d8f97" />
        {Array.from({ length: 21 }, (_, i) => (
          <rect key={i} x={i * 80 - 40} width="40" height="620" fill="#1a848c" />
        ))}
        {/* Alcove behind the case */}
        <path d="M480 620V250a320 230 0 0 1 640 0v370Z" fill="#f2b84b" {...line} />
        <path d="M512 620V256a288 204 0 0 1 576 0v364Z" fill="#15686f" {...line} />
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
          <path
            key={i}
            d={`M${800 + i * 74 - 20} 620 L800 250 L${800 + i * 74 + 20} 620Z`}
            fill="#1a767e"
          />
        ))}
        {[330, 1270].map((x) => (
          <Column key={x} x={x} />
        ))}
        <Painting x={150} y={210} />
        <Bust x={1430} />
        {/* Skirting and floor */}
        <rect y="600" x="-10" width="1620" height="34" fill="#f2b84b" {...line} />
        <rect y="634" x="-10" width="1620" height="280" fill="#6b3f8f" {...line} />
        {Array.from({ length: 13 }, (_, i) => {
          const x = (i - 6) * 150
          return (
            <path
              key={i}
              d={`M${800 + x} 637h75l${(x + 75) * 0.9 - x * 0.9 + x * 0.9} 263H${800 + x * 1.9}Z`}
              fill="#7a4aa1"
            />
          )
        })}
      </svg>
      <i className={styles.dark} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.lasers}>
        <path d="M-5 30 105 62M-5 78 105 40M-5 55 105 88M20 105 84-5M-5 12 60 105" />
      </svg>
      <i className={styles.alarm} />
    </div>
  )
}

function Column({ x }: { x: number }) {
  return (
    <g>
      <rect x={x - 42} y="70" width="84" height="540" fill="#fbeccb" {...line} />
      <path
        d={`M${x - 18} 100v490M${x + 4} 100v490`}
        stroke="#e2c892"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <rect x={x + 20} y="73" width="20" height="534" fill="#e2c892" />
      <rect x={x - 62} y="40" width="124" height="38" rx="8" fill="#f2b84b" {...line} />
      <rect x={x - 62} y="572" width="124" height="38" rx="8" fill="#f2b84b" {...line} />
    </g>
  )
}

function Painting({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-3)`}>
      <path d="M-30-10 0-60 30-10" fill="none" {...line} />
      <rect x="-86" y="-16" width="172" height="216" rx="6" fill="#f2b84b" {...line} />
      <rect x="-64" y="6" width="128" height="172" fill="#ffd9c2" {...line} />
      <path d="M-62 130q40-50 64-18t60-22v86H-62Z" fill="#e0574a" />
      <circle cx="22" cy="52" r="22" fill="#fff4d6" />
    </g>
  )
}

/** A marble nobody, worth more than the building. */
function Bust({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path
        d="M-58 402c0-40 22-52 40-56v-26c-24-14-32-40-28-68 4-32 26-48 50-46 30 2 46 26 42 56l10 24-12 4c0 22-8 34-24 34v22c22 4 38 20 38 56Z"
        fill="#e9edff"
        {...line}
      />
      <path d="M20 346c22 4 38 20 38 54H24c6-20 4-38-4-54Z" fill="#cbd4fb" />
      <path
        d="M-46 256c-6-44 26-66 58-58 24 6 34 20 34 34-30-10-50 0-58 24-8-12-24-8-20 14Z"
        fill="#cbd4fb"
        {...line}
      />
      <rect x="-72" y="400" width="144" height="26" rx="6" fill="#f2b84b" {...line} />
      <path d="M-58 426H58l8 176H-66Z" fill="#fbeccb" {...line} />
      <path d="M34 429h22l8 170H40Z" fill="#e2c892" />
    </g>
  )
}
