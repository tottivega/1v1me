import { Fighter } from '../../art/Fighter'
import type { Contender } from '../types'
import { PressHat } from './Reporter'
import styles from './FastestTyper.module.css'

/** The ending: tomorrow's front page, straight from the press. */
export function Newspaper({
  winner,
  loser,
  mine,
}: {
  winner: Contender | null
  loser: Contender
  mine: boolean
}) {
  return (
    <div className={styles.extra}>
      <div className={styles.front} role="status">
        <p className={styles.masthead}>The Daily Duel</p>
        <p className={styles.headline}>
          {winner === null
            ? 'No winner tonight'
            : mine
              ? 'You type like lightning'
              : `${winner.nickname} types like lightning`}
        </p>
        <div className={styles.story} aria-hidden="true">
          <Columns />
          <div
            className={styles.photo}
            style={{ background: winner ? `var(--${winner.side}-pale)` : 'var(--mist)' }}
          >
            {winner && (
              <>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path d="M64-4 26 54h22L34 104l44-62H54L74-4Z" fill="var(--sun)" />
                </svg>
                <div>
                  <Fighter id={winner.fighter} side={winner.side} mood="happy" />
                  <PressHat player={winner} />
                </div>
              </>
            )}
          </div>
          <Columns />
        </div>
        {winner && <p className={styles.caption}>{loser.nickname} asks for a rematch</p>}
      </div>
    </div>
  )
}

const Columns = () => (
  <span className={styles.columns}>
    <i />
    <i />
    <i />
    <i />
    <i />
    <i />
  </span>
)
