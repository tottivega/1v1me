import type { CSSProperties } from 'react'
import { Fighter } from '../../art/Fighter'
import type { Contender } from '../types'
import type { Progress, Stroke } from './useTyping'
import styles from './FastestTyper.module.css'

/** The page both players type. It climbs a line at a time, so the current one never moves. */
export function Paper({
  lines,
  at,
  slips,
  stroke,
  active,
  fresh,
  markers,
}: {
  lines: string[]
  at: Progress
  slips: ReadonlySet<string>
  stroke: Stroke
  /** Someone is typing here, so show the next letter. */
  active: boolean
  fresh: boolean
  markers: { player: Contender; progress: Progress; flip: boolean }[]
}) {
  const current = Math.min(at.line, lines.length - 1)
  return (
    <div className={styles.feed}>
      <div className={styles.paper} style={{ '--at': current } as CSSProperties}>
        {fresh && <p className={styles.start}>Start typing</p>}
        <p className="visually-hidden" role="status">
          {lines[at.line]}
        </p>
        {lines.map((line, row) => {
          const done = row < at.line ? line.length : row === at.line ? at.chars : 0
          return (
            <p
              key={row}
              className={styles.line}
              data-when={row < at.line ? 'done' : row === at.line ? 'now' : 'next'}
              aria-hidden="true"
            >
              {[...line].map((letter, i) => {
                const next = active && row === at.line && i === done
                return (
                  <span
                    // A new element restarts the shake when the same letter goes wrong twice.
                    key={next && !stroke.ok ? `${i}/${stroke.count}` : i}
                    className={next ? styles.next : i < done ? styles.typed : undefined}
                    data-wrong={next && !stroke.ok}
                    data-slip={i < done && slips.has(`${row}:${i}`)}
                    data-space={letter === ' '}
                    // No two hammers strike quite alike.
                    style={
                      i < done
                        ? { transform: `translateY(${((i * 7 + row * 3) % 5) * 0.35 - 0.7}px)` }
                        : undefined
                    }
                  >
                    {letter}
                  </span>
                )
              })}
            </p>
          )
        })}
        {markers.map(({ player, progress, flip }, i) => {
          const row = Math.min(progress.line, lines.length - 1)
          const chars = progress.line >= lines.length ? lines[row]!.length : progress.chars
          return (
            <div
              key={player.id}
              className={styles.marker}
              data-second={i === 1}
              style={
                { '--row': row, '--chars': chars, '--c': `var(--${player.side})` } as CSSProperties
              }
              aria-hidden="true"
            >
              <i className={styles.trail} />
              <span className={styles.head}>
                <Fighter id={player.fighter} side={player.side} mood="focus" flip={flip} />
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
