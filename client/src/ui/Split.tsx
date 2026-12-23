import type { CSSProperties, ReactNode } from 'react'
import type { Side } from '../art/Fighter'
import styles from './Split.module.css'

/**
 * The signature backdrop: two corners meeting on a diagonal. Side by side on
 * wide screens, one above the other on tall ones.
 */
export function Split({
  left = 'blue',
  children,
  className = '',
}: {
  left?: Side
  children: ReactNode
  className?: string
}) {
  const right: Side = left === 'blue' ? 'orange' : 'blue'
  return (
    <div
      className={`${styles.split} ${className}`}
      style={
        {
          '--left': `var(--${left})`,
          '--left-deep': `var(--${left}-deep)`,
          '--right': `var(--${right})`,
          '--right-deep': `var(--${right}-deep)`,
        } as CSSProperties
      }
    >
      <div className={styles.first} />
      <div className={styles.second} />
      {children}
    </div>
  )
}
