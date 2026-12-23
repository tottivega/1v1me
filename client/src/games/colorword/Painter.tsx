import type { ColorWordView } from '@shared/games/colorword'
import { Fighter, type Mood, type Side } from '../../art/Fighter'
import { moodAfter } from '../../match/sides'
import type { Contender, StageProps } from '../types'
import { SplatShape } from './Splats'
import styles from './ColorWord.module.css'

const ink = { stroke: '#1b1340', strokeWidth: 6, strokeLinejoin: 'round' } as const

export function Painter({
  player,
  place,
  solved,
  behindBy,
  splat,
  result,
  drenchedIn,
}: {
  player: Contender
  place: 'left' | 'right'
  solved: number
  behindBy: number
  /** Paint in the face, after a wrong pick. */
  splat: string | null
  result: StageProps<ColorWordView>['result']
  /** The winner's colour, all over the loser. */
  drenchedIn: Side | null
}) {
  const mood: Mood = result
    ? moodAfter(result.winnerId, player.id)
    : splat
      ? 'hurt'
      : behindBy > 1
        ? 'worried'
        : 'focus'
  return (
    <div className={styles.painter} data-place={place} data-mood={mood}>
      <div className={styles.bob} key={solved}>
        <Fighter
          id={player.fighter}
          side={player.side}
          mood={mood}
          look={{ x: 0.7, y: -0.2 }}
          flip={place === 'right'}
        />
        <Beret player={player} />
        {splat && (
          <div className={styles.face}>
            <SplatShape shape={1} fill={splat} />
          </div>
        )}
        {drenchedIn && <Drenched side={drenchedIn} />}
      </div>
    </div>
  )
}

export function Beret({ player: { side, fighter } }: { player: Contender }) {
  return (
    <svg viewBox="0 0 200 200" className={styles.beret} data-fighter={fighter} aria-hidden="true">
      <path d="M92 8c-2-10 2-16 10-20" fill="none" {...ink} strokeWidth="9" strokeLinecap="round" />
      <path
        d="M44 52C14 44 20 14 62 6c50-10 104 4 108 30 2 14-14 20-30 20-34-8-66-10-96-4Z"
        fill={`var(--${side})`}
        {...ink}
      />
      <path
        d="M168 30c6 16-10 24-28 23-20-5-40-7-58-7 36-2 66-4 86-16Z"
        fill={`var(--${side}-deep)`}
      />
      <path
        d="M48 24c6-6 14-9 24-11"
        stroke="#fff"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** A bucket's worth, running down from the top of the head. */
function Drenched({ side }: { side: Side }) {
  return (
    <svg viewBox="0 0 200 200" className={styles.drench} aria-hidden="true">
      <path
        d="M22 70C16 14 60-14 104-12c50 0 84 30 76 82 0 14-3 40-11 40s-9-14-10-24-14-10-15 0c0 12 0 26-10 26s-8-24-10-32-13-8-14 2c-1 20 0 62-12 62S86 104 84 90s-13-10-14 0-1 22-10 22-8-14-10-24-12-6-12 6c0 16-2 30-9 30S23 92 22 70Z"
        fill={`var(--${side})`}
        {...ink}
      />
      <path
        d="M50 40c6-14 18-24 34-28"
        stroke="#fff"
        strokeWidth="9"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}
