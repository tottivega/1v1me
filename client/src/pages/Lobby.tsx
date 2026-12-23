import { useEffect, useRef, useState, type ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { GAME_IDS, gameInfo, type GameId } from '@shared/catalog'
import { BEST_OF, type PlayerView, type RoomConfig, type RoomView } from '@shared/protocol'
import { Fighter, type Side } from '../art/Fighter'
import { GameIcon } from '../art/GameIcon'
import { BackIcon, CheckIcon, SmileIcon } from '../art/icons'
import { setFighter } from '../lib/storage'
import { inviteLink, share } from '../lib/share'
import { sfx } from '../lib/sound'
import { Waiting } from '../match/MatchView'
import { corners, sideOf } from '../match/sides'
import { useStore } from '../store'
import { Button, IconButton } from '../ui/Button'
import { FighterPicker } from '../ui/FighterPicker'
import { SoundButton } from '../ui/SoundButton'
import { Split } from '../ui/Split'
import styles from './Lobby.module.css'

export function Lobby({ room, onLeave }: { room: RoomView; onLeave: () => void }) {
  const { me, send } = useStore()
  const [left, right] = corners(room, me)
  const [picking, setPicking] = useState(false)
  const leftSide = left ? sideOf(room, left.id) : 'blue'
  const self = room.players.find((p) => p.id === me)

  const count = useRef(room.players.length)
  useEffect(() => {
    if (room.players.length > count.current) sfx.join()
    count.current = room.players.length
  }, [room.players.length])

  if (!left) return null
  return (
    <div className={styles.lobby}>
      <Split left={leftSide} className={styles.ring}>
        <div className={styles.top}>
          <IconButton label="Leave the room" onClick={onLeave}>
            <BackIcon />
          </IconButton>
          <SoundButton />
        </div>
        <Contender player={left} side={leftSide}>
          {left.id === me && (
            <IconButton
              label="Change fighter"
              aria-expanded={picking}
              onClick={() => setPicking(!picking)}
            >
              <SmileIcon />
            </IconButton>
          )}
        </Contender>
        {right ? (
          <Contender player={right} side={sideOf(room, right.id)} flip />
        ) : (
          <Invite roomId={room.roomId} />
        )}
        <span className={styles.versus} aria-hidden="true">
          vs
        </span>
      </Split>

      <div className={styles.below}>
        {picking && self && (
          <div className={styles.picker}>
            <FighterPicker
              side={leftSide}
              value={self.fighter}
              taken={right?.fighter}
              onChange={(fighter) => {
                setFighter(fighter)
                send({ type: 'fighter', fighter })
              }}
            />
          </div>
        )}
        {self && (
          <div className={styles.ready}>
            <Button
              look={self.ready ? 'win' : 'primary'}
              size="big"
              disabled={!right}
              onClick={() => {
                if (!self.ready) sfx.ready()
                send({ type: 'ready', ready: !self.ready })
              }}
            >
              {self.ready && <CheckIcon size={26} />}
              {self.ready ? 'Ready' : 'I am ready'}
            </Button>
            <p role="status">
              {!right
                ? 'Your rival has to join first.'
                : self.ready
                  ? `Waiting for ${right.nickname}.`
                  : right.ready
                    ? `${right.nickname} is waiting for you.`
                    : 'The match starts when you are both ready.'}
            </p>
          </div>
        )}
        <Rules room={room} editable={room.hostId === me} />
      </div>
      <Waiting room={room} />
    </div>
  )
}

function Contender({
  player,
  side,
  flip,
  children,
}: {
  player: PlayerView
  side: Side
  flip?: boolean
  children?: ReactNode
}) {
  return (
    <div className={styles.contender} data-away={!player.connected}>
      <div className={styles.figure} key={player.id}>
        <Fighter
          id={player.fighter}
          side={side}
          mood={player.ready ? 'happy' : 'focus'}
          flip={flip}
        />
      </div>
      <div className={styles.plate}>
        <strong>{player.nickname}</strong>
        <span>
          {!player.connected
            ? 'Disconnected'
            : player.ready
              ? 'Ready'
              : player.streak > 1
                ? `${player.streak} wins in a row`
                : 'Getting ready'}
        </span>
        {children}
      </div>
    </div>
  )
}

function Invite({ roomId }: { roomId: string }) {
  const [status, setStatus] = useState('')
  const link = inviteLink(roomId)
  return (
    <div className={styles.invite}>
      <h1>Send this to your rival</h1>
      <div className={styles.qr}>
        <QRCodeSVG value={link} size={132} fgColor="#1b1340" title="Invite link as a QR code" />
      </div>
      <p className={styles.code}>{roomId}</p>
      <Button
        look="primary"
        onClick={() =>
          void share('1v1 me.', link).then((outcome) =>
            setStatus(
              outcome === 'copied'
                ? 'Copied. Paste it to your rival.'
                : outcome === 'failed'
                  ? 'Your browser blocked copying. The link is in the address bar.'
                  : '',
            ),
          )
        }
      >
        Share the link
      </Button>
      <p role="status">{status || 'They join by opening it. No account needed.'}</p>
    </div>
  )
}

const DRAFTS = [
  ['off', 'Random'],
  ['ban', 'Ban some first'],
  ['pick', 'Pick your own'],
] as const

function Rules({ room, editable }: { room: RoomView; editable: boolean }) {
  const { send } = useStore()
  const { config } = room
  const change = (patch: Partial<RoomConfig>) => {
    sfx.tap()
    send({ type: 'config', config: { ...config, ...patch } })
  }
  const toggle = (id: GameId) => {
    const games = config.games.includes(id)
      ? config.games.filter((game) => game !== id)
      : GAME_IDS.filter((game) => game === id || config.games.includes(game))
    if (games.length > 0) change({ games })
  }
  const host = room.players.find((p) => p.id === room.hostId)
  return (
    <section className={styles.rules}>
      <h2>Rules</h2>
      {!editable && host && <p>{host.nickname} set up this room and can change these.</p>}
      <fieldset disabled={!editable}>
        <legend>Best of</legend>
        <div className={styles.options}>
          {BEST_OF.map((n) => (
            <Option key={n} on={config.bestOf === n} onClick={() => change({ bestOf: n })}>
              {n}
            </Option>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={!editable}>
        <legend>Games are</legend>
        <div className={styles.options}>
          {DRAFTS.map(([draft, label]) => (
            <Option key={draft} on={config.draft === draft} onClick={() => change({ draft })}>
              {label}
            </Option>
          ))}
        </div>
      </fieldset>
      {config.draft !== 'off' && (
        <fieldset disabled={!editable}>
          <legend>{config.draft === 'ban' ? 'Bans each' : 'Picks each'}</legend>
          <div className={styles.options}>
            {([1, 2, 3] as const).map((n) => (
              <Option
                key={n}
                on={config.draftCount === n}
                onClick={() => change({ draftCount: n })}
              >
                {n}
              </Option>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset disabled={!editable}>
        <legend>Who can join</legend>
        <div className={styles.options}>
          <Option on={!config.open} onClick={() => change({ open: false })}>
            Only by link
          </Option>
          <Option on={config.open} onClick={() => change({ open: true })}>
            Anyone can join
          </Option>
        </div>
      </fieldset>
      <fieldset disabled={!editable} className={styles.wide}>
        <legend>
          {config.games.length === GAME_IDS.length
            ? 'All games are in'
            : `${config.games.length} of ${GAME_IDS.length} games are in`}
        </legend>
        <ul className={styles.games}>
          {GAME_IDS.map((id) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={config.games.includes(id)}
                onClick={() => toggle(id)}
              >
                <GameIcon id={id} />
                {gameInfo(id).name}
              </button>
            </li>
          ))}
        </ul>
        <p>Fastest Typer needs a keyboard, so it stays out when someone plays on a phone.</p>
      </fieldset>
    </section>
  )
}

function Option({
  on,
  onClick,
  children,
}: {
  on: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  )
}
