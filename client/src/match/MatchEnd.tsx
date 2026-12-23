import { useEffect, useState } from 'react'
import { gameInfo } from '@shared/catalog'
import type { RoomView } from '@shared/protocol'
import { Fighter } from '../art/Fighter'
import { GameIcon } from '../art/GameIcon'
import { shareResult } from '../lib/share'
import { sfx } from '../lib/sound'
import { useStore } from '../store'
import { Button } from '../ui/Button'
import { Confetti } from '../ui/Confetti'
import { corners, sideOf } from './sides'
import styles from './MatchEnd.module.css'

export function MatchEnd({ room, onLeave }: { room: RoomView; onLeave: () => void }) {
  const { me, role, send } = useStore()
  const match = room.match!
  const [left, right] = corners(room, me)
  const winner = room.players.find((p) => p.id === match.winnerId)
  const loser = room.players.find((p) => p.id !== match.winnerId)
  const iWon = me !== null && match.winnerId === me
  const [shared, setShared] = useState<'copied' | 'failed' | null>(null)

  useEffect(() => {
    if (!match.winnerId) sfx.draw()
    else if (me === null || iWon) sfx.matchWin()
    else sfx.matchLose()
  }, [me, iWon, match.winnerId])

  if (!right) return null
  const title = !winner ? 'Nobody wins' : winner.id === me ? 'You win' : `${winner.nickname} wins`
  const self = room.players.find((p) => p.id === me)
  const other = left.id === me ? right : left
  const share = async () => {
    const outcome = await shareResult(room, left, right)
    setShared(outcome === 'copied' ? 'copied' : outcome === 'failed' ? 'failed' : null)
  }

  return (
    <main
      className={styles.end}
      style={
        { '--corner': winner ? `var(--${sideOf(room, winner.id)})` : 'var(--ink-soft)' } as object
      }
    >
      {winner && (me === null || iWon) && <Confetti />}
      <div className={styles.podium}>
        {winner && (
          <div className={styles.winner}>
            <Fighter
              id={winner.fighter}
              side={sideOf(room, winner.id)}
              mood="happy"
              flip={winner.id === right.id}
            />
          </div>
        )}
        {winner && loser && (
          <div className={styles.loser}>
            <Fighter
              id={loser.fighter}
              side={sideOf(room, loser.id)}
              mood="hurt"
              flip={loser.id === right.id}
            />
          </div>
        )}
        {!winner &&
          [left, right].map((player) => (
            <div key={player.id} className={styles.level}>
              <Fighter
                id={player.fighter}
                side={sideOf(room, player.id)}
                mood="worried"
                flip={player === right}
              />
            </div>
          ))}
      </div>

      <section className={styles.sheet}>
        <h1>{title}</h1>
        {match.ending === 'forfeit' && <p>{loser?.nickname} left the match.</p>}
        {!winner && <p>Too many draws in a row to separate you.</p>}
        <p className={styles.score}>
          <span>{left.nickname}</span>
          <strong>
            {match.scores[left.id]} <i>to</i> {match.scores[right.id]}
          </strong>
          <span>{right.nickname}</span>
        </p>
        {match.history.length > 0 && (
          <ol className={styles.rounds}>
            {match.history.map((round, i) => {
              const by = room.players.find((p) => p.id === round.winnerId)
              const label = `${gameInfo(round.game).name}: ${by ? by.nickname : 'draw'}`
              return (
                <li key={i} title={label}>
                  <GameIcon id={round.game} />
                  <b
                    style={{
                      background: by ? `var(--${sideOf(room, by.id)})` : 'var(--mist-deep)',
                    }}
                  />
                  <span className="visually-hidden">{label}</span>
                </li>
              )
            })}
          </ol>
        )}
        <div className={styles.actions}>
          {role !== 'spectator' && (
            <Button
              look="primary"
              size="big"
              disabled={self?.rematch}
              onClick={() => send({ type: 'rematch' })}
            >
              {self?.rematch
                ? `Waiting for ${other.nickname}`
                : match.ending === 'forfeit'
                  ? 'Back to the lobby'
                  : 'Rematch'}
            </Button>
          )}
          <div className={styles.minor}>
            {role !== 'practice' && (
              <Button onClick={() => void share()}>
                {shared === 'copied' ? 'Copied' : 'Share result'}
              </Button>
            )}
            <Button onClick={onLeave}>Leave</Button>
          </div>
        </div>
        <p role="status" className={styles.note}>
          {shared === 'failed'
            ? 'Your browser blocked sharing. Take a screenshot instead.'
            : role === 'player' && other.rematch && !self?.rematch
              ? `${other.nickname} wants a rematch.`
              : ''}
        </p>
      </section>
    </main>
  )
}
