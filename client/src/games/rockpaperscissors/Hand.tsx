import type { ReactNode } from 'react'
import type { Hand as Throw } from '@shared/games/rockpaperscissors'
import type { Side } from '../../art/Fighter'
import styles from './RockPaperScissors.module.css'

/** `wrap` is paper closing over a rock, `cut` is paper that met scissors. */
export type Pose = Throw | 'wrap' | 'cut' | 'limp'

/** A thick line with round ends. Palms, fingers and arms are all made of these. */
type Limb = readonly [d: string, width: number]

const INK = '#1b1340'
const OUTLINE = 13

const FOREARM: Limb = ['M-40 104H70', 58]
/** On a card the arm runs in from the edge instead of a sleeve. */
const BARE_ARM: Limb = ['M-400 104H70', 58]
const PALM: Limb = ['M98 96l10 10', 92]
const THUMB_UP: Limb = ['M88 76Q88 40 114 20', 27]

/**
 * Limbs painted as one piece: all the ink first, then all the colour, so the
 * outline runs around the whole and never through a joint.
 */
function Flesh({ side, limbs }: { side: Side; limbs: readonly Limb[] }) {
  const pass = (color: string, grow: number) =>
    limbs.map(([d, width]) => <path key={d} d={d} stroke={color} strokeWidth={width + grow} />)
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {pass(INK, OUTLINE)}
      {pass(`var(--${side}-deep)`, 0)}
      <g transform="translate(-1 -4)">{pass(`var(--${side})`, -7)}</g>
    </g>
  )
}

function Shine({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".5" />
}

const OPEN_FINGERS: readonly Limb[] = [
  ['M112 72 196 38', 27],
  ['M118 90 220 78', 28],
  ['M118 110 216 118', 27],
  ['M110 130 194 152', 25],
]

function Rock({ side, arm }: { side: Side; arm: Limb }) {
  return (
    <>
      <Flesh side={side} limbs={[arm, ['M104 98h26', 104]]} />
      <Flesh side={side} limbs={[['M134 142h30', 24]]} />
      <Flesh side={side} limbs={[['M134 115h42', 26]]} />
      <Flesh side={side} limbs={[['M134 87h44', 26]]} />
      <Flesh side={side} limbs={[['M132 60h36', 25]]} />
      <Flesh side={side} limbs={[['M84 66Q112 66 142 100', 27]]} />
      <Shine d="M84 60q16-10 32-11" />
    </>
  )
}

function Scissors({ side, arm }: { side: Side; arm: Limb }) {
  return (
    <>
      <g className={styles.bladeUp}>
        <Flesh side={side} limbs={[['M112 80 210 34', 29]]} />
      </g>
      <g className={styles.bladeDown}>
        <Flesh side={side} limbs={[['M116 94 224 104', 29]]} />
      </g>
      <Flesh side={side} limbs={[arm, PALM]} />
      <Flesh side={side} limbs={[['M120 146h22', 23]]} />
      <Flesh side={side} limbs={[['M124 122h28', 25]]} />
      <Flesh side={side} limbs={[['M82 74Q104 92 134 112', 25]]} />
      <Shine d="M82 66q10-9 24-9" />
    </>
  )
}

const CUT_TOP = 'M-60-60H300V72L78 94H-60Z'
const CUT_LOW = 'M-60 260H300V72L78 94H-60Z'

function HalfPaper({ side, part }: { side: Side; part: 'top' | 'low' }) {
  const id = `rps-cut-${side}-${part}`
  return (
    <g className={part === 'top' ? styles.cutTop : styles.cutLow}>
      <clipPath id={id}>
        <path d={part === 'top' ? CUT_TOP : CUT_LOW} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <Flesh side={side} limbs={[PALM, THUMB_UP, ...OPEN_FINGERS]} />
        <path d="m78 94 153-15" stroke={INK} strokeWidth="12" />
      </g>
    </g>
  )
}

const ART: Record<Pose, (side: Side, arm: Limb) => ReactNode> = {
  rock: (side, arm) => <Rock side={side} arm={arm} />,
  scissors: (side, arm) => <Scissors side={side} arm={arm} />,
  paper: (side, arm) => (
    <>
      <Flesh side={side} limbs={[arm, PALM, THUMB_UP, ...OPEN_FINGERS]} />
      <Shine d="M74 78q6-12 14-16" />
      <path d="M92 128q22 2 34-14" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  wrap: (side, arm) => (
    <>
      <Flesh side={side} limbs={[['M108 134Q160 168 204 150', 25]]} />
      <Flesh side={side} limbs={[['M112 116Q170 140 222 122', 27]]} />
      <Flesh side={side} limbs={[['M112 92Q176 98 228 92', 28]]} />
      <Flesh side={side} limbs={[arm, PALM, THUMB_UP, ['M108 70Q166 46 216 60', 27]]} />
      <Shine d="M74 78q6-12 14-16" />
    </>
  ),
  cut: (side, arm) => (
    <>
      <HalfPaper side={side} part="top" />
      <HalfPaper side={side} part="low" />
      <Flesh side={side} limbs={[arm]} />
    </>
  ),
  limp: (side, arm) => (
    <>
      <Flesh side={side} limbs={[['M126 124Q146 140 142 172', 23]]} />
      <Flesh side={side} limbs={[['M112 130Q124 150 118 186', 24]]} />
      <Flesh side={side} limbs={[['M98 130Q100 152 94 184', 23]]} />
      <Flesh side={side} limbs={[arm, ['M84 104q18 2 24 18', 60]]} />
      <Shine d="M70 88q14-6 26-1" />
    </>
  ),
}

/** A cartoon hand reaching right, in its fighter's colour. Drawn on a 240 x 200 board. */
export function HandArt({ pose, side, bare = false }: { pose: Pose; side: Side; bare?: boolean }) {
  return ART[pose](side, bare ? BARE_ARM : FOREARM)
}

/** The loose white sleeve of a dojo jacket. The upper arm only shows when no fighter covers it. */
export function Sleeve({ side }: { side: Side }) {
  return (
    <g stroke={INK} strokeWidth="7" strokeLinejoin="round">
      <g className={styles.upperArm}>
        <path d="M-300 72H-90V140H-300Z" fill="#fffaf0" />
        <path d="M-300 114H-90V137H-300Z" fill="#e4d9ea" stroke="none" />
      </g>
      <path d="M-98 72 34 44q14 60 0 120l-132-24Z" stroke="none" fill="#fffaf0" />
      <path d="M-95 116 39 136q-1 14-5 28l-129-23Z" fill="#e4d9ea" stroke="none" />
      <path d="M12 48 34 44q14 60 0 120l-22-4q12-54 0-112Z" fill={`var(--${side}-pale)`} />
      <path d="M-98 72 34 44q14 60 0 120l-132-24" fill="none" />
      <path d="M-50 86q22 8 40 0M-40 128q18-8 36-3" fill="none" strokeWidth="5" />
    </g>
  )
}
