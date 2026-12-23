import { useEffect } from 'react'
import { gameInfo } from '@shared/catalog'
import type { RoomView } from '@shared/protocol'
import { Fighter } from '../art/Fighter'
import { GameIcon } from '../art/GameIcon'
import { preloadStage } from '../games'
import { sfx } from '../lib/sound'
import { useSeconds } from '../lib/useCountdown'
import { useStore } from '../store'
import { Split } from '../ui/Split'
import { corners, sideOf } from './sides'
import styles from './Intro.module.css'

/** Teaches the next game in one line while both fighters square up. */
export function Intro({ room }: { room: RoomView }) {
  const me = useStore((s) => s.me)
  const seconds = useSeconds(useStore((s) => s.roomCountdown))
  const [left, right] = corners(room, me)
  const match = room.match!
  const game = match.game!
  const info = gameInfo(game)

  useEffect(() => preloadStage(game), [game])
  useEffect(() => sfx.whoosh(), [match.round])
  useEffect(() => {
    if (seconds !== null && seconds > 0 && seconds <= 3) sfx.tick()
  }, [seconds])

  const decider =
    room.players.every((p) => match.scores[p.id] === match.winsNeeded - 1) && match.winsNeeded > 1
  return (
    <Split left={sideOf(room, left.id)} className={styles.intro}>
      <div className={`${styles.fighter} ${styles.left}`}>
        <Fighter id={left.fighter} side={sideOf(room, left.id)} mood="focus" />
      </div>
      {right && (
        <div className={`${styles.fighter} ${styles.right}`}>
          <Fighter id={right.fighter} side={sideOf(room, right.id)} mood="focus" flip />
        </div>
      )}
      <div className={styles.card}>
        <GameIcon id={game} className={styles.icon} />
        <p className={styles.round}>
          {decider ? 'Last round, winner takes it' : `Round ${match.round}`}
        </p>
        <h1>{info.name}</h1>
        <p className={styles.howTo}>{info.howTo}</p>
        <div className={styles.count} aria-live="polite">
          {seconds !== null && seconds > 0 && seconds <= 3 && <span key={seconds}>{seconds}</span>}
        </div>
      </div>
    </Split>
  )
}
