import { Component, useEffect, useRef, type ReactNode } from 'react'
import type { GameId } from '@shared/catalog'
import type { PlayerView, RoomView } from '@shared/protocol'
import { GameIcon } from '../art/GameIcon'
import { useStage } from '../games'
import type { Contender, StageProps } from '../games/types'
import { sfx } from '../lib/sound'
import { useStore } from '../store'
import { Button } from '../ui/Button'
import { stageName } from './stageName'
import { corners, sideOf } from './sides'
import styles from './MatchView.module.css'

const NO_INPUT = () => false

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
    if (!live || useStore.getState().status !== 'online') return false
    send({ type: 'input', round, input: { ...fields, type } })
    return true
  })

  useEffect(() => sfx.bell(), [round])

  if (!game || !right || !current) return null
  return (
    <StageBoundary key={round}>
      <div className={styles.stage} data-stage>
        <Stage
          id={game}
          view={current.state}
          me={contender(room, left)}
          rival={contender(room, right)}
          watching={me === null}
          send={me === null ? NO_INPUT : act.current}
          countdown={current.countdown}
          result={current.result}
        />
      </div>
    </StageBoundary>
  )
}

function contender(room: RoomView, player: PlayerView): Contender {
  return { ...player, nickname: stageName(player.nickname), side: sideOf(room, player.id) }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each stage narrows its own view
function Stage({ id, ...props }: { id: GameId } & StageProps<any>) {
  const Loaded = useStage(id)
  if (Loaded) return <Loaded {...props} />
  return (
    <div className={styles.loading}>
      <GameIcon id={id} />
    </div>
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
