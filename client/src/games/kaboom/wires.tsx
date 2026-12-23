import { useId, type ReactNode } from 'react'

const INK = '#1b1340'

/** Every wire has its own colour, its own pattern and its own number. */
interface Wire {
  name: string
  colour: string
  /** Down a 60 x 240 board, longer than it so the ends never show. */
  path: string
  width?: number
  /** Drawn on top of the plain wire, along the same path. */
  mark?: (path: string) => ReactNode
}

const over = (stroke: string, strokeWidth: number, strokeDasharray?: string, cap = 'butt') =>
  function Mark(d: string) {
    return (
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
        strokeLinecap={cap as 'butt' | 'round'}
      />
    )
  }

export const WIRES: Wire[] = [
  { name: 'red', colour: '#ff3d5a', path: 'M30-20C18 40 42 80 30 120S18 200 30 260' },
  {
    name: 'striped blue',
    colour: '#3aa0ff',
    path: 'M30-20C42 40 18 80 30 120S42 200 30 260',
    mark: over('#fff', 14, '9 13'),
  },
  {
    name: 'zigzag green',
    colour: '#22b868',
    path: 'M30-24 18-12 42 12 18 36 42 60 18 84 42 108 18 132 42 156 18 180 42 204 18 228 42 252',
    width: 11,
  },
  {
    name: 'dotted yellow',
    colour: '#ffd22e',
    path: 'M30-20C20 40 40 80 30 120S20 200 30 260',
    width: 17,
    mark: over(INK, 7, '0 16', 'round'),
  },
  {
    name: 'twin purple',
    colour: '#a66bff',
    path: 'M30-20C40 40 20 80 30 120S40 200 30 260',
    width: 19,
    mark: over(INK, 5),
  },
  {
    name: 'curly pink',
    colour: '#ff8ac4',
    path: 'M30-32c22 8 22 24 0 24s-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38-22-14 0-14 22 38 0 38',
    width: 8,
  },
  {
    name: 'checked white',
    colour: '#fff',
    path: 'M30-20C18 40 42 80 30 120S18 200 30 260',
    width: 17,
    mark: over(INK, 17, '12 12'),
  },
  {
    name: 'thin orange',
    colour: '#ff8a2a',
    path: 'M30-20C46 30 10 70 30 120S50 200 30 260',
    width: 7,
  },
]

function Strand({ wire }: { wire: Wire }) {
  const width = wire.width ?? 14
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={wire.path} stroke={INK} strokeWidth={width + 9} />
      <path d={wire.path} stroke={wire.colour} strokeWidth={width} />
      {wire.mark?.(wire.path)}
    </g>
  )
}

const Copper = ({ down = false }: { down?: boolean }) => (
  <path
    d="M30 0v15M25 0l-7 12M35 0l7 12"
    transform={down ? 'translate(0 104)' : 'translate(0 136) scale(1 -1)'}
    fill="none"
    stroke="#e88a3c"
    strokeWidth="4"
    strokeLinecap="round"
  />
)

/** One wire, whole or snapped in the middle. */
export function WireArt({
  index,
  cut,
  classes,
}: {
  index: number
  cut: boolean
  classes: { svg?: string; upper?: string; lower?: string }
}) {
  const id = useId()
  const wire = WIRES[index]!
  return (
    <svg
      viewBox="0 0 60 240"
      preserveAspectRatio="xMidYMid slice"
      className={classes.svg}
      aria-hidden="true"
    >
      {cut ? (
        <>
          <clipPath id={`${id}u`}>
            <path d="M-20-60H80V104H-20Z" />
          </clipPath>
          <clipPath id={`${id}l`}>
            <path d="M-20 136H80V300H-20Z" />
          </clipPath>
          <g className={classes.upper}>
            <Copper down />
            <g clipPath={`url(#${id}u)`}>
              <Strand wire={wire} />
            </g>
          </g>
          <g className={classes.lower}>
            <Copper />
            <g clipPath={`url(#${id}l)`}>
              <Strand wire={wire} />
            </g>
          </g>
        </>
      ) : (
        <Strand wire={wire} />
      )}
    </svg>
  )
}

/** Red-handled wire cutters, jaws up. */
export function Cutters({
  className,
  left,
  right,
}: {
  className?: string
  left?: string
  right?: string
}) {
  const ink = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 100 160" className={className} aria-hidden="true">
      <g className={left}>
        <path
          d="M58 62C70 90 82 112 78 148q-10 10-20 2c0-34-10-54-20-78Z"
          fill="#ff3d5a"
          {...ink}
        />
        <path d="M44 72C24 54 22 28 40 6l10 38 12 20Z" fill="#cbd4fb" {...ink} />
      </g>
      <g className={right}>
        <path d="M42 62C30 90 18 112 22 148q10 10 20 2c0-34 10-54 20-78Z" fill="#ff3d5a" {...ink} />
        <path d="M56 72C76 54 78 28 60 6L50 44 38 64Z" fill="#e9edff" {...ink} />
      </g>
      <circle cx="50" cy="68" r="9" fill="#ffd22e" {...ink} />
    </svg>
  )
}
