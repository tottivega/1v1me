import { Fighter } from '../../art/Fighter'
import type { Contender } from '../types'
import { Beret } from './Painter'
import styles from './ColorWord.module.css'

/** The ending: the canvas turns out to be a portrait of whoever won. */
export function Portrait({
  winner,
  mine,
  pair,
  level,
}: {
  winner: Contender | null
  mine: boolean
  pair: [Contender, Contender]
  /** Same score, so the winner was the one who reached it first. */
  level: boolean
}) {
  const plaque = !winner
    ? 'Dead even'
    : level
      ? `Level, but ${mine ? 'you were' : `${winner.nickname} was`} faster`
      : mine
        ? 'You are a masterpiece'
        : `${winner.nickname} is a masterpiece`
  const sitters = winner ? [winner] : pair
  return (
    <div className={styles.portrait}>
      <div
        className={styles.painting}
        style={{ background: winner ? `var(--${winner.side}-pale)` : '#fff' }}
      >
        <svg viewBox="0 0 200 200" className={styles.rays} aria-hidden="true">
          <g fill="#fff">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} transform={`rotate(${i * 30} 100 100)`} d="M100 100 78-140h44Z" />
            ))}
          </g>
        </svg>
        {sitters.map((sitter) => (
          <div key={sitter.id} className={styles.sitter}>
            <Fighter
              id={sitter.fighter}
              side={sitter.side}
              mood={winner ? 'happy' : 'worried'}
              flip={!winner && sitter === pair[1]}
            />
            <Beret player={sitter} />
          </div>
        ))}
      </div>
      <p className={styles.plaque}>{plaque}</p>
    </div>
  )
}
