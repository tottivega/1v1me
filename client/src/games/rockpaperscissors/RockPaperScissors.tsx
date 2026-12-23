import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BEATS, HANDS, type Hand, type RpsView } from '@shared/games/rockpaperscissors'
import { Fighter, type Mood } from '../../art/Fighter'
import { noise, notes, sfx } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import { moodAfter } from '../../match/sides'
import type { Contender, StageProps } from '../types'
import { HandArt, Sleeve, type Pose } from './Hand'
import styles from './RockPaperScissors.module.css'

const NAME: Record<Hand, string> = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' }
const VERB: Record<Hand, string> = {
  rock: 'crushes',
  paper: 'wraps',
  scissors: 'cut',
}
const KEYS: Record<string, Hand> = {
  r: 'rock',
  p: 'paper',
  s: 'scissors',
  1: 'rock',
  2: 'paper',
  3: 'scissors',
}

/** The reveal in beats: three pumps, the throw, the attack, and the hit. */
const BEAT_MS = [0, 230, 460, 700, 1020, 1200]
const THROW = 3
const ATTACK = 4
const HIT = 5

/** How far the reveal has got. -1 while picking. */
function useBeat(active: boolean, throwNum: number, onBeat: (beat: number) => void): number {
  const [at, setAt] = useState({ throwNum: 0, beat: -1 })
  const listener = useRef(onBeat)
  listener.current = onBeat
  useEffect(() => {
    if (!active) return
    const timers = BEAT_MS.map((ms, beat) =>
      setTimeout(() => {
        setAt({ throwNum, beat })
        listener.current(beat)
      }, ms),
    )
    return () => timers.forEach(clearTimeout)
  }, [active, throwNum])
  if (!active) return -1
  return at.throwNum === throwNum ? at.beat : 0
}

/** Two arms across a dojo counter. */
export default function RockPaperScissors({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<RpsView>) {
  const revealing = view.phase === 'reveal'
  const { throwWinnerId: winnerId } = view
  const winner = winnerId === null ? null : winnerId === me.id ? me : rival
  const winningHand = winnerId ? view.picks[winnerId] : undefined
  const loserId = winnerId === me.id ? rival.id : me.id
  const losingHand = view.picks[loserId]
  const attack = winningHand && losingHand ? winningHand : null

  const beat = useBeat(revealing, view.throwNum, (b) => {
    if (b < THROW) {
      noise({ f: [260, 700], t: 0.1, gain: 0.16 })
      notes({ f: [150 + b * 30, 80], t: 0.14, type: 'sine', gain: 0.5 })
    } else if (b === THROW) sfx.whoosh()
    else if (b === ATTACK && attack === 'scissors') {
      noise({ f: 5200, t: 0.05, gain: 0.3, q: 4 }, { f: 6400, t: 0.05, at: 0.13, gain: 0.35, q: 4 })
    } else if (b === HIT) {
      if (attack === 'rock') {
        sfx.hit()
        noise({ f: [2400, 500], t: 0.24, at: 0.02, gain: 0.3 })
      } else if (attack === 'paper') noise({ f: [2600, 700], t: 0.3, gain: 0.32, q: 0.7 })
      else if (attack === 'scissors') noise({ f: [7000, 1800], t: 0.18, gain: 0.35 })
      if (winner && !watching) (winner === me ? sfx.good : sfx.bad)()
      else if (!winner) notes({ f: [300, 420], t: 0.1, gain: 0.3 }, { f: 300, t: 0.12, at: 0.1 })
    }
  })
  const hit = beat >= HIT

  // Remembered per throw, so the card answers the tap and not the network.
  const [tapped, setTapped] = useState<{ throwNum: number; hand: Hand } | null>(null)
  const chosen = view.picks[me.id] ?? (tapped?.throwNum === view.throwNum ? tapped.hand : undefined)
  const canPick = !watching && !revealing && !result && !chosen
  const choose = (hand: Hand) => {
    if (!canPick || !send('pick', { hand })) return
    setTapped({ throwNum: view.throwNum, hand })
    noise({ f: [900, 260], t: 0.07, gain: 0.35 })
    notes({ f: 392, t: 0.07 }, { f: 587, t: 0.12, at: 0.06 })
  }
  useStageKeys((event) => {
    const hand = KEYS[event.key.toLowerCase()]
    if (hand) choose(hand)
    return !!hand
  })

  // A rival who locks in makes a small, uninformative thud.
  const rivalLocked = view.locked.includes(rival.id)
  useEffect(() => {
    if (rivalLocked && !revealing) notes({ f: [240, 180], t: 0.1, type: 'square', gain: 0.1 })
  }, [rivalLocked, revealing])

  const corner = (player: Contender): CornerProps => {
    const locked = view.locked.includes(player.id) || (player === me && !!chosen)
    const hand = view.picks[player.id]
    let pose: Pose = 'rock'
    if (beat >= THROW) pose = hand ?? 'limp'
    let act = revealing ? (beat >= THROW ? 'throw' : 'pump') : locked ? 'locked' : 'open'
    if (beat >= ATTACK) {
      if (!winnerId) act = hand ? 'tie' : 'none'
      else if (!attack) act = player === winner ? 'cheer' : 'none'
      else act = player === winner ? attack : hit ? `${attack}-lost` : 'brace'
      if (player === winner && attack === 'paper') pose = 'wrap'
      if (player !== winner && attack === 'scissors' && hit) pose = 'cut'
    }
    let mood: Mood = revealing ? 'focus' : locked ? 'focus' : 'idle'
    const taker = winnerId ?? result?.winnerId
    if (hit) mood = taker ? moodAfter(taker, player.id) : 'worried'
    const wins = view.wins[player.id]! - (player === winner && revealing && !hit ? 1 : 0)
    return { player, act, pose, mood, locked, wins, winsNeeded: view.winsNeeded, revealing }
  }
  const left = corner(me)
  const right = corner(rival)

  return (
    <div className={styles.dojo}>
      <div className={styles.scene} data-shake={hit && attack === 'rock'}>
        <Room />
        <div className={styles.lanterns}>
          <Lanterns {...left} />
          <Lanterns {...right} />
        </div>
        <Headline
          {...{ view, me, rival, watching, beat, winner, winningHand, losingHand }}
          chosen={!!chosen}
          champion={[me, rival].find((p) => p.id === result?.winnerId) ?? null}
          decided={!!result}
        />
        {hit && attack !== 'paper' && (attack || !winnerId) && (
          <Burst from={winner === rival} tie={!winner} />
        )}
        <Corner {...left} />
        <Corner {...right} flip />
      </div>
      <div className={styles.counter} data-watching={watching}>
        <i className={styles.plank} />
        {watching ? null : (
          <div className={styles.cards} role="group" aria-label="Pick a hand">
            {HANDS.map((hand, i) => (
              <button
                key={hand}
                type="button"
                className={styles.card}
                data-state={chosen === hand ? 'chosen' : canPick ? 'open' : 'passed'}
                aria-pressed={chosen === hand}
                aria-disabled={!canPick}
                onClick={() => choose(hand)}
                style={{ '--i': i } as CSSProperties}
              >
                <svg viewBox="26 0 214 200" aria-hidden="true">
                  <HandArt pose={hand} side={me.side} bare />
                </svg>
                <span>{NAME[hand]}</span>
                <kbd aria-hidden="true">{NAME[hand][0]}</kbd>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

interface CornerProps {
  player: Contender
  /** Names the motion of the arm. See the stylesheet. */
  act: string
  pose: Pose
  mood: Mood
  locked: boolean
  wins: number
  winsNeeded: number
  revealing: boolean
}

function Corner({
  player,
  act,
  pose,
  mood,
  locked,
  revealing,
  flip = false,
}: CornerProps & { flip?: boolean }) {
  return (
    <div className={styles.corner} data-act={act} data-flip={flip}>
      <svg viewBox="0 0 240 200" className={styles.arm} aria-hidden="true">
        <g className={styles.reach}>
          <g className={styles.hand}>
            <HandArt pose={pose} side={player.side} />
          </g>
          <Sleeve side={player.side} />
        </g>
      </svg>
      <div className={styles.fighter}>
        <Fighter id={player.fighter} side={player.side} mood={mood} />
      </div>
      {!revealing && (
        <span className={styles.status} data-locked={locked}>
          <i>{locked ? 'Locked in' : 'Thinking'}</i>
        </span>
      )}
    </div>
  )
}

function Lanterns({ player, wins, winsNeeded }: CornerProps) {
  return (
    <span
      className={styles.pair}
      role="img"
      aria-label={`${player.nickname} has won ${wins} of ${winsNeeded} throws`}
    >
      {Array.from({ length: winsNeeded }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 60 120"
          className={styles.lantern}
          data-lit={i < wins}
          aria-hidden="true"
        >
          <path d="M30-200V48" stroke="#1b1340" strokeWidth="4" />
          <rect x="18" y="44" width="24" height="10" rx="3" fill="#1b1340" />
          <rect
            x="6"
            y="52"
            width="48"
            height="50"
            rx="20"
            fill={i < wins ? '#ffd22e' : `var(--${player.side}-pale)`}
            stroke="#1b1340"
            strokeWidth="5"
          />
          {i < wins ? (
            <path
              d="m30 62 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z"
              fill={`var(--${player.side})`}
              stroke="#1b1340"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          ) : (
            <path d="M9 69h42M9 85h42" stroke="#1b1340" strokeWidth="2.5" opacity=".35" />
          )}
          <rect x="19" y="100" width="22" height="8" rx="3" fill="#1b1340" />
          <path
            d="M30 108v12"
            stroke={`var(--${player.side})`}
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </span>
  )
}

interface HeadlineProps {
  view: RpsView
  me: Contender
  rival: Contender
  watching: boolean
  beat: number
  winner: Contender | null
  winningHand: Hand | undefined
  losingHand: Hand | undefined
  chosen: boolean
  decided: boolean
  /** Who took the round, once it is over. */
  champion: Contender | null
}

function Headline(props: HeadlineProps) {
  const [big, small] = words(props)
  return (
    <div className={styles.headline} role="status">
      <strong
        key={big}
        data-shout={props.beat >= 0 && props.beat < HIT}
        data-long={big.length > 18}
      >
        {big}
      </strong>
      {small && <span key={small}>{small}</span>}
    </div>
  )
}

function words({
  view,
  me,
  rival,
  watching,
  beat,
  winner,
  winningHand,
  losingHand,
  chosen,
  decided,
  champion,
}: HeadlineProps): [string, string?] {
  if (beat < 0) {
    if (watching) return [`Throw ${view.throwNum}`, 'Both pick in secret']
    if (chosen) return ['Locked in', `Waiting for ${rival.nickname}`]
    return ['Pick your hand', `First to ${view.winsNeeded} throws`]
  }
  if (beat < THROW) return [NAME[HANDS[beat]!]]
  if (beat < HIT) return ['Show!']
  if (!winner) {
    const taker =
      champion && (champion === me && !watching ? 'You take' : `${champion.nickname} takes`)
    const afterTie = taker ? `${taker} the round` : decided ? 'Still nothing in it' : 'Throw again'
    return [view.locked.length === 0 ? 'Nobody picked' : 'Tie', afterTie]
  }
  const who = winner === me && !watching ? 'You take' : `${winner.nickname} takes`
  const prize = `${who} the ${decided ? 'round' : 'throw'}`
  if (winningHand && losingHand) {
    return [`${NAME[winningHand]} ${VERB[winningHand]} ${BEATS[winningHand]}`, prize]
  }
  const slow = winner === me ? rival : me
  return [slow === me && !watching ? 'You did not pick' : `${slow.nickname} did not pick`, prize]
}

/** Comic impact, where the hands meet. */
function Burst({ from, tie }: { from: boolean; tie: boolean }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={styles.burst}
      data-from={tie ? 'mid' : from ? 'right' : 'left'}
      aria-hidden="true"
    >
      <path
        d="m100 6 16 44 38-30-12 46 50-4-40 34 40 28-50 0 16 48-40-28-18 50-18-50-40 28 16-48-50 0 40-28L8 62l50 4-12-46 38 30Z"
        fill="#ffd22e"
        stroke="#1b1340"
        strokeWidth="7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Paper screens, a red sun and one heavy beam. */
function Room() {
  return (
    <div className={styles.room} aria-hidden="true">
      <i className={styles.screen} />
      <i className={styles.screen} data-side="right" />
      <i className={styles.sun} />
      <i className={styles.beam} />
    </div>
  )
}
