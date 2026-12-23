import { useEffect } from 'react'
import { gameInfo } from '@shared/catalog'
import type { RoomView } from '@shared/protocol'
import { Fighter } from '../art/Fighter'
import { sfx } from '../lib/sound'
import { useSeconds } from '../lib/useCountdown'
import { useStore } from '../store'
import { Button } from '../ui/Button'
import { corners, moodAfter, sideOf } from './sides'
import styles from './RoundEnd.module.css'

/** A band across the finished stage: who took it, and the score. */
export function RoundEnd({ room }: { room: RoomView }) {
  const { me, send, roomCountdown } = useStore()
  const seconds = useSeconds(roomCountdown)
  const match = room.match!
  const { winnerId, game } = match.history.at(-1)!
  const [left, right] = corners(room, me)
  const winner = room.players.find((p) => p.id === winnerId)
  const matchPoint = room.players.some((p) => match.scores[p.id] === match.winsNeeded)

  useEffect(() => {
    if (winnerId === null) sfx.draw()
    else if (me && winnerId !== me) sfx.roundLose()
    else sfx.roundWin()
  }, [winnerId, me])

  if (!right) return null
  const voted = me !== null && match.nextVotes.includes(me)
  const title = !winner
    ? 'Dead even'
    : winner.id === me
      ? 'You take the round'
      : `${winner.nickname} takes the round`
  return (
    <div className={styles.veil}>
      <section
        className={styles.band}
        style={{ background: winner ? `var(--${sideOf(room, winner.id)})` : 'var(--ink-soft)' }}
      >
        <div className={styles.inner}>
          <div className={styles.fighter}>
            <Fighter
              id={left.fighter}
              side={sideOf(room, left.id)}
              mood={moodAfter(winnerId, left.id)}
            />
          </div>
          <div className={styles.text}>
            <h1 role="status">{title}</h1>
            <p className={styles.score} aria-label="Score">
              <span className={winnerId === left.id ? styles.bump : ''}>
                {match.scores[left.id]}
              </span>
              <i />
              <span className={winnerId === right.id ? styles.bump : ''}>
                {match.scores[right.id]}
              </span>
            </p>
            {!winner && <p>Nobody scores for {gameInfo(game).name}.</p>}
          </div>
          <div className={styles.fighter}>
            <Fighter
              id={right.fighter}
              side={sideOf(room, right.id)}
              mood={moodAfter(winnerId, right.id)}
              flip
            />
          </div>
        </div>
      </section>
      {!matchPoint && (
        <div className={styles.next}>
          {me ? (
            <Button
              look="primary"
              size="big"
              disabled={voted}
              onClick={() => send({ type: 'next' })}
            >
              {voted ? `Waiting for ${(left.id === me ? right : left).nickname}` : 'Next round'}
            </Button>
          ) : null}
          <p>Starts in {seconds ?? 0}</p>
        </div>
      )}
    </div>
  )
}
