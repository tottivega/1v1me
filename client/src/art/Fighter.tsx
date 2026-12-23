import { useId, type CSSProperties, type ReactNode } from 'react'
import type { FighterId } from '@shared/catalog'
import styles from './Fighter.module.css'

export type Mood = 'idle' | 'focus' | 'happy' | 'worried' | 'hurt'
export type Side = 'blue' | 'orange'

interface Species {
  name: string
  skin: string
  shade: string
  /** Outline of the head, on a 200 x 200 board. */
  head: string
  /** Ears, horns and anything else behind the head. */
  behind?: ReactNode
  /** Markings painted on the head and clipped to it. */
  markings?: ReactNode
  /** Muzzle, nose, beak: drawn above the markings, below the eyes. */
  muzzle?: ReactNode
  /** Drawn last. */
  front?: ReactNode
  eyes?: { x: number; y: number; rx: number; ry: number }
  mouthY?: number
}

const INK = '#1b1340'
const line = {
  stroke: INK,
  strokeWidth: 7,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

const ROUND = 'M100 34c42 0 68 27 68 66s-28 62-68 62-68-23-68-62 26-66 68-66Z'
const WIDE = 'M100 44c46 0 74 22 74 58s-30 60-74 60-74-24-74-60 28-58 74-58Z'
const TAPER = 'M100 36c40 0 70 22 70 56 0 36-42 72-70 72S30 128 30 92c0-34 30-56 70-56Z'

const pointyEars = (outer: string, inner: string) => (
  <>
    <path d="M38 88 34 18l52 32Z" fill={outer} {...line} />
    <path d="m162 88 4-70-52 32Z" fill={outer} {...line} />
    <path d="m47 66-3-32 26 17ZM153 66l3-32-26 17Z" fill={inner} />
  </>
)
const roundEars = (outer: string, inner: string, r = 24, x = 46, y = 48) => (
  <>
    <circle cx={x} cy={y} r={r} fill={outer} {...line} />
    <circle cx={200 - x} cy={y} r={r} fill={outer} {...line} />
    <circle cx={x} cy={y} r={r * 0.48} fill={inner} />
    <circle cx={200 - x} cy={y} r={r * 0.48} fill={inner} />
  </>
)
const nose = (y = 112, fill = INK) => (
  <path d={`M88 ${y}q12-7 24 0-2 12-12 14-10-2-12-14Z`} fill={fill} />
)

const SPECIES: Record<FighterId, Species> = {
  wolf: {
    name: 'Wolf',
    skin: '#8d9bc4',
    shade: '#6a78a6',
    head: TAPER,
    behind: pointyEars('#6a78a6', '#d8def2'),
    markings: <path d="M30 100c30 0 44 8 70 34 26-26 40-34 70-34v80H30Z" fill="#eef1fb" />,
    muzzle: nose(110),
  },
  fox: {
    name: 'Fox',
    skin: '#ff8a3c',
    shade: '#e0631a',
    head: TAPER,
    behind: pointyEars('#ff8a3c', '#4a2545'),
    markings: <path d="M26 104c34-6 52 8 74 34 22-26 40-40 74-34v80H26Z" fill="#fff4e6" />,
    muzzle: nose(114),
  },
  bear: {
    name: 'Bear',
    skin: '#a8683c',
    shade: '#834a26',
    head: ROUND,
    behind: roundEars('#a8683c', '#e9b48a'),
    muzzle: (
      <>
        <ellipse cx="100" cy="126" rx="34" ry="25" fill="#f0cfa8" />
        {nose(108)}
      </>
    ),
    mouthY: 134,
  },
  tiger: {
    name: 'Tiger',
    skin: '#ffb02e',
    shade: '#e88a12',
    head: ROUND,
    behind: roundEars('#ffb02e', '#fff1d6', 22, 48, 46),
    markings: (
      <g fill={INK}>
        <path d="M92 30h16l-8 32ZM68 32l14 4-4 20ZM132 32l-14 4 4 20Z" />
        <path d="m28 92 24 6-24 8ZM30 116l22 2-18 12ZM172 92l-24 6 24 8ZM170 116l-22 2 18 12Z" />
      </g>
    ),
    muzzle: (
      <>
        <ellipse cx="100" cy="128" rx="32" ry="24" fill="#fff6e4" />
        {nose(108, '#e84a5f')}
      </>
    ),
    mouthY: 134,
  },
  frog: {
    name: 'Frog',
    skin: '#5fcf4e',
    shade: '#37a636',
    head: WIDE,
    behind: (
      <>
        <circle cx="62" cy="58" r="29" fill="#5fcf4e" {...line} />
        <circle cx="138" cy="58" r="29" fill="#5fcf4e" {...line} />
      </>
    ),
    markings: <ellipse cx="100" cy="158" rx="62" ry="30" fill="#d8f5b0" />,
    muzzle: (
      <g fill={INK}>
        <circle cx="93" cy="98" r="3" />
        <circle cx="107" cy="98" r="3" />
      </g>
    ),
    eyes: { x: 38, y: 60, rx: 17, ry: 19 },
    mouthY: 122,
  },
  koala: {
    name: 'Koala',
    skin: '#a9b4c9',
    shade: '#8390ab',
    head: ROUND,
    behind: roundEars('#a9b4c9', '#f7c6d4', 33, 36, 66),
    markings: <ellipse cx="100" cy="166" rx="46" ry="26" fill="#eef1f8" />,
    muzzle: <rect x="84" y="86" width="32" height="42" rx="16" fill={INK} />,
    eyes: { x: 38, y: 92, rx: 14, ry: 17 },
    mouthY: 140,
  },
  unicorn: {
    name: 'Unicorn',
    skin: '#fbf3ff',
    shade: '#dccbf0',
    head: TAPER,
    behind: (
      <>
        <path d="M46 78 44 34l34 20ZM154 78l2-44-34 20Z" fill="#fbf3ff" {...line} />
        <path
          d="M128 40c42-8 62 26 50 52 16 18 6 46-14 50 6-22-2-34-14-44-4-22-10-40-22-58Z"
          fill="#ff7ac0"
          {...line}
        />
      </>
    ),
    muzzle: (
      <>
        <ellipse cx="100" cy="134" rx="32" ry="22" fill="#ffd3ea" />
        <g fill="#c7639c">
          <circle cx="89" cy="126" r="3.5" />
          <circle cx="111" cy="126" r="3.5" />
        </g>
      </>
    ),
    front: (
      <>
        <path d="m86 52 14-50 14 50q-14 8-28 0Z" fill="#ffd22e" {...line} />
        <path d="m92 36 18-7M89 47l24-8" {...line} strokeWidth="4" fill="none" />
        <path d="M60 46c14-12 34-10 40 8-12 14-34 12-46 4Z" fill="#7ad7ff" {...line} />
      </>
    ),
    mouthY: 138,
  },
  octopus: {
    name: 'Octopus',
    skin: '#a66bff',
    shade: '#7f43dd',
    head: 'M100 22c44 0 66 32 66 72 0 30-14 44-14 58 0 12-16 12-20 2-4 10-20 12-24 0-4 12-20 12-24 0-4 10-20 10-20-2 0-14-30-28-30-58 0-40 22-72 66-72Z',
    markings: (
      <g fill="#c9a2ff">
        <circle cx="62" cy="52" r="9" />
        <circle cx="82" cy="38" r="5" />
        <circle cx="144" cy="58" r="6" />
      </g>
    ),
    eyes: { x: 27, y: 92, rx: 18, ry: 21 },
    mouthY: 124,
  },
  dino: {
    name: 'Dino',
    skin: '#2fc4b2',
    shade: '#149788',
    head: 'M100 38c44 0 66 22 66 56 0 14 6 20 6 36 0 24-32 34-72 34s-72-10-72-34c0-16 6-22 6-36 0-34 22-56 66-56Z',
    behind: (
      <path d="m52 58-14-34 32 12 6-30 24 26 24-26 6 30 32-12-14 34Z" fill="#ffcf3f" {...line} />
    ),
    markings: <ellipse cx="100" cy="160" rx="66" ry="32" fill="#bff3e4" />,
    muzzle: (
      <g fill="#0b6d62">
        <ellipse cx="86" cy="114" rx="4" ry="5" />
        <ellipse cx="114" cy="114" rx="4" ry="5" />
      </g>
    ),
    mouthY: 134,
  },
  bee: {
    name: 'Bee',
    skin: '#ffd22e',
    shade: '#eda912',
    head: ROUND,
    behind: (
      <>
        <path d="M78 44C70 20 56 14 44 18M122 44c8-24 22-30 34-26" fill="none" {...line} />
        <circle cx="42" cy="19" r="10" fill="#ff7a9c" {...line} strokeWidth="6" />
        <circle cx="158" cy="19" r="10" fill="#ff7a9c" {...line} strokeWidth="6" />
      </>
    ),
    markings: (
      <g fill={INK}>
        <path d="M20 128c50 18 110 18 160 0v16c-50 18-110 18-160 0Z" opacity="0" />
        <path d="M54 26c28 18 64 18 92 0l10 18c-34 20-78 20-112 0Z" />
      </g>
    ),
    muzzle: (
      <g fill="#ff9d5c">
        <circle cx="54" cy="122" r="10" />
        <circle cx="146" cy="122" r="10" />
      </g>
    ),
    mouthY: 126,
  },
  cat: {
    name: 'Cat',
    skin: '#4b4568',
    shade: '#332e4d',
    head: WIDE,
    behind: pointyEars('#4b4568', '#ff9db5'),
    markings: (
      <path d="M100 86c10 20 26 24 26 48s-12 40-26 40-26-16-26-40 16-28 26-48Z" fill="#fff" />
    ),
    muzzle: (
      <>
        {nose(110, '#ff7a9c')}
        <path d="M46 116l-30-6M46 126l-30 4M154 116l30-6M154 126l30 4" {...line} strokeWidth="4" />
      </>
    ),
  },
  robot: {
    name: 'Robot',
    skin: '#c3cfe6',
    shade: '#95a5c6',
    head: 'M56 44h88q22 0 22 22v72q0 22-22 22H56q-22 0-22-22V66q0-22 22-22Z',
    behind: (
      <>
        <path d="M100 46V20" {...line} />
        <circle cx="100" cy="16" r="10" fill="#ff3d5a" {...line} strokeWidth="6" />
        <rect x="16" y="82" width="24" height="38" rx="8" fill="#7285ad" {...line} />
        <rect x="160" y="82" width="24" height="38" rx="8" fill="#7285ad" {...line} />
      </>
    ),
    markings: (
      <>
        <rect x="46" y="64" width="108" height="50" rx="20" fill="#26305c" />
        <g fill="#7285ad">
          <circle cx="50" cy="146" r="4" />
          <circle cx="150" cy="146" r="4" />
        </g>
      </>
    ),
    eyes: { x: 26, y: 89, rx: 15, ry: 17 },
    mouthY: 130,
  },
}

export function fighterName(id: FighterId): string {
  return SPECIES[id].name
}

const BANDANA: Record<Side, [string, string]> = {
  blue: ['#2f6bff', '#1d49c4'],
  orange: ['#ff7a1a', '#d4520a'],
}

interface FighterProps {
  id: FighterId
  side: Side
  mood?: Mood
  /** Where the pupils point, from -1 to 1. */
  look?: { x: number; y: number }
  /** Faces left. Used for whoever stands on the right. */
  flip?: boolean
  className?: string
  style?: CSSProperties
}

/** A fighter's head and shoulders. Scales to whatever box it is given. */
export function Fighter({
  id,
  side,
  mood = 'idle',
  look = { x: 0.35, y: 0 },
  flip = false,
  className = '',
  style,
}: FighterProps) {
  const clip = useId()
  const s = SPECIES[id]
  const [cloth, clothShade] = BANDANA[side]
  const eyes = s.eyes ?? { x: 30, y: 88, rx: 16, ry: 19 }
  return (
    <svg
      viewBox="0 0 200 200"
      className={`${styles.fighter} ${styles[mood]} ${className}`}
      style={style}
      aria-hidden="true"
    >
      <g transform={flip ? 'translate(200 0) scale(-1 1)' : undefined}>
        <path d="M34 206c0-34 24-52 66-52s66 18 66 52Z" fill={s.shade} {...line} />
        <g className={styles.head}>
          {s.behind}
          <clipPath id={clip}>
            <path d={s.head} />
          </clipPath>
          <path d={s.head} fill={s.skin} />
          <g clipPath={`url(#${clip})`}>
            {s.markings}
            <path d="M176 20c10 60-10 128-90 148h110V20Z" fill={INK} opacity=".13" />
            <path
              d="M40 74c8-20 22-30 42-34"
              fill="none"
              stroke="#fff"
              strokeWidth="9"
              strokeLinecap="round"
              opacity=".55"
            />
          </g>
          <path d={s.head} fill="none" {...line} />
          {s.muzzle}
          <Eyes mood={mood} look={look} {...eyes} />
          <Mouth mood={mood} y={s.mouthY ?? 134} />
          {s.front}
          {mood === 'worried' && (
            <path
              className={styles.sweat}
              d="M166 46c8 12 12 18 12 25a12 12 0 0 1-24 0c0-7 4-13 12-25Z"
              fill="#8fe0ff"
              {...line}
              strokeWidth="5"
            />
          )}
        </g>
        <path d="M44 166c30 16 82 16 112 0l6 18c-36 20-88 20-124 0Z" fill={cloth} {...line} />
        <path d="m146 176 32-4-10 16 14 12-36-6Z" fill={clothShade} {...line} />
      </g>
    </svg>
  )
}

interface EyesProps {
  mood: Mood
  look: { x: number; y: number }
  x: number
  y: number
  rx: number
  ry: number
}

function Eyes({ mood, look, x, y, rx, ry }: EyesProps) {
  const sides = [100 - x, 100 + x]
  if (mood === 'happy') {
    return (
      <g fill="none" {...line} strokeWidth="8">
        {sides.map((cx) => (
          <g key={cx}>
            <ellipse cx={cx} cy={y} rx={rx + 2} ry={ry} fill="#fff" stroke="none" opacity=".9" />
            <path d={`M${cx - rx * 0.8} ${y + 5}q${rx * 0.8}-${ry * 1.1} ${rx * 1.6} 0`} />
          </g>
        ))}
      </g>
    )
  }
  if (mood === 'hurt') {
    return (
      <g {...line} strokeWidth="8">
        {sides.map((cx) => (
          <g key={cx}>
            <ellipse cx={cx} cy={y} rx={rx + 2} ry={ry} fill="#fff" stroke="none" opacity=".9" />
            <path d={`m${cx - 9} ${y - 9} 18 18m0-18-18 18`} />
          </g>
        ))}
      </g>
    )
  }
  const pupil = mood === 'worried' ? 5 : 8.5
  return (
    <>
      <g className={styles.eyes}>
        {sides.map((cx) => (
          <g key={cx}>
            <ellipse cx={cx} cy={y} rx={rx} ry={ry} fill="#fff" {...line} strokeWidth="5" />
            <circle
              cx={cx + look.x * (rx - pupil - 1)}
              cy={y + look.y * (ry - pupil - 1)}
              r={pupil}
              fill={INK}
            />
          </g>
        ))}
      </g>
      <Brows mood={mood} sides={sides} y={y - ry - 5} rx={rx} />
    </>
  )
}

function Brows({ mood, sides, y, rx }: { mood: Mood; sides: number[]; y: number; rx: number }) {
  // How far the inner end drops: down for a glare, up for worry.
  const tilt = mood === 'focus' ? 9 : mood === 'worried' ? -8 : 2
  return (
    <g fill="none" {...line} strokeWidth="9">
      {sides.map((cx, i) => {
        const inner = i === 0 ? 1 : -1
        return (
          <path
            key={cx}
            d={`M${cx - inner * (rx + 1)} ${y - tilt / 2}L${cx + inner * rx} ${y + tilt}`}
          />
        )
      })}
    </g>
  )
}

function Mouth({ mood, y }: { mood: Mood; y: number }) {
  switch (mood) {
    case 'happy':
      return (
        <>
          <path d={`M78 ${y - 4}h44q0 24-22 24t-22-24Z`} fill="#7a1539" {...line} strokeWidth="6" />
          <path d={`M88 ${y + 14}q12-9 24 0-10 8-24 0Z`} fill="#ff6f91" />
        </>
      )
    case 'focus':
      return <path d={`M84 ${y + 6}q16-9 32-3`} fill="none" {...line} strokeWidth="6" />
    case 'worried':
      return <path d={`M80 ${y + 7}q7-10 13 0t13 0 13 0`} fill="none" {...line} strokeWidth="6" />
    case 'hurt':
      return <ellipse cx="100" cy={y + 5} rx="11" ry="9" fill="#7a1539" {...line} strokeWidth="6" />
    default:
      return <path d={`M82 ${y}q18 15 36 0`} fill="none" {...line} strokeWidth="6" />
  }
}
