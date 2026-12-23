import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { KaboomView } from '@shared/games/kaboom'
import { Fighter, type Mood } from '../../art/Fighter'
import { noise, notes } from '../../lib/sound'
import { useStageKeys } from '../../lib/useStageKeys'
import { remaining } from '../../lib/useCountdown'
import { moodAfter } from '../../match/sides'
import { useStore, type Countdown } from '../../store'
import type { Contender, StageProps } from '../types'
import { Blast, Soot } from './Blast'
import { Shop } from './Shop'
import { Cutters, WIRES, WireArt } from './wires'
import styles from './Kaboom.module.css'

/** The live wire fizzes this long before it goes off. Everyone needs time to realize. */
const DREAD_MS = 650

const snip = () => {
  noise({ f: [5200, 2400], t: 0.04, gain: 0.5 }, { f: [2600, 900], t: 0.05, at: 0.05, gain: 0.4 })
  notes({ f: [760, 280], t: 0.09, at: 0.03, type: 'square', gain: 0.12 })
}

const LOST_MS = 1500

/** A bomb in a china shop. Eight wires, one of them live. */
export default function Kaboom({
  view,
  me,
  rival,
  watching,
  send,
  countdown,
  result,
}: StageProps<KaboomView>) {
  const { cuts, phase, turnId } = view
  /** The wire I just cut, until the rules confirm it. */
  const [pending, setPending] = useState<number | null>(null)
  const [blown, setBlown] = useState(false)
  const boom = phase === 'boom'
  const last = phase === 'cut' ? null : (cuts.at(-1)?.wire ?? null)
  const active = turnId === me.id ? me : rival
  const mine = !watching && turnId === me.id
  const canCut = mine && phase === 'cut' && pending === null && !result

  const cut = (wire: number) => {
    if (!canCut || cuts.some((c) => c.wire === wire)) return
    if (!send('cut', { wire })) return
    setPending(wire)
    snip()
  }

  useEffect(() => {
    if (pending === null) return
    // Lost on the way, as when the connection drops: let them cut again.
    const timer = setTimeout(() => setPending(null), LOST_MS)
    return () => clearTimeout(timer)
  }, [pending])

  // A cut lands: mine has already been heard, the rival's has not.
  const count = cuts.length
  const seen = useRef(count)
  const heard = useRef(false)
  heard.current = pending !== null
  useEffect(() => {
    if (count === seen.current) return
    seen.current = count
    if (!heard.current) snip()
    setPending(null)
    if (!boom) notes({ f: 587, t: 0.1, at: 0.22 }, { f: 880, t: 0.2, at: 0.32 })
  }, [count, boom])

  useEffect(() => {
    if (!boom) return
    noise({ f: [3000, 7000], t: DREAD_MS / 1000, gain: 0.28 })
    notes({ f: [180, 1100], t: DREAD_MS / 1000, type: 'sawtooth', gain: 0.1 })
    const timer = setTimeout(() => {
      setBlown(true)
      noise(
        { f: [1400, 50], t: 1.3, gain: 1, type: 'lowpass' },
        { f: [5000, 700], t: 0.4, gain: 0.5 },
      )
      notes({ f: [120, 28], t: 1.1, type: 'sine', gain: 0.9 })
      // The shelves, a moment later.
      noise(
        ...[0.35, 0.47, 0.55, 0.7, 0.86, 1.05].map((at, i) => ({
          f: 3800 + i * 500,
          t: 0.09,
          at,
          gain: 0.3,
          q: 7,
        })),
      )
    }, DREAD_MS)
    return () => clearTimeout(timer)
  }, [boom])

  // Number keys pick a wire, as they are labelled.
  useStageKeys((event) => {
    const wire = Number(event.key) - 1
    if (!WIRES[wire]) return false
    cut(wire)
    return true
  })

  const moodOf = (id: string): Mood => {
    if (blown) return moodAfter(result?.winnerId ?? null, id)
    if (boom) return 'worried'
    if (phase === 'safe') return id === turnId ? 'happy' : 'worried'
    return id === turnId ? 'focus' : 'worried'
  }
  const left = WIRES.length - cuts.length

  let title = mine ? 'Your turn' : `${active.nickname}’s turn`
  let hint = mine ? 'Cut a wire' : watching ? 'Choosing a wire' : 'Stay down'
  if (boom) {
    title = 'Uh oh'
    hint = 'That was the live one'
  } else if (phase === 'safe') {
    title = 'Safe!'
    hint = left === 1 ? 'Only the live one is left' : `${left} wires left`
  }

  const stand = (player: Contender, side: 'left' | 'right') => {
    const working = player.id === turnId && !blown
    return (
      <div className={`${styles.stand} ${styles[side]}`} data-active={working} data-blown={blown}>
        <div className={styles.fighter}>
          <div className={styles.charred} data-charred={blown && result?.winnerId !== player.id}>
            <Fighter
              id={player.fighter}
              side={player.side}
              mood={moodOf(player.id)}
              look={{ x: 0.7, y: working ? 0.5 : 0.1 }}
              flip={side === 'right'}
            />
          </div>
          {blown && <Soot heavy={result?.winnerId !== player.id} />}
        </div>
        {working && phase === 'cut' && (
          <Cutters className={styles.tool} left={styles.jawL} right={styles.jawR} />
        )}
      </div>
    )
  }

  return (
    <div className={styles.stage} data-boom={boom} data-blown={blown}>
      <div className={styles.room}>
        <Shop rattle={phase === 'safe' ? count : 0} blown={blown} />
        {stand(me, 'left')}
        {stand(rival, 'right')}
        <div className={styles.bomb} data-dread={boom}>
          <Shell countdown={countdown} lit={!boom} />
          {!blown && (
            <>
              <p className={styles.odds} aria-label={`${left} wires left, one is live`}>
                {boom ? '!!!' : `1 in ${left}`}
              </p>
              <div className={styles.hatch} role="group" aria-label="Wires" data-mine={canCut}>
                {WIRES.map((wire, i) => {
                  const by = cuts.find((c) => c.wire === i)
                  const isCut = !!by || pending === i
                  const cutter = by ? (by.playerId === me.id ? me : rival) : isCut ? me : null
                  return (
                    <button
                      key={wire.name}
                      type="button"
                      className={styles.wire}
                      aria-label={`Wire ${i + 1}, ${wire.name}${isCut ? ', cut' : ''}`}
                      disabled={!canCut || isCut}
                      data-cut={isCut}
                      data-live={boom && view.liveWire === i}
                      onPointerDown={(event) => {
                        if (event.button === 0) cut(i)
                      }}
                      onClick={(event) => event.detail === 0 && cut(i)}
                    >
                      <WireArt
                        index={i}
                        cut={isCut}
                        classes={{ svg: styles.strand, upper: styles.upper, lower: styles.lower }}
                      />
                      <b
                        className={styles.tag}
                        style={
                          cutter
                            ? ({
                                background: `var(--${cutter.side})`,
                                color: '#fff',
                              } as CSSProperties)
                            : undefined
                        }
                      >
                        {i + 1}
                      </b>
                      {(pending === i || last === i) && (
                        <Cutters className={styles.snip} left={styles.shutL} right={styles.shutR} />
                      )}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
        {blown && <Blast />}
      </div>
      {!blown && (
        <div
          key={`${title}${count}`}
          className={styles.banner}
          role="status"
          data-side={active === me ? 'left' : 'right'}
          data-tone={boom ? 'boom' : phase === 'safe' ? 'safe' : 'turn'}
          style={{ '--turn': `var(--${active.side})` } as CSSProperties}
        >
          <strong data-long={title.length > 14}>{title}</strong>
          <span>{hint}</span>
        </div>
      )}
    </div>
  )
}

/** Runs along the fuse in this board's units. */
const FUSE = 'M250 34C250 0 212-6 222-30s46-22 70-10 34 4 48-8'

/** The bomb itself, with a fuse that burns down as the turn runs out. */
function Shell({ countdown, lit }: { countdown: Countdown | null; lit: boolean }) {
  const frozenAt = useStore((s) => s.frozenAt)
  const cord = useRef<SVGPathElement>(null)
  const burnt = useRef<SVGPathElement>(null)
  const spark = useRef<SVGGElement>(null)
  useEffect(() => {
    const path = cord.current
    if (!path) return
    const length = path.getTotalLength()
    let frame = 0
    const draw = () => {
      const left = remaining(countdown, frozenAt)
      const part = left === null ? 1 : left / countdown!.totalMs
      const { x, y } = path.getPointAtLength(length * part)
      spark.current?.setAttribute('transform', `translate(${x} ${y})`)
      for (const line of [path, burnt.current]) {
        line?.setAttribute('stroke-dasharray', `${length * part} ${length}`)
      }
      if (left !== null && frozenAt === null) frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [countdown, frozenAt])
  return (
    <svg viewBox="0 0 500 500" className={styles.shell} aria-hidden="true">
      <path
        ref={burnt}
        d={FUSE}
        fill="none"
        stroke="#1b1340"
        strokeWidth="19"
        strokeLinecap="round"
      />
      <path
        ref={cord}
        d={FUSE}
        fill="none"
        stroke="#f3d9a6"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M196 20h108v52H196Z"
        fill="#8d9bc4"
        stroke="#1b1340"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <circle cx="250" cy="270" r="222" fill="#3a2f66" stroke="#1b1340" strokeWidth="10" />
      <path d="M407 113A222 222 0 1 1 93 427 240 240 0 0 0 407 113Z" fill="#2a2150" />
      <path
        d="M72 214c14-54 46-92 94-114"
        fill="none"
        stroke="#fff"
        strokeWidth="17"
        strokeLinecap="round"
        opacity=".6"
      />
      <g ref={spark}>
        {lit && (
          <g className={styles.spark}>
            <path
              d="m0-34 8 20 20-10-8 20 22 8-22 8 6 22-20-12-10 20-8-22-22 6 12-18-20-10 22-4-6-22 18 12Z"
              fill="#ffd22e"
              stroke="#1b1340"
              strokeWidth="6"
              strokeLinejoin="round"
            />
            <circle r="8" fill="#fff" />
          </g>
        )}
      </g>
    </svg>
  )
}
