import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { SIDES, type CoinFlipView, type Side } from '@shared/games/coinflip'
import { Fighter, type Mood } from '../../art/Fighter'
import { moodAfter } from '../../match/sides'
import { noise, notes, sfx } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import type { Contender, StageProps } from '../types'
import { Coin } from './Coin'
import { CoinFace } from './faces'
import { Backdrop, FlowerBeds, Plaza } from './Park'
import styles from './CoinFlip.module.css'

const WORD: Record<Side, string> = { heads: 'Heads', tails: 'Tails' }
const other = (side: Side): Side => (side === 'heads' ? 'tails' : 'heads')

/** One coin over a sunny square. First to call takes a side, the other gets the rest. */
export default function CoinFlip({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<CoinFlipView>) {
  const { phase, sides, callerId } = view
  const scene = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const [dust, setDust] = useState(0)
  const [settled, setSettled] = useState(false)
  /** What I tapped, until the rules say who was first. */
  const [asked, setAsked] = useState<Side | null>(null)
  const canCall = phase === 'call' && !watching && !result

  const call = (side: Side) => {
    if (!canCall || asked || !send('call', { side })) return
    setAsked(side)
    sfx.tap()
  }
  useEffect(() => {
    if (!asked || phase !== 'call') return
    // Lost on the way, as when the connection drops: let them ask again.
    const timer = setTimeout(() => setAsked(null), 1200)
    return () => clearTimeout(timer)
  }, [asked, phase])

  useStageKeys((event) => {
    const key = event.key.toLowerCase()
    if (['arrowleft', 'h', '1'].includes(key)) call('heads')
    else if (['arrowright', 't', '2'].includes(key)) call('tails')
    else return false
    return true
  })

  const onImpact = useCallback((hit: number) => {
    const force = [1, 0.5, 0.25][hit - 1]!
    noise({ f: [700, 160], t: 0.12, gain: 0.6 * force })
    notes(
      { f: [130, 48], t: 0.2, type: 'sine', gain: 0.8 * force },
      { f: 1760, t: 0.5, type: 'sine', gain: 0.16 * force },
      { f: 2637, t: 0.35, type: 'sine', gain: 0.1 * force },
    )
    if (hit > 2) return
    setDust(hit)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const px = 11 * force
    world.current?.animate(
      [
        { transform: 'none' },
        { transform: `translate(${px * 0.3}px, ${px}px)` },
        { transform: `translate(${-px * 0.4}px, ${-px * 0.6}px)` },
        { transform: `translate(${px * 0.2}px, ${px * 0.3}px)` },
        { transform: 'none' },
      ],
      { duration: 260 },
    )
  }, [])
  const onSettled = useCallback(() => {
    setSettled(true)
    notes(...[0, 0.07, 0.13, 0.18, 0.22].map((at) => ({ f: 2349, t: 0.05, at, gain: 0.07 })))
  }, [])

  const decided = settled && !!result
  const restCam = watching ? 0.5 : 0
  return (
    <div
      ref={scene}
      className={styles.park}
      data-phase={phase}
      style={{ '--h': 0.1, '--cam': restCam, '--fore': 0 } as CSSProperties}
    >
      <div ref={world} className={styles.world}>
        <Backdrop />
        <div className={styles.ground}>
          <Plaza />
          <div className={styles.shadow} aria-hidden="true" />
          <Corner player={me} view={view} decided={decided} result={result} />
          <Corner player={rival} view={view} decided={decided} result={result} mirrored />
          {dust > 0 && <Dust key={dust} small={dust > 1} />}
        </div>
        <FlowerBeds />
        <Coin
          phase={phase}
          result={view.result}
          scene={scene}
          restCam={restCam}
          onImpact={onImpact}
          onSettled={onSettled}
        />
      </div>
      <p className={styles.banner} role="status" key={`${phase}${settled}`}>
        <strong data-long={headline().length > 18}>{headline()}</strong>
        <span>{detail()}</span>
      </p>
      {!watching && (
        <div className={styles.controls} data-open={phase === 'call'}>
          {SIDES.map((side) => (
            <button
              key={side}
              type="button"
              className={styles.call}
              disabled={!canCall || (!!asked && asked !== side)}
              data-asked={asked === side}
              data-side={side}
              onPointerDown={(event) => {
                if (event.button === 0) call(side)
              }}
              // Pointers were handled above; this is Enter, Space and screen readers.
              onClick={(event) => event.detail === 0 && call(side)}
            >
              <CoinFace side={side} />
              <span>{WORD[side]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )

  function headline(): string {
    if (settled && view.result) return `${WORD[view.result]}!`
    if (!sides) return watching ? 'Who calls it?' : 'Call it!'
    if (!callerId) return 'Nobody called'
    return `${nameOf(callerId)} called ${sides[callerId]}`
  }

  function detail(): string {
    if (settled && result?.winnerId) {
      const id = result.winnerId
      return id === me.id && !watching ? 'You win the toss' : `${nameOf(id)} wins the toss`
    }
    if (!sides) return watching ? 'First to call picks a side' : 'First to call picks the side'
    if (callerId) {
      const rest = callerId === me.id ? rival : me
      const own = rest.id === me.id && !watching
      return `${own ? 'You get' : `${rest.nickname} gets`} ${other(sides[callerId]!)}`
    }
    return `${nameOf(me.id)} ${watching ? 'gets' : 'get'} ${sides[me.id]}`
  }

  function nameOf(id: string): string {
    if (id !== me.id) return rival.nickname
    return watching ? me.nickname : 'You'
  }
}

interface CornerProps {
  player: Contender
  view: CoinFlipView
  decided: boolean
  result: StageProps<CoinFlipView>['result']
  mirrored?: boolean
}

/** A fighter at their stand, with the side they are rooting for on the front. */
function Corner({ player, view, decided, result, mirrored }: CornerProps) {
  const { phase, callerId, sides } = view
  const side = sides?.[player.id]
  const won = decided && result?.winnerId === player.id
  const lost = decided && !!result?.winnerId && !won
  let mood: Mood = 'focus'
  if (decided && result) mood = moodAfter(result.winnerId, player.id)
  else if (phase !== 'call') mood = 'worried'
  const look = phase === 'air' ? { x: 0.5, y: -1 } : { x: 0.9, y: 0.4 }
  return (
    <section
      className={styles.corner}
      data-side={player.side}
      data-mirrored={!!mirrored}
      data-won={won}
      data-lost={lost}
      aria-label={side ? `${player.nickname} has ${side}` : player.nickname}
    >
      {won && <Confetti />}
      <div className={styles.fighter}>
        <Fighter id={player.fighter} side={player.side} mood={mood} look={look} flip={mirrored} />
      </div>
      {lost && <Rain />}
      <div className={styles.stand}>
        <div className={styles.card} key={side ?? 'none'} data-dealt={!!side}>
          {side ? <CoinFace side={side} /> : <b>?</b>}
          {side && <span>{WORD[side]}</span>}
        </div>
      </div>
      {callerId === player.id && <em className={styles.tag}>Called it</em>}
    </section>
  )
}

function Dust({ small }: { small: boolean }) {
  return (
    <div className={styles.dust} data-small={small} aria-hidden="true">
      {[-1, -0.72, -0.4, 0.4, 0.72, 1].map((x, i) => (
        <i key={x} style={{ '--x': x, '--s': 0.7 + (i % 3) * 0.25 } as CSSProperties} />
      ))}
    </div>
  )
}

function Confetti() {
  return (
    <div className={styles.confetti} aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => (
        <i
          key={i}
          style={
            {
              '--x': ((i * 47) % 100) / 50 - 1,
              '--y': 0.55 + ((i * 29) % 45) / 100,
              '--r': `${(i * 67) % 360}deg`,
              '--c': ['#ffd22e', '#ff4f8b', '#1fbf6b', '#fff', '#8b6bff'][i % 5],
              '--d': `${(i % 6) * 40}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

/** The only cloud in the sky that rains, and it found you. */
function Rain() {
  return (
    <svg viewBox="0 0 160 190" className={styles.rain} aria-hidden="true">
      {[34, 62, 90, 118].map((x, i) => (
        <path
          key={x}
          d={`M${x} 74l-7 20`}
          stroke="#2f8fe0"
          strokeWidth="7"
          strokeLinecap="round"
          style={{ animationDelay: `${i * -0.17}s` }}
        />
      ))}
      <path
        d="M30 62a22 22 0 0 1-2-44 32 32 0 0 1 58-6 26 26 0 0 1 40 14 19 19 0 0 1 4 36Z"
        fill="#8a94bd"
        stroke="#1b1340"
        strokeWidth="6"
        strokeLinejoin="round"
      />
    </svg>
  )
}
