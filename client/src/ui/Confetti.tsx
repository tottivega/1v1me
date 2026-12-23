import type { CSSProperties } from 'react'
import styles from './Confetti.module.css'

const COLORS = ['#ffd22e', '#ffffff', '#2f6bff', '#ff7a1a', '#1fbf6b', '#ff3d5a']

/** Seventy scraps on fixed but uneven paths. Gone under reduced motion. */
export function Confetti() {
  return (
    <div className={styles.confetti} aria-hidden="true">
      {Array.from({ length: 70 }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: `${(i * 61.8) % 100}%`,
              background: COLORS[i % COLORS.length],
              width: 9 + (i % 4) * 3,
              height: 13 + (i % 3) * 5,
              animationDelay: `${((i * 0.37) % 2.6).toFixed(2)}s`,
              animationDuration: `${2.4 + (i % 5) * 0.4}s`,
              '--drift': `${((i * 47) % 160) - 80}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
