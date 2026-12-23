import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { OpenRoom } from '@shared/protocol'
import { Fighter } from '../art/Fighter'
import { newRoomCode } from '../lib/roomCode'
import { Button } from '../ui/Button'
import styles from './Rooms.module.css'

const REFRESH_MS = 5000

export function Rooms() {
  const navigate = useNavigate()
  const [rooms, setRooms] = useState<OpenRoom[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let gone = false
    const load = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const response = await fetch('/api/rooms')
        if (!response.ok) throw new Error(String(response.status))
        const body = (await response.json()) as { rooms: OpenRoom[] }
        if (gone) return
        setRooms(body.rooms)
        setFailed(false)
      } catch {
        if (!gone) setFailed(true)
      }
    }
    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    return () => {
      gone = true
      clearInterval(timer)
    }
  }, [])

  return (
    <main className={styles.rooms}>
      <Link to="/">Start page</Link>
      <h1>Waiting for a rival</h1>
      {failed ? (
        <p role="status">The game server is not answering. This page keeps trying.</p>
      ) : rooms === null ? (
        <p role="status">Looking for rooms</p>
      ) : rooms.length === 0 ? (
        <p role="status">
          Nobody is waiting right now. Start a room, choose “Anyone can join”, and you will show up
          here.
        </p>
      ) : (
        <ul>
          {rooms.map((room) => (
            <li key={room.roomId}>
              <Fighter id={room.fighter} side="blue" mood="focus" />
              <span>
                <strong>{room.host}</strong>
                Best of {room.bestOf}
              </span>
              <Button look="primary" onClick={() => void navigate(`/room/${room.roomId}`)}>
                Accept
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button onClick={() => void navigate(`/room/${newRoomCode()}`)}>Start a room</Button>
    </main>
  )
}
