import styles from './FastestTyper.module.css'

/** Roof lines of the city, as [x, width, height] on a 1200 x 300 board. */
const BLOCKS = [
  [0, 90, 150],
  [84, 70, 210],
  [150, 110, 120],
  [252, 80, 236],
  [326, 120, 160],
  [440, 74, 200],
  [508, 130, 110],
  [632, 84, 228],
  [710, 100, 150],
  [804, 76, 250],
  [874, 120, 140],
  [988, 80, 206],
  [1062, 140, 130],
] as const

/** Everything that never moves. */
export function Newsroom() {
  return (
    <div className={styles.scenery} aria-hidden="true">
      <div className={styles.window}>
        <i className={styles.moon} />
        <svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice">
          {BLOCKS.map(([x, width, height], i) => (
            <g key={x}>
              <rect
                x={x}
                y={300 - height}
                width={width}
                height={height + 10}
                fill={i % 2 ? '#3d2f86' : '#4a3a9c'}
                stroke="#1b1340"
                strokeWidth="4"
              />
              {Array.from({ length: Math.floor(height / 34) * 3 }, (_, n) =>
                (n * 7 + i * 5) % 4 ? null : (
                  <rect
                    key={n}
                    x={x + 14 + (n % 3) * ((width - 38) / 2)}
                    y={300 - height + 16 + Math.floor(n / 3) * 32}
                    width="11"
                    height="16"
                    fill="#ffd22e"
                  />
                ),
              )}
            </g>
          ))}
        </svg>
        <i className={styles.mullion} />
        <i className={styles.mullion} />
        <i className={styles.mullion} />
      </div>
      <div className={styles.beam} />
      <div className={styles.lamp} />
      <div className={styles.table} />
    </div>
  )
}
