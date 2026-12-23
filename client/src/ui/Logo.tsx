import styles from './Logo.module.css'

/** The ones are drawn: the display face gives them a bar on top and they read as a T. */
const LETTERS = (
  <>
    <path d="M22 34 48 14h20v84H42V45l-12 8Z" fill="var(--blue)" transform="rotate(-6 48 56)" />
    <text x="78" y="92" fontSize="58" fill="#fff">
      v
    </text>
    <path
      d="M116 34 142 14h20v84h-26V45l-12 8Z"
      fill="var(--orange)"
      transform="rotate(6 142 56)"
    />
    <text x="186" y="98" fontSize="104" fill="var(--sun)">
      ME
    </text>
  </>
)

/** Drawn twice: every outline first, then every fill, so letters can touch. */
export function Logo() {
  return (
    <h1 className={styles.logo} aria-label="1v1 ME">
      <svg viewBox="0 0 330 112" aria-hidden="true">
        <g className={styles.ink}>{LETTERS}</g>
        {LETTERS}
      </svg>
    </h1>
  )
}
