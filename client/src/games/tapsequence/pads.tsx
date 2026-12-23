import type { ReactNode } from 'react'

const line = { stroke: '#1b1340', strokeWidth: 6, strokeLinejoin: 'round' } as const

interface PadLook {
  name: string
  /** Hz. */
  pitch: number
  arrow: string
  symbol: ReactNode
}

/** In the order of the rules' pad numbers: up, left, right, down. */
export const PADS: readonly PadLook[] = [
  {
    name: 'star',
    pitch: 659,
    arrow: 'ArrowUp',
    symbol: <path d="m50 8 13 27 30 4-22 21 6 30-27-15-27 15 6-30L7 39l30-4Z" {...line} />,
  },
  {
    name: 'heart',
    pitch: 392,
    arrow: 'ArrowLeft',
    symbol: (
      <path
        d="M50 88C20 68 8 52 8 35c0-26 32-31 42-9 10-22 42-17 42 9 0 17-12 33-42 53Z"
        {...line}
      />
    ),
  },
  {
    name: 'bolt',
    pitch: 523,
    arrow: 'ArrowRight',
    symbol: <path d="M58 5 18 56h25l-9 39 48-55H54Z" {...line} />,
  },
  {
    name: 'moon',
    pitch: 294,
    arrow: 'ArrowDown',
    symbol: <path d="M62 8a43 43 0 1 0 29 60C62 76 40 44 62 8Z" {...line} />,
  },
]
