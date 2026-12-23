import type { ReactNode } from 'react'
import type { GameId } from '@shared/catalog'

const INK = '#1b1340'
const line = {
  stroke: INK,
  strokeWidth: 3.5,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

interface Icon {
  /** The tile colour, close to the stage the game is played on. */
  tile: string
  art: ReactNode
}

/** All drawn on a 64 x 64 board. */
const ICONS: Record<GameId, Icon> = {
  clickspeed: {
    tile: '#ff9ec4',
    art: (
      <>
        <ellipse cx="32" cy="44" rx="22" ry="10" fill="#7a2150" {...line} />
        <path d="M14 34v8c0 11 36 11 36 0v-8Z" fill="#c91f3c" {...line} />
        <ellipse cx="32" cy="33" rx="18" ry="9" fill="#ff3d5a" {...line} />
        <path d="M32 6v8M15 12l5 7M49 12l-5 7" {...line} fill="none" />
      </>
    ),
  },
  reactiontest: {
    tile: '#ffc56b',
    art: (
      <>
        <circle cx="32" cy="34" r="17" fill="#fff4d6" {...line} />
        <path
          d="M10 28c8 5 36 5 44 0-2-5-8-6-11-6-1-10-5-13-11-13s-10 3-11 13c-3 0-9 1-11 6Z"
          fill="#8a4a24"
          {...line}
        />
        <path d="M21 21c7 3 15 3 22 0" stroke="#ffd22e" strokeWidth="4" fill="none" />
        <path d="M23 36l6 2M41 36l-6 2M26 45h12" {...line} fill="none" />
      </>
    ),
  },
  quickmaths: {
    tile: '#8fe0b0',
    art: (
      <>
        <rect
          x="9"
          y="12"
          width="46"
          height="38"
          rx="5"
          fill="#1f6b4c"
          stroke="#a86a35"
          strokeWidth="5"
        />
        <rect x="6" y="9" width="52" height="44" rx="7" fill="none" {...line} />
        <path
          d="M22 24v12M16 30h12M37 26l10 9M47 26l-10 9"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </>
    ),
  },
  colorword: {
    tile: '#c8b4ff',
    art: (
      <>
        <path
          d="M32 9c15 0 25 9 25 21 0 9-7 12-13 11-5-1-8 2-6 6 2 5-2 8-7 8C17 55 7 45 7 32S18 9 32 9Z"
          fill="#fff"
          {...line}
        />
        <circle cx="20" cy="27" r="5" fill="#ff3d5a" />
        <circle cx="33" cy="19" r="5" fill="#ffd22e" />
        <circle cx="46" cy="27" r="5" fill="#2f6bff" />
        <circle cx="20" cy="41" r="5" fill="#1fbf6b" />
      </>
    ),
  },
  memorymatch: {
    tile: '#8edcf5',
    art: (
      <>
        <path d="M20 12h24l12 15-24 27L8 27Z" fill="#2fc4e8" {...line} />
        <path
          d="M8 27h48M20 12l5 15 7 27 7-27 5-15M25 27l7-15 7 15"
          {...line}
          strokeWidth="2.5"
          fill="none"
        />
      </>
    ),
  },
  tapsequence: {
    tile: '#a9b8ff',
    art: (
      <>
        <rect x="7" y="7" width="50" height="50" rx="12" fill="#2a2257" {...line} />
        <rect x="13" y="13" width="17" height="17" rx="5" fill="#ff3d5a" />
        <rect
          x="34"
          y="13"
          width="17"
          height="17"
          rx="5"
          fill="#fff3b0"
          stroke="#ffd22e"
          strokeWidth="3"
        />
        <rect x="13" y="34" width="17" height="17" rx="5" fill="#1fbf6b" />
        <rect x="34" y="34" width="17" height="17" rx="5" fill="#2f6bff" />
      </>
    ),
  },
  fastesttyper: {
    tile: '#ffd9a8',
    art: (
      <>
        <path d="M17 6h30v22H17Z" fill="#fff" {...line} />
        <path d="M23 13h18M23 20h11" {...line} strokeWidth="3" />
        <path d="M10 28h44l5 26H5Z" fill="#e0574a" {...line} />
        <g fill="#fff">
          <circle cx="19" cy="37" r="3" />
          <circle cx="28" cy="37" r="3" />
          <circle cx="37" cy="37" r="3" />
          <circle cx="46" cy="37" r="3" />
          <rect x="19" y="44" width="26" height="5" rx="2.5" />
        </g>
      </>
    ),
  },
  deadstop: {
    tile: '#b9c4e6',
    art: (
      <>
        <path d="M27 5h10v8H27ZM48 14l6 6" {...line} fill="#ffd22e" />
        <circle cx="32" cy="36" r="21" fill="#2a2257" {...line} />
        <path d="M32 36V22" stroke="#ff3d5a" strokeWidth="4" strokeLinecap="round" />
        <path
          d="M32 19a17 17 0 0 1 15 9"
          fill="none"
          stroke="#ffd22e"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="32" cy="36" r="3.5" fill="#fff" />
      </>
    ),
  },
  rockpaperscissors: {
    tile: '#ffb3a1',
    art: (
      <>
        <path d="M24 33 17 9c-1-5 6-7 8-2l6 20 5-21c1-5 9-3 8 2l-5 24" fill="#ffd9b0" {...line} />
        <path
          d="M17 35c0-6 8-8 11-3 3-4 9-2 9 2 4-4 12-2 12 5v5c0 9-7 14-16 14S16 52 16 43Z"
          fill="#ffd9b0"
          {...line}
        />
        <path d="M28 32v8M37 34v6" {...line} strokeWidth="3" fill="none" />
      </>
    ),
  },
  penalty: {
    tile: '#9be37f',
    art: (
      <>
        <path d="M7 40V11h50v29" fill="none" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
        <path d="M7 40V11h50v29" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
        <path d="M17 13v18M27 13v12M37 13v12M47 13v18M9 21h46" stroke="#fff" strokeWidth="1.8" />
        <circle cx="32" cy="42" r="15" fill="#fff" {...line} />
        <path d="m32 34 8 6-3 9H27l-3-9Z" fill={INK} />
        <path d="M32 34v-6M40 40l6-2M37 49l4 5M27 49l-4 5M24 40l-6-2" {...line} strokeWidth="2.5" />
      </>
    ),
  },
  dropfour: {
    tile: '#9fc6ff',
    art: (
      <>
        <rect x="6" y="14" width="52" height="42" rx="7" fill="#3a49d6" {...line} />
        <g stroke={INK} strokeWidth="2.5">
          <circle cx="18" cy="26" r="5.5" fill="#dfe7ff" />
          <circle cx="32" cy="26" r="5.5" fill="#dfe7ff" />
          <circle cx="46" cy="26" r="5.5" fill="#ffd22e" />
          <circle cx="18" cy="43" r="5.5" fill="#ff3d5a" />
          <circle cx="32" cy="43" r="5.5" fill="#ffd22e" />
          <circle cx="46" cy="43" r="5.5" fill="#ff3d5a" />
        </g>
      </>
    ),
  },
  kaboom: {
    tile: '#ffd86b',
    art: (
      <>
        <circle cx="28" cy="38" r="20" fill="#3a3263" {...line} />
        <path d="m37 16 8 6-4 6-9-6Z" fill="#7285ad" {...line} />
        <path d="M42 18c3-8 9-8 11-3" {...line} fill="none" />
        <path
          d="m54 6 1 5 5 1-4 3 1 5-4-3-5 2 2-5-3-4h5Z"
          fill="#ff7a1a"
          stroke="#ff3d5a"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M16 34c2-6 6-9 11-10"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
          opacity=".6"
        />
      </>
    ),
  },
  coinflip: {
    tile: '#c3f0c8',
    art: (
      <>
        <ellipse cx="33" cy="34" rx="21" ry="22" fill="#d18a08" {...line} />
        <ellipse cx="29" cy="32" rx="20" ry="22" fill="#ffd22e" {...line} />
        <path
          d="m29 20 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z"
          fill="#fff3b0"
          {...line}
          strokeWidth="2.5"
        />
      </>
    ),
  },
}

export const gameTile = (id: GameId): string => ICONS[id].tile

/** A game's emblem on its coloured tile. */
export function GameIcon({ id, className }: { id: GameId; className?: string }) {
  const { tile, art } = ICONS[id]
  return (
    <svg viewBox="0 0 76 76" className={className} aria-hidden="true">
      <rect
        x="2.5"
        y="2.5"
        width="71"
        height="71"
        rx="18"
        fill={tile}
        stroke={INK}
        strokeWidth="5"
      />
      <g transform="translate(9 9) scale(.906)">{art}</g>
    </svg>
  )
}
