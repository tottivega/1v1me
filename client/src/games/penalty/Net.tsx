import { useEffect, useRef } from 'react'
import type { Zone } from '@shared/games/penalty'
import styles from './Penalty.module.css'

const COLUMNS = 18
const ROWS = 9
const W = 300
const H = 160

const wantsStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The mesh, pushed out around one point. The back of the net is smaller than the front. */
function mesh(x: number, y: number, push: number): string {
  const point = (column: number, row: number) => {
    const px = (column / COLUMNS) * W
    const py = (row / ROWS) * H
    const distance = Math.hypot((px - x) * 0.9, py - y)
    const pull = push * Math.exp(-((distance / 42) ** 2))
    // Threads crowd towards the ball and hang below it.
    return `${(px + (x - px) * pull * 0.55).toFixed(1)} ${(py + (y - py) * pull * 0.55 + pull * 7).toFixed(1)}`
  }
  let d = ''
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++)
      d += `${column ? 'L' : 'M'}${point(column, row)}`
  }
  for (let column = 0; column <= COLUMNS; column++) {
    for (let row = 0; row <= ROWS; row++) d += `${row ? 'L' : 'M'}${point(column, row)}`
  }
  return d
}

const AT: Record<Zone, [number, number]> = { left: [42, 72], center: [150, 54], right: [258, 72] }
const FLAT = mesh(0, 0, 0)

/** Bulges and settles where the ball struck it. */
export function Net({ struck }: { struck: Zone | null }) {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    const element = path.current
    if (!element) return
    if (!struck) {
      element.setAttribute('d', FLAT)
      return
    }
    const [x, y] = AT[struck]
    if (wantsStill()) {
      element.setAttribute('d', mesh(x, y, 0.7))
      return
    }
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = (now - start) / 1000
      if (t > 1.3) return element.setAttribute('d', FLAT)
      const push = 1.5 * Math.exp(-3.4 * t) * Math.cos(t * 13) * Math.min(1, t * 22 + 0.3)
      element.setAttribute('d', mesh(x, y, push))
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [struck])
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={styles.net}
      aria-hidden="true"
    >
      <path d={`M0 0H${W}V${H}H0Z`} fill="#1b1340" opacity=".34" />
      <path
        ref={path}
        fill="none"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        opacity=".8"
      />
    </svg>
  )
}
