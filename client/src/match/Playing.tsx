import { Component, Suspense, useEffect, useRef, type ReactNode } from 'react'
import type { RoomView } from '@shared/protocol'
import { GameIcon } from '../art/GameIcon'
import { STAGES } from '../games'
import { sfx } from '../lib/sound'
import { useStore } from '../store'
import { Button } from '../ui/Button'
import { corners, sideOf } from './sides'
import styles from './MatchView.module.css'

const NO_INPUT = () => {}

/** Hands the current game its view. Stays mounted behind the round result. */
export function Playing({ room }: { room: RoomView }) {
  const { me, game: frame, send } = useStore()
  const [left, right] = corners(room, me)
  const { game, round } = room.match!
  const current = frame?.round === round ? frame : null
  const live = room.phase === 'playing' && me !== null && !current?.result && !room.waitingFor
  // Stages may keep `send` in effects, so it must be the same function all round.
  const latest = useRef({ live, round })
  latest.current = { live, round }
  const act = useRef((type: string, fields?: Record<string, unknown>) => {
    const { live, round } = latest.current
    if (live) send({ type: 'input', round, input: { ...fields, type } })
  })

  useEffect(() => sfx.bell(), [round])

  if (!game || !right || !current) return null
  const Stage = STAGES[game]
  return (
    <StageBoundary key={round}>
      <Suspense
        fallback={
          <div className={styles.loading}>
            <GameIcon id={game} />
          </div>
        }
      >
        <Stage
          view={current.state}
          me={{ ...left, side: sideOf(room, left.id) }}
          rival={{ ...right, side: sideOf(room, right.id) }}
          watching={me === null}
          send={me === null ? NO_INPUT : act.current}
          countdown={current.countdown}
          result={current.result}
        />
      </Suspense>
    </StageBoundary>
  )
}

/** A stage that fails to load or draw must not take the match down with it. */
class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className={styles.broken}>
        <h2>This round did not load</h2>
        <p>Reload to jump back in. Your seat and score are kept.</p>
        <Button look="primary" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    )
  }
}
