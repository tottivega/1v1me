import type { CSSProperties } from 'react'
import type { TyperView } from '@shared/games/fastesttyper'
import { Fighter, type Mood } from '../../art/Fighter'
import { moodAfter } from '../../match/sides'
import type { Contender, StageProps } from '../types'
import type { Progress } from './useTyping'
import styles from './FastestTyper.module.css'

const ink = { stroke: '#1b1340', strokeWidth: 6, strokeLinejoin: 'round' } as const

export function Reporter({
  player,
  place,
  lines,
  progress,
  behind,
  share,
  result,
}: {
  player: Contender
  place: 'left' | 'right'
  lines: string[]
  progress: Progress
  behind: boolean
  /** How much of the page is typed, from 0 to 1. */
  share: number
  result: StageProps<TyperView>['result']
}) {
  const mood: Mood = result ? moodAfter(result.winnerId, player.id) : behind ? 'worried' : 'focus'
  return (
    <div className={styles.reporter} data-place={place} data-mood={mood}>
      <div className={styles.portrait}>
        <Fighter
          id={player.fighter}
          side={player.side}
          mood={mood}
          look={{ x: 0.7, y: 0.2 }}
          flip={place === 'right'}
        />
        <PressHat player={player} />
        {mood === 'hurt' && result && <Crumple />}
      </div>
      <div
        className={styles.sheets}
        role="img"
        aria-label={`${player.nickname}: ${Math.round(share * 100)}% typed`}
      >
        {lines.map((line, i) => {
          const part =
            i < progress.line ? 1 : i === progress.line ? progress.chars / line.length : 0
          return (
            <i key={i} data-done={part === 1}>
              <b
                style={
                  {
                    background: `var(--${player.side})`,
                    transform: `scaleY(${part})`,
                  } as CSSProperties
                }
              />
            </i>
          )
        })}
      </div>
    </div>
  )
}

export function PressHat({ player: { side, fighter } }: { player: Contender }) {
  return (
    <svg viewBox="0 0 200 200" className={styles.hat} data-fighter={fighter} aria-hidden="true">
      <path
        d="M50 40C48 8 58-24 80-24c10 0 12 6 22 6s14-8 24-6c20 2 28 34 26 64Z"
        fill="#c9a77c"
        {...ink}
      />
      <path d="M49 18h104l-1 24H50Z" fill={`var(--${side})`} {...ink} />
      <path
        d="M22 42c-8-2-8-12 2-12 20 10 132 10 152 0 10 0 10 10 2 14-34 18-122 18-156-2Z"
        fill="#c9a77c"
        {...ink}
      />
      <g transform="rotate(9 140 6)">
        <path d="M112-10h50v30h-50Z" fill="#fff" {...ink} strokeWidth="5" />
        <path d="M121 0h32M121 10h20" {...ink} strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  )
}

/** The loser's page, back to sender. */
function Crumple() {
  return (
    <svg viewBox="0 0 100 100" className={styles.crumple} aria-hidden="true">
      <path
        d="M22 30 44 10l24 6 20 20-2 26-16 22-30 6-24-16-6-24Z"
        fill="#fffdf4"
        stroke="#1b1340"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="m44 10 4 24 38 28M48 34 16 74M48 34l22 50M22 30l26 4 20-18"
        fill="none"
        stroke="#b9b0d6"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
