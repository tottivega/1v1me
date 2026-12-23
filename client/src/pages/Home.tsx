import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { FIGHTERS, GAME_IDS, gameInfo, type FighterId } from '@shared/catalog'
import { Fighter } from '../art/Fighter'
import { GameIcon } from '../art/GameIcon'
import { SmileIcon } from '../art/icons'
import { newRoomCode, parseRoomCode } from '../lib/roomCode'
import {
  getFighter,
  getHistory,
  getNickname,
  getStreak,
  setFighter,
  setNickname,
} from '../lib/storage'
import { Button } from '../ui/Button'
import { FighterPicker } from '../ui/FighterPicker'
import { Logo } from '../ui/Logo'
import { SoundButton } from '../ui/SoundButton'
import { Split } from '../ui/Split'
import styles from './Home.module.css'

const randomFighter = () => FIGHTERS[Math.floor(Math.random() * FIGHTERS.length)]!

export function Home() {
  const navigate = useNavigate()
  const [name, setName] = useState(getNickname)
  const [fighter, chooseFighter] = useState<FighterId>(() => {
    // Saved straight away, so the fighter on this screen is the one who shows up.
    const mine = getFighter() ?? randomFighter()
    setFighter(mine)
    return mine
  })
  const [picking, setPicking] = useState(false)
  const [nameless, setNameless] = useState(false)
  const [code, setCode] = useState('')

  const go = (path: string) => {
    if (!name.trim()) return setNameless(true)
    setNickname(name.trim())
    void navigate(path)
  }
  const join = (event: FormEvent) => {
    event.preventDefault()
    const room = parseRoomCode(code)
    if (room) go(`/room/${room}`)
  }

  return (
    <div className={styles.home}>
      <Split className={styles.hero}>
        <div className={styles.sound}>
          <SoundButton />
        </div>
        <div className={styles.you}>
          <Fighter id={fighter} side="blue" mood={picking ? 'happy' : 'focus'} />
        </div>
        <div className={styles.challenger} aria-hidden="true">
          <Fighter id="bear" side="orange" flip />
          <span>?</span>
        </div>

        <main className={styles.card}>
          <Logo />
          <p className={styles.pitch}>Settle it with minigames. Send a friend the link and play.</p>
          <div className={styles.identity}>
            <button
              type="button"
              className={styles.avatar}
              aria-label="Change your fighter"
              aria-expanded={picking}
              onClick={() => setPicking(!picking)}
            >
              <Fighter id={fighter} side="blue" />
              <i>
                <SmileIcon size={18} />
              </i>
            </button>
            <label>
              <span>Your name</span>
              <input
                value={name}
                maxLength={16}
                autoComplete="nickname"
                spellCheck={false}
                aria-invalid={nameless}
                aria-describedby={nameless ? 'name-help' : undefined}
                onChange={(event) => {
                  setName(event.target.value)
                  setNameless(false)
                }}
                onKeyDown={(event) => event.key === 'Enter' && go(`/room/${newRoomCode()}`)}
              />
            </label>
          </div>
          {nameless && (
            <p id="name-help" role="alert" className={styles.help}>
              Type a name first, so your rival knows who beat them.
            </p>
          )}
          {picking && (
            <FighterPicker
              side="blue"
              value={fighter}
              onChange={(id) => {
                chooseFighter(id)
                setFighter(id)
              }}
            />
          )}
          <Button look="primary" size="big" onClick={() => go(`/room/${newRoomCode()}`)}>
            Challenge a friend
          </Button>
          <Button
            onClick={() => {
              if (name.trim()) setNickname(name.trim())
              void navigate('/practice')
            }}
          >
            Play against the bot
          </Button>
          <form className={styles.join} onSubmit={join}>
            <input
              value={code}
              aria-label="Room code"
              placeholder="Room code"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setCode(event.target.value)}
            />
            <Button type="submit" disabled={!parseRoomCode(code)}>
              Join
            </Button>
          </form>
          <Link to="/rooms" className={styles.open}>
            See who is waiting for a rival
          </Link>
        </main>
      </Split>

      <section className={styles.games}>
        <h2>{GAME_IDS.length} ways to win an argument</h2>
        <p>Pick one to practice against the bot.</p>
        <ul>
          {GAME_IDS.map((id) => (
            <li key={id}>
              <Link to={`/practice/${id}`}>
                <GameIcon id={id} />
                <strong>{gameInfo(id).name}</strong>
                <span>{gameInfo(id).howTo}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <Past />
      <footer className={styles.footer}>
        <a href="https://github.com/tottivega/1v1me">Source on GitHub</a>
      </footer>
    </div>
  )
}

function Past() {
  const matches = getHistory()
  const streak = getStreak()
  if (matches.length === 0) return null
  return (
    <section className={styles.past}>
      <h2>{streak > 1 ? `You have won ${streak} in a row` : 'Your last matches'}</h2>
      <ul>
        {matches.map((match) => (
          <li key={match.date}>
            <Fighter
              id={match.fighter}
              side="orange"
              mood={match.won === null ? 'focus' : match.won ? 'hurt' : 'happy'}
            />
            <span>
              {match.won === null ? 'Drew with' : match.won ? 'Beat' : 'Lost to'} {match.rival}
            </span>
            <strong>
              {match.myScore} to {match.rivalScore}
            </strong>
          </li>
        ))}
      </ul>
    </section>
  )
}
