import type { FighterId } from '@shared/catalog'
import { Fighter, type Mood, type Side } from '../../art/Fighter'
import type { Contender } from '../types'
import styles from './Duelist.module.css'

/** What a duelist is doing. `caught` is the price of jumping early. */
export type Pose = 'steady' | 'drawn' | 'won' | 'lost' | 'caught'

const INK = '#1b1340'
const ink = {
  stroke: INK,
  strokeWidth: 7,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

/** The brim has to clear the eyes, and a frog keeps those on top. */
const HAT_LIFT: Partial<Record<FighterId, number>> = { frog: -28, octopus: 2, koala: 2 }

/** A fighter from hat to boots, on a 200 x 340 board. Drawn facing right. */
export function Duelist({
  player,
  mirrored = false,
  pose,
  mood,
}: {
  player: Contender
  mirrored?: boolean
  pose: Pose
  mood: Mood
}) {
  const hatless = pose === 'lost'
  return (
    <div className={styles.duelist} data-mirrored={mirrored} data-pose={pose} data-mood={mood}>
      <svg viewBox="0 0 200 340" className={styles.layer}>
        <ellipse cx="100" cy="334" rx="104" ry="13" fill={INK} opacity=".22" />
        <Legs dropped={pose === 'caught'} />
      </svg>
      <div className={styles.head}>
        <Fighter id={player.fighter} side={player.side} mood={mood} look={{ x: 0.7, y: 0 }} />
      </div>
      <svg viewBox="0 0 200 340" className={styles.layer}>
        <Torso side={player.side} beltless={pose === 'caught'} />
        <Arms pose={pose} />
      </svg>
      <svg viewBox="0 0 200 340" className={styles.layer}>
        <g transform={`translate(0 ${HAT_LIFT[player.fighter] ?? 0})`}>
          <g className={hatless ? styles.flying : styles.hat}>
            <Hat side={player.side} pale={!mirrored} shot={hatless} />
          </g>
        </g>
      </svg>
    </div>
  )
}

function Hat({ side, pale, shot }: { side: Side; pale: boolean; shot: boolean }) {
  const [felt, shade] = pale ? ['#fff3d9', '#e2c79a'] : ['#7b4430', '#5a2d22']
  return (
    <>
      <path
        d="M50 62C50 30 54-16 77-20c12-2 16 9 23 9s11-11 23-9c23 4 27 50 27 82-20 12-80 12-100 0Z"
        fill={felt}
        {...ink}
      />
      <path d="M123-20c23 4 27 50 27 82l-22 6c4-34 4-66-5-88Z" fill={shade} />
      <path
        d="M50 40c26 13 74 13 100 0l1 24c-28 13-74 13-102 0Z"
        fill={`var(--${side})`}
        {...ink}
      />
      <path
        d="M-4 34c14 17 54 26 104 26s90-9 104-26c4 30-38 50-104 50S-8 64-4 34Z"
        fill={felt}
        {...ink}
      />
      <path
        d="M14 58c24 12 56 17 86 17s62-5 86-17"
        fill="none"
        stroke={shade}
        strokeWidth="6"
        strokeLinecap="round"
      />
      {shot && <circle cx="100" cy="16" r="10" fill={INK} />}
    </>
  )
}

function Torso({ side, beltless }: { side: Side; beltless: boolean }) {
  return (
    <>
      <path d="M38 192c36 20 90 20 126 0l14 72q-78 18-156 0Z" fill="#fff1d2" {...ink} />
      <path d="M38 192q12 8 26 11l12 67q-28 0-54-6Z" fill={`var(--${side})`} {...ink} />
      <path d="M164 192q-12 8-26 11l-12 67q28 0 52-6Z" fill={`var(--${side}-deep)`} {...ink} />
      <path d="M100 216v0M100 236v0" {...ink} strokeWidth="9" />
      <path
        d="m47 222 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z"
        fill="#ffd22e"
        {...ink}
        strokeWidth="4"
      />
      {!beltless && (
        <>
          <path d="M22 256q78 20 157 0l2 18q-80 20-161 0Z" fill="#7b4430" {...ink} />
          <rect x="85" y="263" width="30" height="24" rx="5" fill="#ffd22e" {...ink} />
        </>
      )}
    </>
  )
}

function Boots() {
  return (
    <>
      <path d="M44 304h46v32H20c-2-16 10-20 24-20Z" fill="#a4582f" {...ink} />
      <path d="M156 304h-46v32h70c2-16-10-20-24-20Z" fill="#a4582f" {...ink} />
    </>
  )
}

function Legs({ dropped }: { dropped: boolean }) {
  if (!dropped) {
    return (
      <>
        <path d="M26 262h148l-14 52h-50l-10-26-10 26H40Z" fill="#6d5f95" {...ink} />
        <path d="m174 262-14 52h-22l8-52Z" fill="#534678" />
        <path d="M26 262h148l-14 52h-50l-10-26-10 26H40Z" fill="none" {...ink} />
        <Boots />
      </>
    )
  }
  // Red long johns, as worn by everyone who ever drew too soon.
  return (
    <>
      <path d="M26 256h148l-14 64h-46l-14-26-14 26H40Z" fill="#ff5d52" {...ink} />
      <g>
        <path
          d="M44 284v0M64 296v0M82 280v0M60 312v0M118 280v0M136 296v0M156 284v0M140 312v0"
          stroke="#fff"
          strokeWidth="9"
          strokeLinecap="round"
        />
      </g>
      <Boots />
      <g className={styles.trousers}>
        <path
          d="M22 318q14-10 40-6 20 4 38 0t38 0q26-4 40 6 10 12-2 20-24 6-44 1-16 5-32 0-16 5-32 0-20 5-44-1-12-8-2-20Z"
          fill="#6d5f95"
          {...ink}
        />
        <path d="M32 320q68 14 136 0" fill="none" stroke="#7b4430" strokeWidth="9" />
        <rect
          x="87"
          y="317"
          width="26"
          height="19"
          rx="4"
          fill="#ffd22e"
          {...ink}
          strokeWidth="5"
        />
      </g>
    </>
  )
}

/** A sleeve is one thick line inside a thicker one. */
function Sleeve({ d }: { d: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth="37" />
      <path d={d} stroke="#fff1d2" strokeWidth="23" />
    </g>
  )
}
const Glove = ({ x, y }: { x: number; y: number }) => (
  <circle cx={x} cy={y} r="17" fill="#e0a04c" {...ink} />
)

/** A toy popgun. Its grip is at the origin and it points right. */
function Popgun({
  x,
  y,
  turn = 0,
  spent,
}: {
  x: number
  y: number
  turn?: number
  spent: boolean
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M-14-24h72v19H16L8 16h-22Z" fill="#8d9bc4" {...ink} />
      <path d="M-8 -5h18l-5 17H-8Z" fill="#7b4430" />
      <path d="M46-28h14v27H46Z" fill="#ffd22e" {...ink} />
      {!spent && <path d="M60-22h13v15H60Z" fill="#d99a4e" {...ink} />}
      {spent && (
        <>
          <path
            className={styles.muzzle}
            d="m64-15 14-28 9 16 20-20 2 23 26-4-18 17 18 15-26-1-2 23-20-17-9 16Z"
            fill="#ffd22e"
            {...ink}
          />
          <rect
            className={styles.cork}
            x="66"
            y="-22"
            width="20"
            height="15"
            rx="3"
            fill="#d99a4e"
            {...ink}
          />
        </>
      )}
    </g>
  )
}

const Smoke = ({ x, y }: { x: number; y: number }) => (
  <g className={styles.smoke} fill="#fff" {...ink} strokeWidth="5">
    <circle cx={x} cy={y} r="8" />
    <circle cx={x + 5} cy={y - 18} r="12" />
    <circle cx={x - 4} cy={y - 42} r="9" />
  </g>
)

function Arms({ pose }: { pose: Pose }) {
  switch (pose) {
    case 'drawn':
      return (
        <g className={styles.snap}>
          <Sleeve d="M36 212C14 222 4 240 26 256" />
          <Glove x={32} y={260} />
          <Sleeve d="M164 212c20 8 22 26 30 28" />
          <Popgun x={206} y={232} spent />
          <Glove x={200} y={240} />
        </g>
      )
    case 'won':
      return (
        <g className={styles.snap}>
          <Sleeve d="M36 212C14 222 4 240 26 256" />
          <Glove x={32} y={260} />
          <Smoke x={186} y={98} />
          <Sleeve d="M164 212c24 14 34 0 32-18" />
          <Popgun x={204} y={178} turn={-90} spent={false} />
          <Glove x={196} y={184} />
        </g>
      )
    case 'lost':
      return (
        <g className={styles.surrender}>
          <Sleeve d="M36 212C8 214 2 186 6 162" />
          <Glove x={6} y={148} />
          <Sleeve d="M164 212c28 2 34-26 30-50" />
          <Glove x={194} y={148} />
        </g>
      )
    case 'caught':
      return (
        <g className={styles.snap}>
          <Sleeve d="M36 212C14 222 2 238 8 254" />
          <Glove x={8} y={262} />
          <Sleeve d="M164 212c22 6 28 20 26 34" />
          <Popgun x={194} y={262} turn={78} spent />
          <Glove x={190} y={256} />
        </g>
      )
    default:
      return (
        <>
          <Sleeve d="M36 212C14 222 4 240 8 262" />
          <Glove x={8} y={270} />
          <path d="M152 262h34l-6 46h-20Z" fill="#a4582f" {...ink} />
          <path d="m160 264 4-18h20l-4 18Z" fill="#7b4430" {...ink} />
          <Sleeve d="M164 212c22 8 32 22 32 40" />
          <g className={styles.itch}>
            <Glove x={198} y={262} />
            <path d="M190 276v10M200 279v10M210 275v9" {...ink} />
          </g>
        </>
      )
  }
}
