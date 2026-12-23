import type { ReactNode } from 'react'
import { COLORS, type ColorName } from '@shared/games/colorword'
import { PAINT } from './paint'
import styles from './ColorWord.module.css'

const ink = { stroke: '#1b1340', strokeWidth: 5, strokeLinejoin: 'round' } as const
const thin = { ...ink, strokeWidth: 4, strokeLinecap: 'round', fill: 'none' } as const

/**
 * The six choices, always in the same place. A written name on a bucket would
 * turn the game into matching letters, so the label shows something that has
 * that colour instead: a player who cannot tell green from red still finds the
 * clover, and everyone still has to go from the word to its meaning.
 */
export function Buckets({
  used,
  onPick,
  closed,
  done,
}: {
  used: { color: ColorName | null; count: number }
  onPick: (color: ColorName) => void
  closed: boolean
  done: boolean
}) {
  return (
    <div className={styles.shelf} data-closed={closed} role="group" aria-label="Paint">
      {COLORS.map((color, i) => (
        <button
          key={color}
          type="button"
          className={styles.bucket}
          data-color={color}
          aria-label={PAINT[color].name}
          aria-keyshortcuts={String(i + 1)}
          disabled={done}
          // pointerdown is a whole tap faster than click.
          onPointerDown={(event) => {
            event.preventDefault()
            if (event.button === 0) onPick(color)
          }}
          onClick={(event) => event.detail === 0 && onPick(color)}
        >
          <span
            // A new element restarts the animation.
            key={used.color === color ? used.count : 'rest'}
            className={used.color === color ? styles.dipped : ''}
          >
            <Bucket color={color} />
          </span>
          <kbd>{i + 1}</kbd>
        </button>
      ))}
    </div>
  )
}

function Bucket({ color }: { color: ColorName }) {
  const { fill, deep } = PAINT[color]
  return (
    <svg viewBox="0 0 140 136" aria-hidden="true">
      <path d="M10 28h120l-12 92c-2 14-94 14-96 0Z" fill={fill} {...ink} />
      <path d="M130 28l-12 92c-1 7-20 10-42 10.500 14-28 24-60 27-102Z" fill={deep} />
      <path d="M10 28h120l-12 92c-2 14-94 14-96 0Z" fill="none" {...ink} />
      <ellipse cx="70" cy="28" rx="62" ry="17" fill="#e8ebf7" {...ink} />
      <ellipse cx="70" cy="30" rx="51" ry="11" fill={fill} {...ink} strokeWidth="4" />
      <path
        d="M34 29c10-5 26-6 38-5"
        stroke="#fff"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="70" cy="86" r="32" fill="#fff" {...ink} strokeWidth="4" />
      <g transform="translate(46 62)">{SIGNS[color]}</g>
      <g className={styles.lid}>
        <path d="M4 24v10c0 12 132 12 132 0V24Z" fill="#a7afcf" {...ink} />
        <ellipse cx="70" cy="22" rx="66" ry="18" fill="#dfe4f5" {...ink} />
        <ellipse cx="70" cy="21" rx="48" ry="11" fill="none" {...ink} strokeWidth="3" />
      </g>
    </svg>
  )
}

/** Drawn on a 48 x 48 board, in ink alone so the shape does the talking. */
const SIGNS: Record<ColorName, ReactNode> = {
  // Cherries
  red: (
    <>
      <path d="M14 32C16 20 24 10 34 6M34 34c1-10 2-20 0-28" {...thin} />
      <path d="M34 6c-10-5-18-2-21 4 8 4 16 3 21-4Z" fill="#1b1340" />
      <circle cx="13" cy="35" r="9" fill="#1b1340" />
      <circle cx="34" cy="37" r="9" fill="#1b1340" />
    </>
  ),
  // Banana
  yellow: (
    <path
      d="M35 3c3 0 5 1 5 4-1 3 0 5 1 9 3 17-9 29-26 29-6 0-10-2-10-5 0-2 2-3 5-3 13-2 22-13 23-27 0-4 0-7 2-7Z"
      fill="#1b1340"
    />
  ),
  // Four-leaf clover
  green: (
    <>
      <g fill="#1b1340">
        {[0, 90, 180, 270].map((turn) => (
          <path
            key={turn}
            transform={`rotate(${turn + 45} 24 21)`}
            d="M24 20c-5-4-10-8-10-13 0-6 8-7 10-2 2-5 10-4 10 2 0 5-5 9-10 13Z"
          />
        ))}
      </g>
      <path d="M24 22c1 10 4 17 9 23" {...thin} />
    </>
  ),
  // Drop of water
  blue: (
    <>
      <path d="M24 2c9 12 15 19 15 28a15 15 0 0 1-30 0C9 21 15 14 24 2Z" fill="#1b1340" />
      <path d="M16 30c0 5 3 8 7 8" {...thin} stroke="#fff" />
    </>
  ),
  // Grapes
  purple: (
    <>
      <g fill="#1b1340">
        {[
          [11, 19],
          [24, 19],
          [37, 19],
          [17.5, 30],
          [30.5, 30],
          [24, 41],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="6.400" />
        ))}
      </g>
      <path d="M24 13V3M24 6c5-5 11-5 14-2" {...thin} />
    </>
  ),
  // Pig
  pink: (
    <>
      <path d="M8 18 6 4l13 6ZM40 18l2-14-13 6Z" fill="#1b1340" />
      <circle cx="24" cy="26" r="18" {...thin} fill="#fff" />
      <ellipse cx="24" cy="31" rx="9.500" ry="7" fill="#1b1340" />
      <g fill="#fff">
        <ellipse cx="20.500" cy="31" rx="1.800" ry="3" />
        <ellipse cx="27.500" cy="31" rx="1.800" ry="3" />
      </g>
      <circle cx="16" cy="20" r="2.600" fill="#1b1340" />
      <circle cx="32" cy="20" r="2.600" fill="#1b1340" />
    </>
  ),
}
