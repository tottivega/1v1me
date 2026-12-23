import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ZONES, type PenaltyView, type Zone } from '@shared/games/penalty'
import type { Mood } from '../../art/Fighter'
import { noise, notes, sfx } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import { moodAfter } from '../../match/sides'
import { useStore } from '../../store'
import type { Contender, StageProps } from '../types'
import { Net } from './Net'
import { Ball, Player } from './Player'
import { Stadium } from './Stadium'
import styles from './Penalty.module.css'

const LABEL: Record<Zone, string> = { left: 'Left', center: 'Middle', right: 'Right' }
const KEYS: Record<string, Zone> = {
  ArrowLeft: 'left',
  ArrowUp: 'center',
  ArrowDown: 'center',
  ArrowRight: 'right',
  1: 'left',
  2: 'center',
  3: 'right',
}

/** The rules ignore input while the match waits for someone, so the stage must too. */
const isPaused = () => {
  const { frozenAt, status } = useStore.getState()
  return frozenAt !== null || status === 'offline'
}

/** The kick in beats: run up, strike, arrive, and settle, which only the stylesheet reads. */
const BEAT_MS = [0, 640, 1140, 1420]
const STRIKE = 1
const ARRIVE = 2

/** How far the kick has got. -1 while both are still choosing. */
function useBeat(active: boolean, kick: number, onBeat: (beat: number) => void): number {
  const [at, setAt] = useState({ kick: 0, beat: -1 })
  const listener = useRef(onBeat)
  listener.current = onBeat
  useEffect(() => {
    if (!active) return
    const timers = BEAT_MS.map((ms, beat) =>
      setTimeout(() => {
        setAt({ kick, beat })
        listener.current(beat)
      }, ms),
    )
    return () => timers.forEach(clearTimeout)
  }, [active, kick])
  if (!active) return -1
  return at.kick === kick ? at.beat : 0
}

/** One goal, seen from behind the shooter by everybody, so left is left for both. */
export default function Penalty({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<PenaltyView>) {
  const revealing = view.phase === 'reveal'
  const shooter = view.shooterId === me.id ? me : rival
  const keeper = shooter === me ? rival : me
  const shot = revealing ? view.picks[shooter.id] : undefined
  const dive = revealing ? (view.picks[keeper.id] ?? 'center') : undefined
  const goal = revealing && view.history.at(-1)?.goal === true
  const ending = !revealing ? null : goal ? 'goal' : shot ? 'saved' : 'over'

  const beat = useBeat(revealing, view.kick, (b) => {
    if (b === 0) {
      for (let i = 0; i < 4; i++) noise({ f: 320, t: 0.05, at: i * 0.15, gain: 0.22 })
    } else if (b === STRIKE) {
      sfx.hit()
      noise({ f: [500, 1900], t: 0.42, at: 0.04, gain: 0.16, q: 2 })
    } else if (b === ARRIVE) {
      if (ending === 'goal') {
        noise({ f: [3400, 900], t: 0.3, gain: 0.34 })
        noise({ f: [600, 1100], t: 1.3, at: 0.08, gain: 0.34, q: 0.5 })
      } else if (ending === 'saved') {
        noise({ f: [700, 180], t: 0.14, gain: 0.6 })
        notes({ f: [210, 70], t: 0.2, type: 'sine', gain: 0.6 })
        noise({ f: [900, 500], t: 0.9, at: 0.1, gain: 0.2, q: 0.6 })
      } else noise({ f: [800, 260], t: 0.8, gain: 0.24, q: 0.7 })
      if (!watching) ((shooter === me) === goal ? sfx.good : sfx.bad)()
    }
  })
  const arrived = beat >= ARRIVE

  // Remembered per kick, so the goal answers the tap and not the network.
  const [tapped, setTapped] = useState<{ kick: number; zone: Zone } | null>(null)
  const chosen = watching
    ? undefined
    : (view.picks[me.id] ?? (tapped?.kick === view.kick ? tapped.zone : undefined))
  const canPick = !watching && !revealing && !result && !chosen
  const choose = (zone: Zone) => {
    if (!canPick || isPaused()) return
    setTapped({ kick: view.kick, zone })
    send('aim', { zone })
    noise({ f: [900, 260], t: 0.07, gain: 0.3 })
    notes({ f: 392, t: 0.07 }, { f: 587, t: 0.12, at: 0.06 })
  }
  useStageKeys((event) => {
    const zone = KEYS[event.key]
    if (zone) choose(zone)
    return !!zone
  })

  // The referee's whistle opens each kick.
  useEffect(() => {
    if (!revealing) notes({ f: [2300, 2500], t: 0.14, type: 'square', gain: 0.04 })
  }, [view.kick, revealing])
  const rivalLocked = view.locked.includes(rival.id)
  useEffect(() => {
    if (rivalLocked && !revealing) notes({ f: [240, 180], t: 0.1, type: 'square', gain: 0.1 })
  }, [rivalLocked, revealing])

  const moodOf = (player: Contender): Mood => {
    if (!arrived) return 'focus'
    if (result) return moodAfter(result.winnerId, player.id)
    return (player === shooter) === goal ? 'happy' : 'hurt'
  }
  const isLocked = (player: Contender) =>
    !revealing && (view.locked.includes(player.id) || (player === me && !!chosen))

  // The rules log a kick as it is taken. The board waits for the ball to arrive.
  const history = revealing && !arrived ? view.history.slice(0, -1) : view.history
  const verb = shooter === me ? 'Shoot' : 'Dive'

  return (
    <div
      className={styles.scene}
      data-beat={beat}
      data-ending={ending ?? 'none'}
      data-dive={beat >= STRIKE ? dive : 'none'}
    >
      <Stadium roaring={arrived && goal} />
      <Scoreboard view={view} players={[me, rival]} history={history} live={!arrived} />
      <Prompt
        {...{ view, me, shooter, keeper, watching, ending }}
        arrived={arrived}
        chosen={!!chosen}
        moving={revealing}
        winner={result ? (result.winnerId ?? 'nobody') : null}
      />

      <div className={styles.goal}>
        <Net struck={arrived && goal && shot ? shot : null} />
        <div className={styles.frame} />
        {arrived && ending === 'saved' && <Smack at={shot!} />}
        <div className={styles.keeper} key={`keeper-${view.kick}`}>
          <Player
            player={keeper}
            keeper
            mood={moodOf(keeper)}
            look={{
              x: shot && beat >= STRIKE ? { left: -1, center: 0, right: 1 }[shot] : 0,
              y: 0.8,
            }}
          />
          {isLocked(keeper) && <span className={styles.ready}>Ready</span>}
        </div>
        {!watching && (
          <div
            className={styles.zones}
            role="group"
            aria-label={shooter === me ? 'Where to shoot' : 'Where to dive'}
            data-open={canPick}
            data-side={me.side}
          >
            {ZONES.map((zone, i) => (
              <button
                key={zone}
                type="button"
                className={styles.zone}
                data-zone={zone}
                data-state={chosen === zone ? 'chosen' : canPick ? 'open' : 'passed'}
                aria-label={`${verb} ${LABEL[zone].toLowerCase()}`}
                aria-pressed={chosen === zone}
                aria-disabled={!canPick}
                onClick={() => choose(zone)}
              >
                {shooter === me && <Target />}
                <span className={styles.plate}>
                  <svg viewBox="0 0 40 40" aria-hidden="true">
                    <path
                      d="M20 5 34 20H25V35H15V20H6Z"
                      fill="currentColor"
                      transform={`rotate(${(i - 1) * 90} 20 20)`}
                    />
                  </svg>
                  {LABEL[zone]}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className={styles.flight} data-to={shot ?? 'over'} key={`ball-${view.kick}`}>
          <i className={styles.shadow} />
          <div className={styles.across}>
            <div className={styles.up}>
              <div className={styles.ball}>
                <Ball />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.shooter} key={`shooter-${view.kick}`}>
        <Player player={shooter} mood={moodOf(shooter)} look={{ x: 0.5, y: -0.8 }} />
        {isLocked(shooter) && <span className={styles.ready}>Ready</span>}
      </div>
    </div>
  )
}

function Target() {
  return (
    <svg viewBox="0 0 100 100" className={styles.target} aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="#fff" stroke="#1b1340" strokeWidth="7" />
      <circle cx="50" cy="50" r="26" fill="var(--lose)" stroke="#1b1340" strokeWidth="5" />
      <circle cx="50" cy="50" r="11" fill="#fff" stroke="#1b1340" strokeWidth="5" />
    </svg>
  )
}

/** Behind the keeper, so the gloves stay in view. */
function Smack({ at }: { at: Zone }) {
  return (
    <div className={styles.impact} data-to={at}>
      <svg viewBox="0 0 200 200" className={styles.smack} aria-hidden="true">
        <path
          d="m100 6 16 44 38-30-12 46 50-4-40 34 40 28-50 0 16 48-40-28-18 50-18-50-40 28 16-48-50 0 40-28L8 62l50 4-12-46 38 30Z"
          fill="#ffd22e"
          stroke="#1b1340"
          strokeWidth="8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

function Prompt({
  view,
  me,
  shooter,
  keeper,
  watching,
  ending,
  arrived,
  chosen,
  moving,
  winner,
}: {
  view: PenaltyView
  me: Contender
  shooter: Contender
  keeper: Contender
  watching: boolean
  ending: 'goal' | 'saved' | 'over' | null
  arrived: boolean
  chosen: boolean
  moving: boolean
  winner: string | null
}) {
  const shooting = shooter === me
  let big = ''
  let small = ''
  if (arrived) {
    big = { goal: 'Goal!', saved: 'Saved!', over: 'Over the bar!' }[ending!]
    if (winner === 'nobody') small = 'Dead level. Nobody wins'
    else if (winner) {
      const champion = winner === shooter.id ? shooter : keeper
      small =
        champion === me && !watching
          ? 'You win the shootout'
          : `${champion.nickname} wins the shootout`
    } else if (ending === 'over') {
      small =
        shooting && !watching
          ? 'You did not pick a side'
          : `${shooter.nickname} did not pick a side`
    } else {
      const hero = ending === 'goal' ? shooter : keeper
      const did = ending === 'goal' ? 'scored' : 'kept it out'
      small = `${hero === me && !watching ? 'You' : hero.nickname} ${did}`
    }
  } else if (!moving) {
    if (watching) {
      big = `${shooter.nickname} shoots`
      small = `${keeper.nickname} is in goal`
    } else if (chosen) {
      big = shooting ? 'Shot set' : 'Dive set'
      small = `Waiting for ${shooting ? keeper.nickname : shooter.nickname}`
    } else {
      big = shooting ? 'You shoot' : 'You save'
      small = shooting ? 'Pick where to aim' : 'Pick where to dive'
    }
  }
  return (
    <div className={styles.prompt} role="status" data-loud={arrived} data-ending={ending}>
      {big && <strong key={`${view.kick}${big}`}>{big}</strong>}
      {small && <span>{small}</span>}
    </div>
  )
}

/** Every kick so far and those still to come. */
function Scoreboard({
  view,
  players,
  history,
  live,
}: {
  view: PenaltyView
  players: [Contender, Contender]
  history: PenaltyView['history']
  live: boolean
}) {
  const slots = Math.max(view.kicksEach, Math.ceil(view.kick / 2))
  const [left, right] = players.map((player) => {
    const kicks = history.filter((kick) => kick.shooterId === player.id)
    const goals = kicks.filter((kick) => kick.goal).length
    const node = (
      <span
        className={styles.kicks}
        data-side={player.side}
        role="img"
        aria-label={`${player.nickname}: ${goals} scored from ${kicks.length} kicks`}
      >
        {Array.from({ length: slots }, (_, i) => {
          const kick = kicks[i]
          const next = live && i === kicks.length && view.shooterId === player.id
          return (
            <svg
              key={i}
              viewBox="0 0 40 40"
              data-kick={kick ? (kick.goal ? 'goal' : 'miss') : next ? 'next' : 'open'}
              data-extra={i >= view.kicksEach}
            >
              <circle cx="20" cy="20" r="16" />
              {kick?.goal && <path d="m12 21 6 6 11-13" />}
              {kick && !kick.goal && <path d="m13 13 14 14m0-14L13 27" />}
            </svg>
          )
        })}
      </span>
    )
    return { node, goals }
  }) as [{ node: ReactNode; goals: number }, { node: ReactNode; goals: number }]
  return (
    <div className={styles.scoreboard} data-long={slots > 3}>
      <div className={styles.panel}>
        {left.node}
        <b>
          <span key={`l${left.goals}`}>{left.goals}</span>
          <i />
          <span key={`r${right.goals}`}>{right.goals}</span>
        </b>
        {right.node}
      </div>
      {view.suddenDeath && <em>Sudden death</em>}
    </div>
  )
}
