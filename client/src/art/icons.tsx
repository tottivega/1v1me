import type { ReactNode } from 'react'
import type { Emote } from '@shared/protocol'

/** Interface glyphs, drawn on a 24 x 24 board in the current text colour. */
const glyph = (paths: ReactNode) =>
  function Glyph({ size = 22 }: { size?: number }) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {paths}
      </svg>
    )
  }

export const SoundIcon = glyph(
  <>
    <path d="M4 9.5v5h4l5 4v-13l-5 4Z" fill="currentColor" />
    <path d="M17 9a4.5 4.5 0 0 1 0 6M20 6a9 9 0 0 1 0 12" />
  </>,
)
export const MuteIcon = glyph(
  <>
    <path d="M4 9.5v5h4l5 4v-13l-5 4Z" fill="currentColor" />
    <path d="m17 9.5 5 5m0-5-5 5" />
  </>,
)
export const LeaveIcon = glyph(<path d="M10 4H5v16h5M10 12h11m-4-4 4 4-4 4" />)
export const SmileIcon = glyph(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 14.5q3.5 3.5 7 0M9 9.5v.1M15 9.5v.1" />
  </>,
)
export const EyeIcon = glyph(
  <>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
  </>,
)
export const CheckIcon = glyph(<path d="m4.5 12.5 5 5 10-11" />)
export const CrossIcon = glyph(<path d="m6 6 12 12M18 6 6 18" />)
export const BackIcon = glyph(<path d="M20 12H5m6-6.5L4.5 12l6.5 6.5" />)
export const DiceIcon = glyph(
  <>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M8.5 8.5v.1M15.5 15.5v.1M12 12v.1" />
  </>,
)

const INK = '#1b1340'
const line = {
  stroke: INK,
  strokeWidth: 3,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

const EMOTE_ART: Record<Emote, ReactNode> = {
  laugh: (
    <>
      <circle cx="24" cy="24" r="19" fill="#ffd22e" {...line} />
      <path d="M12 20q4-6 8 0M28 20q4-6 8 0" {...line} fill="none" />
      <path d="M13 26h22q0 12-11 12T13 26Z" fill="#7a1539" {...line} />
      <path
        d="M8 22q-6 5-2 8 4 1 4-6ZM40 22q6 5 2 8-4 1-4-6Z"
        fill="#8fe0ff"
        {...line}
        strokeWidth="2.5"
      />
    </>
  ),
  fire: (
    <>
      <path
        d="M25 4c2 9 14 13 14 26 0 9-7 14-15 14S9 39 9 30c0-7 4-10 6-15 3 2 4 4 5 7 4-4 6-10 5-18Z"
        fill="#ff5a1f"
        {...line}
      />
      <path d="M24 24c1 5 7 6 7 12 0 4-3 6-7 6s-7-3-7-7c0-5 6-6 7-11Z" fill="#ffd22e" />
    </>
  ),
  skull: (
    <>
      <path
        d="M24 5c11 0 18 7 18 17 0 6-3 10-7 12v8H13v-8c-4-2-7-6-7-12C6 12 13 5 24 5Z"
        fill="#fff"
        {...line}
      />
      <ellipse cx="17" cy="23" rx="5" ry="6" fill={INK} />
      <ellipse cx="31" cy="23" rx="5" ry="6" fill={INK} />
      <path d="M20 42v-6M28 42v-6" {...line} />
    </>
  ),
  clap: (
    <>
      <path
        d="M12 27 23 14c3-3 7 0 5 4l-3 4 9-8c3-3 7 1 4 4l-4 5c4-2 7 1 4 5L27 40c-6 5-14 4-17-2-1-4 0-8 2-11Z"
        fill="#ffd9b0"
        {...line}
      />
      <path d="M12 8l2 5M21 4v5M5 15l5 2" {...line} />
    </>
  ),
}

export function EmoteIcon({ emote, size = 40 }: { emote: Emote; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      {EMOTE_ART[emote]}
    </svg>
  )
}
