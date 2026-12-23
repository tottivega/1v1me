import styles from './DropFour.module.css'

const ink = {
  stroke: '#1b1340',
  strokeWidth: 6,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

/** A sunny meadow, a checked cloth and somebody's lunch. */
export function Picnic() {
  return (
    <div className={styles.picnic} aria-hidden="true">
      <svg viewBox="0 0 1000 300" preserveAspectRatio="none" className={styles.hills}>
        <path d="M0 120Q220 10 480 110T1000 70V300H0Z" fill="#7fd67a" />
        <path d="M0 190Q300 90 620 190T1000 160V300H0Z" fill="#57c46a" />
      </svg>
      <Tree className={styles.treeLeft} />
      <Tree className={styles.treeRight} />
      <svg viewBox="0 0 160 70" className={styles.cloud}>
        <path
          d="M30 62a22 22 0 0 1-2-44 32 32 0 0 1 58-6 26 26 0 0 1 40 14 19 19 0 0 1 4 36Z"
          fill="#fff"
          {...ink}
          strokeWidth="5"
        />
      </svg>
      <div className={styles.cloth} />
      <svg viewBox="0 0 240 150" className={styles.melon}>
        <path d="M10 40h220q-8 98-110 100T10 40Z" fill="#2f9e4f" {...ink} />
        <path d="M26 40h188q-10 78-94 80T26 40Z" fill="#eaffd0" />
        <path d="M38 40h164q-10 66-82 68T38 40Z" fill="#ff5d6c" />
        <path d="M10 40h220" {...ink} />
        <path d="M82 60v9M120 56v9M158 60v9M101 82v8M139 82v8" {...ink} strokeWidth="8" />
      </svg>
    </div>
  )
}

function Tree({ className }: { className: string | undefined }) {
  return (
    <svg viewBox="0 0 220 320" className={className}>
      <path d="M96 200h30l8 120H88Z" fill="#a8683c" {...ink} />
      <path
        d="M58 232a50 50 0 0 1-22-92 52 52 0 0 1 32-84 54 54 0 0 1 96 6 50 50 0 0 1 22 82 48 48 0 0 1-30 88 60 60 0 0 1-98 0Z"
        fill="#2f9e4f"
        {...ink}
      />
      <path
        d="M70 88q16-22 40-20M58 160q8 14 22 16M140 140q18-2 22-18"
        fill="none"
        stroke="#57c46a"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </svg>
  )
}
