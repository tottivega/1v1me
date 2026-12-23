import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { newRoomCode } from '../lib/roomCode'
import { MatchEnd } from '../match/MatchEnd'
import { MatchView } from '../match/MatchView'
import { useStore, type Failure } from '../store'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Draft } from './Draft'
import { Lobby } from './Lobby'
import { Notice } from './Notice'

const FAILURES: Partial<Record<Failure, [title: string, body: string]>> = {
  room_full: ['This room already has two players', 'You can watch them, or start your own room.'],
  room_not_found: [
    'This room is not open',
    'It may have ended. Ask for a new link, or start your own room.',
  ],
  room_closed: [
    'This room has closed',
    'Nothing happened here for a while. Start a new one to keep playing.',
  ],
  too_many_spectators: ['The stands are full', 'Try again when someone leaves.'],
  server_full: ['Every room is taken', 'Try again in a few minutes. Practice still works.'],
  practice_unavailable: ['Practice did not load', 'Check your connection and try again.'],
  seat_moved: [
    'You are playing in another tab',
    'Your seat moved there. You can bring it back to this one.',
  ],
}

/** Shows whichever screen the room's phase calls for. */
export function Room({ onLeave, onRetry }: { onLeave: () => void; onRetry: () => void }) {
  const { room, failure, status, role } = useStore()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)
  const slow = useSlow(room === null && failure === null)

  if (failure) {
    const [title, body] = FAILURES[failure] ?? ['Something went wrong', 'Try joining again.']
    const roomId = window.location.pathname.split('/').pop()!
    return (
      <Notice title={title}>
        <p>{body}</p>
        {failure === 'seat_moved' && (
          <Button look="primary" onClick={onRetry}>
            Play here
          </Button>
        )}
        {failure === 'practice_unavailable' && (
          <Button look="primary" onClick={() => window.location.reload()}>
            Try again
          </Button>
        )}
        {failure === 'room_full' && (
          <Button look="primary" onClick={() => void navigate(`/watch/${roomId}`)}>
            Watch the match
          </Button>
        )}
        {failure !== 'seat_moved' && failure !== 'practice_unavailable' && (
          <Button onClick={() => void navigate(`/room/${newRoomCode()}`)}>Start a new room</Button>
        )}
        <Button onClick={onLeave}>Start page</Button>
      </Notice>
    )
  }

  if (!room) {
    return (
      <Notice title={slow && status !== 'online' ? 'Still trying to connect' : 'Getting your seat'}>
        {slow && (
          <>
            <p>The game server is not answering yet. Practice works without it.</p>
            <Button look="primary" onClick={() => void navigate('/practice')}>
              Play against the bot
            </Button>
            <Button onClick={onLeave}>Start page</Button>
          </>
        )}
      </Notice>
    )
  }

  // Only a running match has something to lose.
  const askFirst = role === 'player' && room.phase !== 'lobby' && room.phase !== 'match_end'
  if (leaving && !askFirst) setLeaving(false)
  const leave = () => (askFirst ? setLeaving(true) : onLeave())
  return (
    <>
      {room.phase === 'lobby' ? (
        <Lobby room={room} onLeave={leave} />
      ) : room.phase === 'draft' ? (
        <Draft room={room} onLeave={leave} />
      ) : room.phase === 'match_end' ? (
        <MatchEnd room={room} onLeave={leave} />
      ) : (
        <MatchView room={room} onLeave={leave} />
      )}
      {leaving && (
        <Dialog title="Leave the match?" onClose={() => setLeaving(false)}>
          <p>Your rival wins if you leave now.</p>
          <Button onClick={() => setLeaving(false)}>Keep playing</Button>
          <Button look="primary" onClick={onLeave}>
            Leave
          </Button>
        </Dialog>
      )}
    </>
  )
}

/** True once a wait has gone on long enough to deserve an explanation. */
function useSlow(waiting: boolean): boolean {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setSlow(true), 3500)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [waiting])
  return slow
}
