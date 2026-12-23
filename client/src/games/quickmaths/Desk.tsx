import type { QuickMathsView } from '@shared/games/quickmaths'
import { Fighter, type Mood } from '../../art/Fighter'
import { moodAfter } from '../../match/sides'
import type { Contender, StageProps } from '../types'
import styles from './QuickMaths.module.css'

/** Stars that fit on the front of a desk. More than anyone earns in a round. */
const MAX_STARS = 20

/** A pupil at a desk that collects a gold star per solved sum. */
export function Desk({
  player,
  place,
  solved,
  behindBy,
  frozen,
  result,
}: {
  player: Contender
  place: 'left' | 'right'
  solved: number
  behindBy: number
  frozen: boolean
  result: StageProps<QuickMathsView>['result']
}) {
  const mood: Mood = result
    ? moodAfter(result.winnerId, player.id)
    : frozen
      ? 'hurt'
      : behindBy > 1
        ? 'worried'
        : 'focus'
  const won = result?.winnerId === player.id
  const lost = !!result && result.winnerId !== null && !won
  return (
    <div className={styles.seat} data-place={place} data-won={won} data-lost={lost}>
      <div className={styles.pupil}>
        <div className={styles.chair} />
        <div className={styles.bounce} data-fighter={player.fighter} key={solved}>
          <Fighter
            id={player.fighter}
            side={player.side}
            mood={mood}
            look={{ x: 0.5, y: frozen ? 0 : -0.35 }}
            flip={place === 'right'}
          />
          {won && <Mortarboard side={player.side} />}
          {lost && <Dunce />}
        </div>
        {frozen && <IceBlock />}
      </div>
      <div className={styles.desk}>
        <div className={styles.top}>
          <i className={styles.pencil} />
        </div>
        <div className={styles.front}>
          <span className={styles.count} key={`count${solved}`}>
            {solved}
          </span>
          <span className={styles.stars} data-many={solved > 10} aria-hidden="true">
            {Array.from({ length: Math.min(solved, MAX_STARS) }, (_, i) => (
              <Star key={i} tilt={((i * 47) % 30) - 15} />
            ))}
          </span>
        </div>
        <i className={styles.leg} />
        <i className={styles.leg} />
      </div>
    </div>
  )
}

function Star({ tilt }: { tilt: number }) {
  return (
    <svg viewBox="0 0 40 40" className={styles.star} style={{ rotate: `${tilt}deg` }}>
      <path
        d="m20 3 5.2 10.8 11.8 1.6-8.6 8.2 2.1 11.8L20 29.7 9.5 35.4l2.1-11.8L3 15.4l11.8-1.6Z"
        fill="#ffd22e"
        stroke="#1b1340"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const ink = { stroke: '#1b1340', strokeWidth: 6, strokeLinejoin: 'round' } as const

function Mortarboard({ side }: { side: Contender['side'] }) {
  return (
    <svg viewBox="0 0 200 200" className={styles.hat} aria-hidden="true">
      <path d="M58 26v26c24 14 60 14 84 0V26Z" fill={`var(--${side}-deep)`} {...ink} />
      <path d="m100-14 82 32-82 32-82-32Z" fill={`var(--${side})`} {...ink} />
      <path d="M100 18 34 30v32" fill="none" {...ink} stroke="#1b1340" strokeWidth="11" />
      <path d="M100 18 34 30v32" fill="none" stroke="#ffd22e" strokeWidth="5" />
      <path d="M26 60h16l3 24H23Z" fill="#ffd22e" {...ink} strokeWidth="5" />
    </svg>
  )
}

function Dunce() {
  return (
    <svg viewBox="0 0 200 200" className={styles.hat} aria-hidden="true">
      <path d="M100-52 146 50c-26 14-66 14-92 0Z" fill="#fff" {...ink} />
      <path d="M100-52 146 50c-8 4-18 7-28 9Z" fill="#cbd4fb" />
      <path d="M100-52 146 50c-26 14-66 14-92 0Z" fill="none" {...ink} />
      <path d="M118 20c-6-8-28-6-28 8s22 14 28 6" fill="none" {...ink} strokeWidth="7" />
    </svg>
  )
}

function IceBlock() {
  return (
    <svg viewBox="0 0 200 200" className={styles.block} aria-hidden="true">
      <path
        d="M22 200V24L40 6h122l18 20v174Z"
        fill="#a9e6ff"
        fillOpacity=".72"
        {...ink}
        strokeWidth="7"
      />
      <path d="M22 26h158L162 6H40Z" fill="#e9faff" {...ink} strokeWidth="5" />
      <path d="M44 48h16v78H44ZM70 48h9v40h-9ZM146 150h12v30h-12Z" fill="#fff" />
    </svg>
  )
}
