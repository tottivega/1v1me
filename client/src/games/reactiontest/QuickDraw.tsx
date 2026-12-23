import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactionView } from '@shared/games/reactiontest'
import { moodAfter } from '../../match/sides'
import type { Mood } from '../../art/Fighter'
import { noise, notes, sfx } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import type { Contender, StageProps } from '../types'
import { Duelist, type Pose } from './Duelist'
import { Town } from './Town'
import styles from './QuickDraw.module.css'

/** How long the winner holds the shot before blowing the smoke away. */
const FOLLOW_THROUGH_MS = 650

const bang = () => {
  noise({ f: [2600, 300], t: 0.16, gain: 0.6 })
  notes({ f: [260, 60], t: 0.16, type: 'square', gain: 0.3 })
}

/** High noon. Nobody moves until the whole street changes color. */
export default function QuickDraw({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<ReactionView>) {
  const [shot, setShot] = useState<{ ms: number | null } | null>(null)
  const [followed, setFollowed] = useState(false)
  /** When the signal reached this screen. The rules judge by what we measure from here. */
  const signalAt = useRef<number | null>(null)
  const drawn = view.phase === 'draw'

  useLayoutEffect(() => {
    if (!drawn) return
    // The callback runs in the very frame that paints the signal.
    const frame = requestAnimationFrame(() => (signalAt.current ??= performance.now()))
    sfx.go()
    noise({ f: [400, 3000], t: 0.2, gain: 0.35 })
    return () => cancelAnimationFrame(frame)
  }, [drawn])

  const hit = () => {
    if (watching || shot || view.phase === 'done') return
    const seen = signalAt.current
    if (seen === null) {
      if (!send('hit', { early: true })) return
      setShot({ ms: null })
      notes({ f: [900, 200], t: 0.12, type: 'square', gain: 0.2 })
      return
    }
    const ms = performance.now() - seen
    if (!send('hit', { ms })) return
    setShot({ ms })
    bang()
  }
  useStageKeys((event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return false
    hit()
    return true
  })

  // A slow heartbeat while nothing happens. Its beat says nothing about the signal.
  useEffect(() => {
    if (view.phase !== 'steady') return
    const beat = () => notes({ f: [82, 48], t: 0.16, type: 'sine', gain: 0.5 })
    const timer = setInterval(beat, 850)
    return () => clearInterval(timer)
  }, [view.phase])

  const decided = result !== null
  const { early } = view
  const mineWon = result?.winnerId === me.id
  useEffect(() => {
    if (!decided) return
    if (early) {
      // The belt gives, the trousers follow.
      notes({ f: [880, 180], t: 0.5, at: 0.2, type: 'triangle', gain: 0.25 })
      noise({ f: [300, 120], t: 0.12, at: 0.7, gain: 0.5 })
    } else if (!mineWon) bang()
    const timer = setTimeout(() => setFollowed(true), FOLLOW_THROUGH_MS)
    return () => clearTimeout(timer)
  }, [decided, early, mineWon])

  const poseOf = (id: string): Pose => {
    if (early === id) return 'caught'
    if (early) return 'steady'
    if (result) {
      if (result.winnerId === null) return id in view.times ? 'drawn' : 'steady'
      return result.winnerId !== id ? 'lost' : followed ? 'won' : 'drawn'
    }
    if (id in view.times || (id === me.id && shot)) return shot?.ms === null ? 'caught' : 'drawn'
    return 'steady'
  }
  const moodOf = (id: string): Mood => {
    if (early === id) return 'worried'
    return result ? moodAfter(result.winnerId, id) : 'focus'
  }

  // The street stays lit until the shot has landed, then noon comes back.
  const lit = drawn || (view.phase === 'done' && !early && !followed)
  const jumped = shot?.ms === null
  return (
    <div className={styles.stage} data-lit={lit} data-phase={view.phase}>
      <div className={styles.scene}>
        <Town noon={view.phase !== 'steady' && !early} />
        <div className={`${styles.spot} ${styles.mine}`}>
          <Duelist player={me} pose={poseOf(me.id)} mood={moodOf(me.id)} />
        </div>
        <div className={`${styles.spot} ${styles.theirs}`}>
          <Duelist player={rival} pose={poseOf(rival.id)} mood={moodOf(rival.id)} mirrored />
        </div>
      </div>

      <div className={styles.words} role="status">
        {result || jumped ? (
          <Verdict {...{ view, me, rival, watching, result, jumped }} />
        ) : drawn ? (
          <strong key="draw" className={styles.draw}>
            Draw!
          </strong>
        ) : (
          <>
            <strong className={styles.steady}>Steady</strong>
            {!watching && <span>Wait for the signal, then tap anywhere</span>}
          </>
        )}
      </div>

      {(shot?.ms != null || (result && !early)) && (
        <div className={styles.times}>
          <Time player={me} view={view} guess={shot?.ms ?? null} result={result} />
          {result && <Time player={rival} view={view} guess={null} result={result} />}
        </div>
      )}

      {!watching && (
        <button
          type="button"
          className={styles.trigger}
          aria-label="Draw"
          disabled={decided}
          onPointerDown={(event) => {
            event.preventDefault()
            hit()
          }}
          // Screen readers click without ever pressing.
          onClick={(event) => event.detail === 0 && hit()}
        />
      )}
    </div>
  )
}

function Verdict({
  view,
  me,
  rival,
  watching,
  result,
  jumped,
}: Pick<StageProps<ReactionView>, 'view' | 'me' | 'rival' | 'watching' | 'result'> & {
  jumped: boolean
}) {
  // When both jump, the rules know who was first.
  const early = view.early ?? (jumped ? me.id : null)
  if (early) {
    const mine = !watching && early === me.id
    const culprit = early === rival.id ? rival : me
    return (
      <>
        <strong className={styles.oops}>Too early!</strong>
        <span>{mine ? 'You' : culprit.nickname} jumped the gun</span>
      </>
    )
  }
  const { times } = view
  if (result!.winnerId === null) {
    const slept = Object.keys(times).length === 0
    return (
      <>
        <strong>{slept ? 'Nobody drew' : 'Dead heat'}</strong>
        <span>{slept ? 'The tumbleweed wins' : 'Not a hair between them'}</span>
      </>
    )
  }
  const winner = result!.winnerId === me.id ? me : rival
  const loser = winner === me ? rival : me
  const gap = (times[loser.id] ?? Infinity) - times[winner.id]!
  return (
    <>
      <strong>
        {watching ? `${winner.nickname} is faster` : winner === me ? 'Got them!' : 'Too slow!'}
      </strong>
      <span>{Number.isFinite(gap) ? `Won by ${gap} ms` : `${loser.nickname} never drew`}</span>
    </>
  )
}

/** A plank with a reaction time on it. Mine goes up the moment I fire. */
function Time({
  player,
  view,
  guess,
  result,
}: {
  player: Contender
  view: ReactionView
  guess: number | null
  result: StageProps<ReactionView>['result']
}) {
  const ms = view.times[player.id] ?? (result ? null : guess)
  const best = result?.winnerId === player.id
  return (
    <p className={styles.time} data-best={best} data-side={player.side}>
      {ms === null ? (
        <b>No shot</b>
      ) : (
        <>
          <b>{Math.round(ms)}</b> ms
        </>
      )}
    </p>
  )
}
