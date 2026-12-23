import type { Side } from '../../art/Fighter'
import { Fighter, type Mood } from '../../art/Fighter'
import type { Contender } from '../types'
import styles from './Penalty.module.css'

const INK = '#1b1340'

function Limb({ d, color, width }: { d: string; color: string; width: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={width + 13} />
      <path d={d} stroke={color} strokeWidth={width} />
    </g>
  )
}

function Leg({ x, side, className }: { x: number; side: Side; className: string | undefined }) {
  return (
    <g className={className} style={{ transformOrigin: `${x}px 278px` }}>
      <Limb d={`M${x} 280v26`} color={`var(--${side}-deep)`} width={20} />
      <path
        d={`M${x - 16} 308h26q22 2 24 20h-50Z`}
        fill="#fff"
        stroke={INK}
        strokeWidth="7"
        strokeLinejoin="round"
      />
    </g>
  )
}

/** A sleeve with a big glove on the end, drawn pointing straight up from the shoulder. */
function GloveArm({ x, side, className }: { x: number; side: Side; className?: string }) {
  return (
    <g className={className} style={{ transformOrigin: `${x}px 206px` }}>
      <g transform={`translate(${x} 206)`}>
        <Limb d="M0 0V-88" color={`var(--${side})`} width={24} />
        <g fill="#ffd22e" stroke={INK} strokeWidth="7" strokeLinejoin="round">
          <path d="M-22-96q-22-8-20-26 14-4 22 10Z" />
          <path d="M-22-92v-46q2-12 11-10 3-12 12-10 10-2 12 9 10 0 11 14l-2 43Z" />
          <path d="M-11-146v22M1-156v32M13-148v24" fill="none" strokeWidth="5" />
          <rect x="-24" y="-100" width="46" height="15" rx="6" fill="#fff" />
        </g>
      </g>
    </g>
  )
}

/** A fighter in full kit. Keepers get gloves. */
export function Player({
  player,
  mood,
  look,
  keeper = false,
}: {
  player: Contender
  mood: Mood
  look: { x: number; y: number }
  keeper?: boolean
}) {
  const { side, fighter } = player
  return (
    <div className={styles.player}>
      <svg viewBox="0 0 200 335" aria-hidden="true">
        {keeper && (
          <>
            <GloveArm x={50} side={side} className={styles.armLeft} />
            <GloveArm x={150} side={side} className={styles.armRight} />
          </>
        )}
        <Leg x={70} side={side} className={styles.legLeft} />
        <Leg x={126} side={side} className={styles.legRight} />
      </svg>
      <div className={styles.head}>
        <Fighter id={fighter} side={side} mood={mood} look={look} />
      </div>
      <svg viewBox="0 0 200 335" aria-hidden="true">
        {!keeper && (
          <>
            <Limb d="M44 208 20 246" color={`var(--${side})`} width={20} />
            <Limb d="M156 208 182 242" color={`var(--${side})`} width={20} />
          </>
        )}
        <path
          d="M40 192q60 26 120 0l8 66H32Z"
          fill={`var(--${side})`}
          stroke={INK}
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <path
          d="M34 254h132l-4 34h-52l-10-14-10 14H38Z"
          fill={keeper ? `var(--${side}-deep)` : '#fff'}
          stroke={INK}
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <path
          d="M84 222h20l-8 26"
          fill="none"
          stroke="#fff"
          strokeWidth="8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export function Ball() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="45" fill="#fff" stroke={INK} strokeWidth="8" />
      <g fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <path d="m50 32 17 12-6 20H39l-6-20Z" />
        <path d="M50 7 62 13 50 20 38 13ZM90 38l3 14-9 5-4-13ZM10 38 7 52l9 5 4-13ZM74 84 64 91l-4-9 9-9ZM26 84l10 7 4-9-9-9Z" />
        <path d="M50 32V18M67 44l14-6M61 64l8 11M39 64l-8 11M33 44l-14-6" fill="none" />
      </g>
    </svg>
  )
}
