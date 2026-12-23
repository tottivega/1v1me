import type { RoomView } from '@shared/protocol'
import { useSeconds } from '../lib/useCountdown'
import { useStore } from '../store'
import { Hud } from './Hud'
import { Intro } from './Intro'
import { Playing } from './Playing'
import { RoundEnd } from './RoundEnd'
import styles from './MatchView.module.css'

/** Everything between the lobby and the final result. */
export function MatchView({ room, onLeave }: { room: RoomView; onLeave: () => void }) {
  return (
    <div className={styles.match}>
      <Hud room={room} onLeave={onLeave} />
      <main className={styles.stage}>
        {room.phase === 'intro' ? (
          <Intro key={room.match!.round} room={room} />
        ) : (
          <Playing room={room} />
        )}
        {room.phase === 'round_end' && <RoundEnd room={room} />}
        <Waiting room={room} />
      </main>
    </div>
  )
}

/** The match is frozen until someone comes back or runs out of time. */
export function Waiting({ room }: { room: RoomView }) {
  const seconds = useSeconds(
    useStore((s) => s.waitingCountdown),
    true,
  )
  const offline = useStore((s) => s.status === 'offline')
  if (offline) {
    return (
      <div className={styles.waiting} role="status">
        <h2>You lost connection</h2>
        <p>Reconnecting. Your seat is safe.</p>
      </div>
    )
  }
  if (!room.waitingFor) return null
  const player = room.players.find((p) => p.id === room.waitingFor!.playerId)
  return (
    <div className={styles.waiting} role="status">
      <h2>{player?.nickname} dropped out</h2>
      <p>The match is paused. They have {seconds} seconds to come back.</p>
    </div>
  )
}
