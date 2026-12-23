import type { ReactNode } from 'react'
import styles from './Notice.module.css'

/** A whole-page message: what happened, and what to do about it. */
export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.notice}>
      <h1>{title}</h1>
      {children}
    </main>
  )
}
