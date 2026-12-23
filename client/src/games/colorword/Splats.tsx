import { memo, useState, type CSSProperties } from 'react'
import { COLORS, type ColorName } from '@shared/games/colorword'
import { PAINT } from './paint'
import styles from './ColorWord.module.css'

/** Where thrown paint starts, in percent of the room. */
export interface Origin {
  x: number
  y: number
}

/** Left half of the wall, in percent. The rival's half mirrors it. Later cards wrap around. */
const SPOTS = [
  [16, 15, 15],
  [6, 44, 12],
  [27, 8, 11],
  [21, 55, 13],
  [4, 22, 11],
  [31, 66, 11],
  [12, 68, 14],
  [38, 4, 10],
  [24, 33, 12],
  [2, 6, 13],
  [40, 70, 9],
  [13, 34, 11],
  [29, 47, 9],
  [1, 60, 10],
  [46, 7, 9],
  [18, 80, 11],
  [9, 55, 9],
  [35, 20, 10],
] as const

/**
 * Every solved card leaves its paint on the wall. The view only holds counts,
 * so the exact colours are remembered here and made up after a reload.
 */
export const Splats = memo(function Splats({
  mine,
  theirs,
  word,
  origin,
  flood,
}: {
  mine: number
  theirs: number
  word: ColorName | null
  origin: Origin | null
  /** Set once somebody won: their colour takes the wall. */
  flood: string | null
}) {
  const [start] = useState({ mine, theirs })
  const [thrown, setThrown] = useState<{
    at: number
    word: ColorName | null
    list: { color: ColorName; from: Origin | null }[]
  }>({ at: mine, word, list: [] })
  if (thrown.at !== mine) {
    const color = thrown.word ?? 'pink'
    setThrown({ at: mine, word, list: [...thrown.list, { color, from: origin }] })
  }
  return (
    <div className={styles.splats} aria-hidden="true">
      {Array.from({ length: Math.min(mine, SPOTS.length) }, (_, i) => {
        const known = thrown.list[i - start.mine]
        return (
          <Splat
            key={`a${i}`}
            index={i}
            color={PAINT[known?.color ?? COLORS[(i * 5 + 1) % 6]!].fill}
            from={known?.from ?? null}
          />
        )
      })}
      {Array.from({ length: Math.min(theirs, SPOTS.length) }, (_, i) => (
        <Splat
          key={`b${i}`}
          index={i}
          mirrored
          color={PAINT[COLORS[(i * 5 + 4) % 6]!].fill}
          from={i < start.theirs ? null : { x: 88, y: 50 }}
        />
      ))}
      {flood &&
        FLOOD.map(([x, y, size, delay], i) => (
          <i
            key={i}
            className={styles.flood}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: `${size}cqmax`,
              animationDelay: `${delay}s`,
            }}
          >
            <SplatShape shape={i} fill={flood} />
          </i>
        ))}
    </div>
  )
})

const FLOOD = [
  [14, 26, 34, 0.02],
  [86, 30, 36, 0.13],
  [50, 10, 32, 0.22],
  [24, 74, 36, 0.3],
  [78, 78, 34, 0.38],
] as const

function Splat({
  index,
  color,
  from,
  mirrored = false,
}: {
  index: number
  color: string
  from: Origin | null
  mirrored?: boolean
}) {
  const [x, y, size] = SPOTS[index]!
  const left = mirrored ? 100 - x : x
  const style = {
    left: `${left}%`,
    top: `${y}%`,
    width: `${size}cqmax`,
    rotate: `${(index * 67) % 360}deg`,
  }
  const flight = from && {
    left: `${left}%`,
    top: `${y}%`,
    background: color,
    '--dx': `${from.x - left}cqw`,
    '--dy': `${from.y - y}cqh`,
  }
  return (
    <>
      <i className={styles.splat} data-thrown={!!from} style={style}>
        <SplatShape shape={index} fill={color} />
      </i>
      {flight && <i className={styles.blob} style={flight as CSSProperties} />}
    </>
  )
}

export function SplatShape({ shape, fill }: { shape: number; fill: string }) {
  const { body, drops } = SHAPES[shape % SHAPES.length]!
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <g fill={fill} stroke="#1b1340" strokeWidth="5" strokeLinejoin="round">
        {drops.map(([x, y, r]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
        ))}
        <path d={body} />
      </g>
      <path
        d="M70 78c6-10 14-15 25-17"
        fill="none"
        stroke="#fff"
        strokeWidth="8"
        strokeLinecap="round"
      />
    </svg>
  )
}

const SHAPES = [3, 11, 29, 47].map(makeSplat)

/** A round puddle with arms of uneven length, plus a few loose drops. */
function makeSplat(seed: number) {
  const chance = (n: number) => {
    const v = Math.sin(seed * 12.99 + n * 78.23) * 43758.5
    return v - Math.floor(v)
  }
  const arms = 9
  const points: [number, number][] = []
  const drops: [number, number, number][] = []
  const at = (angle: number, r: number): [number, number] => [
    Math.round((100 + Math.cos(angle) * r) * 10) / 10,
    Math.round((100 + Math.sin(angle) * r) * 10) / 10,
  ]
  for (let i = 0; i < arms; i++) {
    const angle = ((i + chance(i) * 0.35) / arms) * Math.PI * 2
    const reach = 64 + chance(i + 20) * 26
    // Two points at the tip make it round instead of sharp.
    points.push(at(angle - 0.12, reach), at(angle + 0.12, reach), at(angle + 0.36, 47))
    if (chance(i + 40) > 0.62) drops.push([...at(angle, reach + 15), 4 + chance(i + 60) * 4])
  }
  const n = points.length
  let body = `M${points[0]!.join(' ')}`
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((d) => points[(i + d + n) % n]!)
    const c1 = [p1![0] + (p2![0] - p0![0]) / 6, p1![1] + (p2![1] - p0![1]) / 6]
    const c2 = [p2![0] - (p3![0] - p1![0]) / 6, p2![1] - (p3![1] - p1![1]) / 6]
    body += `C${[...c1, ...c2, ...p2!].map((v) => v.toFixed(1)).join(' ')}`
  }
  return { body: `${body}Z`, drops }
}
