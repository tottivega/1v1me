import { useState, type FormEvent } from 'react'
import { FIGHTERS } from '@shared/catalog'
import { Fighter } from '../art/Fighter'
import { getFighter, setFighter, setNickname } from '../lib/storage'
import { Button } from '../ui/Button'
import { FighterPicker } from '../ui/FighterPicker'
import { Split } from '../ui/Split'
import styles from './JoinRoom.module.css'

/** What someone sees the first time they open an invite. */
export function JoinRoom({ roomId, onReady }: { roomId: string; onReady: () => void }) {
  const [name, setName] = useState('')
  const [fighter, choose] = useState(
    () => getFighter() ?? FIGHTERS[Math.floor(Math.random() * FIGHTERS.length)]!,
  )
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    setNickname(name.trim())
    setFighter(fighter)
    onReady()
  }
  return (
    <Split left="orange" className={styles.join}>
      <form className={styles.card} onSubmit={submit}>
        <div className={styles.fighter}>
          <Fighter id={fighter} side="orange" mood="focus" />
        </div>
        <h1>You have been challenged</h1>
        <p>Room {roomId}. Pick a fighter and a name to answer.</p>
        <FighterPicker side="orange" value={fighter} onChange={choose} />
        <label>
          Your name
          <input
            autoFocus
            value={name}
            maxLength={16}
            autoComplete="nickname"
            spellCheck={false}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Button type="submit" look="primary" size="big" disabled={!name.trim()}>
          Accept
        </Button>
      </form>
    </Split>
  )
}
