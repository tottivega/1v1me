import { useEffect, useRef, useState } from 'react'
import { gameInfo } from '@shared/catalog'
import { EMOTES, type PlayerView, type RoomView } from '@shared/protocol'
import { Fighter, type Mood } from '../art/Fighter'
import { EmoteIcon, EyeIcon, LeaveIcon, SmileIcon } from '../art/icons'
import { sfx } from '../lib/sound'
import { useSeconds } from '../lib/useCountdown'
import { useStore } from '../store'
import { IconButton } from '../ui/Button'
import { SoundButton } from '../ui/SoundButton'
import { corners, moodAfter, sideOf } from './sides'
import styles from './Hud.module.css'

/** Names, scores and time. Everything else on screen belongs to the game. */
export function Hud({ room, onLeave }: { room: RoomView; onLeave: () => void }) {
  const me = useStore((s) => s.me)
  const [left, right] = corners(room, me)
  if (!right) return null
  return (
    <header className={styles.hud}>
      <Corner room={room} player={left} />
      <Clock room={room} />
      <Corner room={room} player={right} mirrored />
      <Bubble playerId={left.id} />
      <Bubble playerId={right.id} mirrored />
      <EmoteTray />
      <div className={styles.menu}>
        {room.spectators > 0 && (
          <span className={styles.watching} title={`${room.spectators} watching`}>
            <EyeIcon size={18} />
            {room.spectators}
          </span>
        )}
        <SoundButton />
        <IconButton label="Leave the match" onClick={onLeave}>
          <LeaveIcon />
        </IconButton>
      </div>
    </header>
  )
}

function Corner({
  room,
  player,
  mirrored = false,
}: {
  room: RoomView
  player: PlayerView
  mirrored?: boolean
}) {
  const { scores, winsNeeded } = room.match!
  const score = scores[player.id] ?? 0
  // Waits for the round to close, so it never gives away an ending still playing.
  const last = room.phase === 'round_end' ? room.match!.history.at(-1) : undefined
  const mood: Mood = last ? moodAfter(last.winnerId, player.id) : 'focus'
  const side = sideOf(room, player.id)
  return (
    <div className={`${styles.corner} ${styles[side]} ${mirrored ? styles.mirrored : ''}`}>
      <div className={styles.portrait}>
        <Fighter id={player.fighter} side={side} mood={mood} flip={mirrored} />
      </div>
      <div className={styles.who}>
        <span className={styles.name}>{player.nickname}</span>
        <span className={styles.pips} role="img" aria-label={`${score} of ${winsNeeded} wins`}>
          {Array.from({ length: winsNeeded }, (_, i) => (
            <i key={i} className={i < score ? styles.won : ''} />
          ))}
        </span>
      </div>
    </div>
  )
}

/** Lives outside the corner, whose slanted edge would clip it. */
function Bubble({ playerId, mirrored = false }: { playerId: string; mirrored?: boolean }) {
  const emote = useStore((s) => s.emotes.find((e) => e.playerId === playerId))
  if (!emote) return null
  return (
    <div key={emote.key} className={`${styles.bubble} ${mirrored ? styles.fromRight : ''}`}>
      <EmoteIcon emote={emote.emote} />
    </div>
  )
}

function Clock({ room }: { room: RoomView }) {
  const countdown = useStore((s) => (room.phase === 'playing' ? (s.game?.countdown ?? null) : null))
  const frozen = useStore((s) => s.frozenAt !== null)
  const seconds = useSeconds(countdown)
  const urgent = seconds !== null && seconds <= 3 && (countdown?.totalMs ?? 0) > 4000
  useEffect(() => {
    if (urgent && seconds! > 0 && !frozen) sfx.tick()
  }, [urgent, seconds, frozen])
  const { game } = room.match!
  return (
    <div className={`${styles.clock} ${urgent ? styles.urgent : ''}`}>
      {seconds !== null && <span className={styles.seconds}>{seconds}</span>}
      <span className={styles.game}>{game && gameInfo(game).name}</span>
    </div>
  )
}

function EmoteTray() {
  const send = useStore((s) => s.send)
  const crowd = useStore((s) => s.emotes.filter((e) => e.playerId === null).at(-1))
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !root.current?.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className={styles.emotes} ref={root}>
      <IconButton label="Send a reaction" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SmileIcon />
      </IconButton>
      {open && (
        <div className={styles.tray}>
          {EMOTES.map((emote) => (
            <button
              key={emote}
              type="button"
              aria-label={emote}
              onClick={() => {
                send({ type: 'emote', emote })
                setOpen(false)
              }}
            >
              <EmoteIcon emote={emote} size={34} />
            </button>
          ))}
        </div>
      )}
      {crowd && !open && (
        <div key={crowd.key} className={styles.crowd}>
          <EmoteIcon emote={crowd.emote} size={28} />
          {crowd.from}
        </div>
      )}
    </div>
  )
}
