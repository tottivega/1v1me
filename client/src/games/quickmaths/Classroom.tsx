import styles from './QuickMaths.module.css'

const ink = { stroke: '#1b1340', strokeWidth: 5, strokeLinejoin: 'round' } as const

/** Everything that never moves. */
export function Classroom() {
  return (
    <div className={styles.scenery} aria-hidden="true">
      <div className={styles.panelling} />
      <div className={styles.floor} />
      <svg viewBox="0 0 170 220" className={styles.window}>
        <path d="M6 6h158v200H6Z" fill="#9be4ff" {...ink} />
        <circle cx="118" cy="56" r="22" fill="#ffd22e" />
        <path d="M6 150c40-34 70-20 96-4s46 8 62-6v66H6Z" fill="#5cc873" {...ink} />
        <path d="M18 92a13 13 0 0 1 4-26 20 20 0 0 1 36-2 14 14 0 0 1 4 28Z" fill="#fff" />
        <path d="M85 6v200M6 106h158" fill="none" stroke="#1b1340" strokeWidth="18" />
        <path d="M85 6v200M6 106h158" fill="none" stroke="#fff4dc" strokeWidth="8" />
        <path d="M6 6h158v200H6Z" fill="none" stroke="#1b1340" strokeWidth="18" />
        <path d="M6 6h158v200H6Z" fill="none" stroke="#fff4dc" strokeWidth="8" />
        <path d="M-4 204h178v14H-4Z" fill="#fff4dc" {...ink} />
      </svg>
      <svg viewBox="0 0 150 200" className={styles.poster}>
        <path d="M6 10h138v180H6Z" fill="#fff" {...ink} />
        <path d="M22 62 48 20l26 42Z" fill="#ff5d7a" {...ink} />
        <circle cx="106" cy="42" r="21" fill="#3f8cff" {...ink} />
        <path d="M26 86h42v40H26Z" fill="#ffd22e" {...ink} />
        <path d="m106 82 24 18-9 28H91l-9-28Z" fill="#9b6bff" {...ink} />
        <path d="M24 150h102M24 168h66" fill="none" {...ink} strokeLinecap="round" />
        <circle cx="75" cy="10" r="6" fill="#ff5d7a" {...ink} strokeWidth="4" />
      </svg>
    </div>
  )
}

/** Eats specks out of whatever it is put on, like chalk on a rough board. */
export function ChalkFilter() {
  return (
    <svg width="0" height="0" className={styles.defs} aria-hidden="true">
      <filter id="quickmaths-chalk" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.42" numOctaves="2" seed="4" />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4 3.15" result="grain" />
        <feComposite in="SourceGraphic" in2="grain" operator="in" />
      </filter>
    </svg>
  )
}
