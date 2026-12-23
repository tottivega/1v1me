import { useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react'
import type { CoinFlipView, Side } from '@shared/games/coinflip'
import { noise, notes } from '../../lib/sound'
import { CoinFace } from './faces'
import styles from './CoinFlip.module.css'

/** Flat pieces that make up the milled edge. */
const RIDGES = 32

/** Seconds: the drop, two bounces, then rattling to a stop. */
const DROP = 0.4
const BOUNCES = [
  { from: DROP, time: 0.42, height: 0.3 },
  { from: DROP + 0.42, time: 0.22, height: 0.07 },
] as const
const FLAT = DROP + 0.42 + 0.22
const RATTLE = 0.6

/** Degrees per second: idling before the call, fresh off the thumb, hanging in the air. */
const IDLE_SPIN = 70
const TOSS_SPIN = 1500
const HANG_SPIN = 430

interface Props {
  phase: CoinFlipView['phase']
  result: Side | null
  /** Moved along with the coin: `--h` is its height, `--cam` how far the camera
   * tilts up, `--fore` how far it has come forward to lie at our feet. */
  scene: RefObject<HTMLElement | null>
  /** Where the camera rests. Without controls to clear, it sits closer. */
  restCam: number
  onImpact: (strength: number) => void
  onSettled: () => void
}

/**
 * A real solid coin, driven frame by frame. Nobody knows the result while it is
 * up, so it hangs there spinning for as long as it takes. When the result comes
 * in, it drops from whatever angle it has and turns just far enough to land on it.
 */
export function Coin({ phase, result, scene, restCam, onImpact, onSettled }: Props) {
  const spin = useRef<HTMLDivElement>(null)
  const motion = useRef({ angle: 0, height: 0.1, cam: restCam, fore: 0 })
  const callbacks = useRef({ onImpact, onSettled })
  callbacks.current = { onImpact, onSettled }
  /** Mounted into a finished toss: show where it lies, do not replay it. */
  const arrivedLate = useRef(phase === 'landed')

  useLayoutEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const m = motion.current
    const start = performance.now()
    const from = { ...m }
    const facing = result === 'tails' ? 180 : 0
    // At least two turns on the way down, then on to the side that won.
    const least = from.angle + (calm ? 0 : 720)
    const target = least + ((((facing - least) % 360) + 360) % 360)
    let last = start
    let frame = 0
    let bounced = 0
    let settled = false

    const draw = (tilt: number, sway = 0) => {
      const el = scene.current
      if (!el || !spin.current) return
      el.style.setProperty('--h', m.height.toFixed(4))
      el.style.setProperty('--cam', (calm ? restCam : m.cam).toFixed(4))
      el.style.setProperty('--fore', m.fore.toFixed(4))
      spin.current.style.transform = `rotateX(${tilt}deg) rotateZ(${sway}deg) rotateX(${m.angle}deg)`
    }

    const tick = (now: number) => {
      const t = (now - start) / 1000
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      if (phase === 'call') {
        m.angle += IDLE_SPIN * dt
        m.height = 0.1 + Math.sin(t * 2.4) * 0.018
        draw(8)
      } else if (phase === 'air') {
        const rise = Math.min(1, t / 0.95)
        const eased = 1 - (1 - rise) ** 2.4
        m.height = from.height + (1 - from.height) * eased + Math.sin(t * 3) * 0.015 * rise
        m.cam = from.cam + (1 - from.cam) * eased
        const speed = calm ? 90 : HANG_SPIN + (TOSS_SPIN - HANG_SPIN) * (1 - rise) ** 1.3
        const half = Math.floor(m.angle / 180)
        m.angle += speed * dt
        if (!calm && Math.floor(m.angle / 180) !== half) {
          noise({ f: 2400 - rise * 900, t: 0.045, gain: 0.05 + rise * 0.05, q: 3 })
        }
        draw(8, Math.sin(t * 1.7) * 7)
      } else {
        const turn = Math.min(1, t / FLAT)
        m.angle = from.angle + (target - from.angle) * (1 - (1 - turn) ** 1.5)
        m.fore = Math.min(1, t / FLAT)
        m.cam = 0.5 + (from.cam - 0.5) * (1 - Math.min(1, t / 0.7)) ** 2
        const bounce = BOUNCES.findLast((b) => t >= b.from)
        if (!bounce) m.height = from.height * (1 - (t / DROP) ** 2)
        else {
          const u = Math.min(1, (t - bounce.from) / bounce.time)
          m.height = 4 * bounce.height * u * (1 - u)
        }
        const hits = t >= FLAT ? 3 : t >= BOUNCES[1].from ? 2 : t >= DROP ? 1 : 0
        while (bounced < hits) callbacks.current.onImpact(++bounced)
        // Lying down, it rattles round its rim, faster and lower like a real one.
        const left = Math.max(0, 1 - (t - FLAT) / RATTLE)
        const rattle = t < FLAT ? 0 : left ** 1.6 * 13
        const phaseAngle = (t - FLAT) * 26 + (1 - left) ** 2 * 14
        const lying = Math.min(1, t / DROP)
        draw(8 + 34 * lying + Math.sin(phaseAngle) * rattle, Math.cos(phaseAngle) * rattle * 0.6)
        if (t >= FLAT && !settled) {
          settled = true
          callbacks.current.onSettled()
        }
        if (t >= FLAT + RATTLE) return
      }
      frame = requestAnimationFrame(tick)
    }

    if (phase === 'landed' && arrivedLate.current) {
      Object.assign(m, { angle: facing, height: 0, cam: 0.5, fore: 1 })
      draw(42)
      callbacks.current.onSettled()
      return
    }
    tick(start)
    return () => cancelAnimationFrame(frame)
  }, [phase, result, scene, restCam])

  // The thumb.
  const before = useRef(phase)
  useEffect(() => {
    if (phase === 'air' && before.current === 'call') {
      notes(
        { f: 2093, t: 0.7, type: 'sine', gain: 0.2 },
        { f: 3136, t: 0.5, type: 'sine', gain: 0.12 },
        { f: [300, 900], t: 0.14, gain: 0.3 },
      )
      noise({ f: [400, 3000], t: 0.4, gain: 0.25, q: 2 })
    }
    before.current = phase
  }, [phase])

  return (
    <div className={styles.flight} aria-hidden="true">
      <div className={styles.solid} ref={spin}>
        {Array.from({ length: RIDGES }, (_, i) => (
          <i
            key={i}
            className={styles.ridge}
            style={{ '--turn': `${(i * 360) / RIDGES}deg` } as CSSProperties}
          />
        ))}
        <CoinFace side="heads" className={styles.front} />
        <CoinFace side="tails" className={styles.back} />
      </div>
    </div>
  )
}
