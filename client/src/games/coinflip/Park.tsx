import styles from './CoinFlip.module.css'

const INK = '#1b1340'
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round' } as const

/** Sky, then town and trees. Each layer slides by its own amount as the camera tilts. */
export function Backdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice" className={styles.sky}>
        <rect width="1600" height="900" fill="#7ad5ff" />
        <g fill="#8fdeff">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M800 420 700-900h200Z" transform={`rotate(${i * 30 + 8} 800 420)`} />
          ))}
        </g>
        {CLOUDS.map(([x, y, k], i) => (
          <path
            key={i}
            d="M30 62a22 22 0 0 1-2-44 32 32 0 0 1 58-6 26 26 0 0 1 40 14 19 19 0 0 1 4 36Z"
            transform={`translate(${x} ${y}) scale(${k})`}
            fill="#fff"
            stroke={INK}
            strokeWidth={5 / k}
            strokeLinejoin="round"
          />
        ))}
      </svg>
      <svg viewBox="0 0 1600 700" preserveAspectRatio="xMidYMin slice" className={styles.town}>
        <g>
          {HOUSES.map(([x, w, h, wall, roof], i) => (
            <g key={i}>
              <rect x={x} y={190 - h} width={w} height={h + 80} fill={wall} {...line} />
              <path
                d={`M${x - 12} ${192 - h} ${x + w / 2} ${130 - h}l${w / 2 + 12} 62Z`}
                fill={roof}
                {...line}
              />
              <g fill="#fff4c9" stroke={INK} strokeWidth="4">
                <rect x={x + w * 0.2} y={210 - h} width={w * 0.2} height="30" rx="3" />
                <rect x={x + w * 0.6} y={210 - h} width={w * 0.2} height="30" rx="3" />
              </g>
            </g>
          ))}
        </g>
        <path
          d="M-10 210c160-70 330-60 480-20s240 40 380 4 300-60 460-20 210 40 300 10v520H-10Z"
          fill="#7ad163"
          {...line}
        />
        {TREES.map(([x, y, k, tone], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
            <path d="M-10 0h20l4 74h-28Z" fill="#a8683c" {...line} />
            <path
              d="M-58 6a34 34 0 0 1-6-60 40 40 0 0 1 36-54 44 44 0 0 1 66 4 38 38 0 0 1 28 52 32 32 0 0 1-10 58Z"
              fill={tone}
              {...line}
            />
            <path
              d="M-44-40a26 26 0 0 1 24-38"
              fill="none"
              stroke="#fff"
              strokeWidth="8"
              strokeLinecap="round"
              opacity=".5"
            />
          </g>
        ))}
        <path d="M-10 330c260-60 520-50 810-50s560-10 810 50v380H-10Z" fill="#57c46a" {...line} />
      </svg>
    </div>
  )
}

const CLOUDS = [
  [110, 200, 1.7],
  [395, 60, 1.1],
  [900, 262, 1.1],
  [1290, 170, 1.9],
  [590, 236, 0.95],
] as const
const HOUSES = [
  [60, 120, 90, '#ffd9a8', '#ff7a6b'],
  [200, 100, 130, '#ffc2d1', '#7a6bd8'],
  [590, 96, 96, '#fff0c9', '#ff9d4d'],
  [700, 110, 116, '#c9e4ff', '#ff6b81'],
  [826, 90, 100, '#ffd9a8', '#5fb5a5'],
  [1230, 120, 120, '#ffc2d1', '#ff9d4d'],
  [1372, 104, 80, '#c9e4ff', '#7a6bd8'],
] as const
const TREES = [
  [40, 230, 1.3, '#3aa355'],
  [350, 190, 0.95, '#48b85f'],
  [500, 214, 1.15, '#3aa355'],
  [1010, 200, 1, '#48b85f'],
  [1140, 190, 1.25, '#3aa355'],
  [1540, 220, 1.4, '#48b85f'],
] as const

/** Round paving, centered on the spot where the coin comes down. */
export function Plaza() {
  return (
    <svg viewBox="-800 -260 1600 520" className={styles.plaza} aria-hidden="true">
      <ellipse cy="18" rx="780" ry="236" fill={INK} />
      <ellipse rx="780" ry="236" fill="#ffe2b0" {...line} strokeWidth="7" />
      <g clipPath="url(#coinflip-paving)">
        <clipPath id="coinflip-paving">
          <ellipse rx="776" ry="232" />
        </clipPath>
        {Array.from({ length: 12 }, (_, i) => {
          const at = (deg: number) => {
            const a = (deg * Math.PI) / 180
            return `${Math.cos(a) * 900} ${Math.sin(a) * 272}`
          }
          return <path key={i} d={`M0 0L${at(i * 30)} L${at(i * 30 + 15)}Z`} fill="#ffd08a" />
        })}
      </g>
      <ellipse rx="430" ry="130" fill="#ff9d7a" {...line} strokeWidth="6" />
      <ellipse rx="372" ry="112" fill="#ffc4a3" {...line} strokeWidth="6" />
    </svg>
  )
}

const FLOWERS = ['#ff5a6e', '#ffd22e', '#fff', '#ff8ac6'] as const

/** Hedges and flowers right in front of the camera. */
export function FlowerBeds() {
  return (
    <svg
      viewBox="0 0 1600 140"
      preserveAspectRatio="xMidYMax slice"
      className={styles.beds}
      aria-hidden="true"
    >
      <path
        d={`M-40 160V70${Array.from({ length: 21 }, () => 'q12-44 50-40t34 40').join('')}V160Z`}
        fill="#2f9150"
        {...line}
      />
      {Array.from({ length: 34 }, (_, i) => {
        const x = 14 + i * 48
        const y = 74 + ((i * 31) % 38)
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {[0, 72, 144, 216, 288].map((turn) => (
              <circle
                key={turn}
                cy="-9"
                r="7.5"
                fill={FLOWERS[i % 4]}
                stroke={INK}
                strokeWidth="3"
                transform={`rotate(${turn})`}
              />
            ))}
            <circle r="6" fill={i % 4 === 1 ? '#ff9d4d' : '#ffd22e'} stroke={INK} strokeWidth="3" />
          </g>
        )
      })}
    </svg>
  )
}
