import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useNavigate, useParams } from 'react-router'
import { isGameId } from '@shared/catalog'
import { getNickname, getSeat } from './lib/storage'
import { parseRoomCode } from './lib/roomCode'
import { Home } from './pages/Home'
import { JoinRoom } from './pages/JoinRoom'
import { Room } from './pages/Room'
import { Rooms } from './pages/Rooms'
import { Notice } from './pages/Notice'
import { useStore } from './store'

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/rooms" element={<Rooms />} />
        <Route path="/room/:roomId" element={<RoomRoute />} />
        <Route path="/watch/:roomId" element={<WatchRoute />} />
        <Route path="/practice/:game?" element={<PracticeRoute />} />
        <Route
          path="*"
          element={
            <Notice title="There is no page here">
              <Link to="/">Go to the start page</Link>
            </Notice>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

function RoomRoute() {
  const roomId = parseRoomCode(useParams().roomId ?? '')
  // Someone who opens an invite needs a name first. A returning player does not.
  const [named, setNamed] = useState(() => getNickname() !== '' || getSeat(roomId) !== null)
  if (!roomId) return <BadCode />
  if (!named) return <JoinRoom roomId={roomId} onReady={() => setNamed(true)} />
  return <Seat key={roomId} start={() => useStore.getState().enter(roomId)} />
}

function WatchRoute() {
  const roomId = parseRoomCode(useParams().roomId ?? '')
  if (!roomId) return <BadCode />
  return <Seat key={roomId} start={() => useStore.getState().watch(roomId)} />
}

function BadCode() {
  return (
    <Notice title="That is not a room code">
      <p>Codes look like WOLF-427. Check the one you were given.</p>
      <Link to="/">Go to the start page</Link>
    </Notice>
  )
}

function PracticeRoute() {
  const { game } = useParams()
  return (
    <Seat
      key={game ?? 'all'}
      start={() => useStore.getState().practise(isGameId(game) ? game : undefined)}
    />
  )
}

/** Connects on the way in and hangs up on the way out. */
function Seat({ start }: { start: () => void }) {
  const navigate = useNavigate()
  useEffect(() => {
    start()
    return () => useStore.getState().hangUp()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remounted by `key` when the target changes
  }, [])
  return (
    <Room
      onRetry={start}
      onLeave={() => {
        useStore.getState().leave()
        void navigate('/')
      }}
    />
  )
}
