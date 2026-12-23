import { useState } from 'react'
import { gameInfo, type GameId } from '@shared/catalog'
import type { RoomView } from '@shared/protocol'
import { GameIcon } from '../art/GameIcon'
import { CheckIcon, CrossIcon, LeaveIcon } from '../art/icons'
import { sfx } from '../lib/sound'
import { useSeconds } from '../lib/useCountdown'
import { Waiting } from '../match/MatchView'
import { useStore } from '../store'
import { Button, IconButton } from '../ui/Button'
import styles from './Draft.module.css'

/** Both players choose at once, in secret. */
export function Draft({ room, onLeave }: { room: RoomView; onLeave: () => void }) {
  const { me, send, roomCountdown } = useStore()
  const seconds = useSeconds(roomCountdown)
  const [chosen, setChosen] = useState<GameId[]>([])
  const draft = room.draft!
  const { draftCount } = room.config
  const banning = room.config.draft === 'ban'
  const locked = me === null || draft.submitted.includes(me)
  const rival = room.players.find((p) => p.id !== me)
  const games = draftCount === 1 ? 'one game' : `up to ${draftCount} games`

  const toggle = (id: GameId) => {
    sfx.tap()
    // Choosing past the limit swaps out the oldest choice.
    setChosen((list) =>
      list.includes(id) ? list.filter((game) => game !== id) : [...list, id].slice(-draftCount),
    )
  }

  return (
    <main className={styles.draft}>
      <IconButton className={styles.leave} label="Leave the match" onClick={onLeave}>
        <LeaveIcon />
      </IconButton>
      <h1>
        {me === null ? 'They are choosing games' : banning ? `Ban ${games}` : `Pick ${games}`}
      </h1>
      <p>
        {banning
          ? 'Banned games stay out of this match.'
          : 'The match is played with what the two of you pick.'}
      </p>
      <ul className={styles.games}>
        {draft.pool.map((id) => {
          const on = chosen.includes(id)
          return (
            <li key={id}>
              <button
                type="button"
                disabled={locked}
                aria-pressed={on}
                onClick={() => toggle(id)}
                data-ban={banning}
              >
                <GameIcon id={id} />
                {gameInfo(id).name}
                {on && <i>{banning ? <CrossIcon size={30} /> : <CheckIcon size={30} />}</i>}
              </button>
            </li>
          )
        })}
      </ul>
      <div className={styles.bar}>
        {me !== null && (
          <Button
            look="primary"
            size="big"
            disabled={locked || chosen.length === 0}
            onClick={() => send({ type: 'draft', games: chosen })}
          >
            {locked ? `Waiting for ${rival?.nickname}` : 'Lock in'}
          </Button>
        )}
        <span>{seconds} seconds left</span>
      </div>
      <Waiting room={room} />
    </main>
  )
}
