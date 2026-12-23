import type { ReactNode } from 'react'

const INK = '#1b1340'
const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round' } as const

interface Cut {
  name: string
  /** Colour behind the gem on its button. */
  tint: string
  art: ReactNode
}

/** One facet: a lighter or darker plane inside the outline. */
const facet = (d: string, fill: string) => <path d={d} fill={fill} />

/** Six stones, told apart by outline alone. All drawn on a 100 x 100 board. */
export const GEMS: readonly Cut[] = [
  {
    name: 'Ruby heart',
    tint: '#ffc2cc',
    art: (
      <>
        <path d="M50 90 10 48V30l16-16h14l10 10 10-10h14l16 16v18Z" fill="#ff3d5a" {...line} />
        {facet('M26 17h13l9 11-14 16-21 3V31Z', '#ff8c9d')}
        {facet('M61 17h13l13 14v16l-21-3-14-16Z', '#ff6379')}
        {facet('M34 47h32L50 84Z', '#ff5f77')}
        {facet('M69 47l17 2-32 34Z', '#c91f3c')}
        {facet('M24 24l9-3 3 6-10 8Z', '#fff')}
      </>
    ),
  },
  {
    name: 'Emerald block',
    tint: '#b9f3cd',
    art: (
      <>
        <path d="M32 6h36l16 16v56L68 94H32L16 78V22Z" fill="#1fbf6b" {...line} />
        {facet('M33 9h34l-8 16H41ZM19 24l14 9v34l-14 9Z', '#7ff0b0')}
        {facet('M81 24v52l-14-9V33ZM33 91l8-16h18l8 16Z', '#12904d')}
        <path d="M40 25h20l8 8v34l-8 8H40l-8-8V33Z" fill="#43d988" stroke={INK} strokeWidth="3" />
        {facet('M41 31h9L38 50V34Z', '#fff')}
      </>
    ),
  },
  {
    name: 'Topaz star',
    tint: '#ffedb0',
    art: (
      <>
        <path
          d="m50 5 14 28 31 5-22 22 5 32-28-15-28 15 5-32L5 38l31-5Z"
          fill="#ffc21a"
          {...line}
        />
        {facet('M50 11v41L37 35Z', '#fff0a8')}
        {facet('M50 11v41l13-17ZM90 40 50 52l20 8Z', '#ffd95c')}
        {facet('M10 40l40 12-13-17ZM10 40l40 12-20 8Z', '#ffe57f')}
        {facet('M75 87 50 52l20 8ZM75 87 50 52v22Z', '#e08e00')}
        {facet('M25 87l25-35v22Z', '#f0a80a')}
      </>
    ),
  },
  {
    name: 'Sapphire drop',
    tint: '#c3d3ff',
    art: (
      <>
        <path d="M50 4 78 42q8 12 6 24-6 28-34 28T16 66q-2-12 6-24Z" fill="#2f6bff" {...line} />
        {facet('M49 11 33 46 20 64q-1-10 5-20Z', '#a9c1ff')}
        {facet('M51 11l16 35 13 18q1-10-5-20Z', '#1d49c4')}
        {facet('M50 14 35 47h30Z', '#6f9bff')}
        {facet('M35 47h30l12 20-27 23-27-23Z', '#4a80ff')}
        {facet('M50 90 27 68l23 4 23-4Z', '#1d49c4')}
        {facet('M38 51h10l-8 13-6-4Z', '#fff')}
      </>
    ),
  },
  {
    name: 'Amethyst triangle',
    tint: '#e3ccff',
    art: (
      <>
        <path
          d="M50 9q5 0 8 5l35 62q4 12-8 13H15Q3 88 7 76l35-62q3-5 8-5Z"
          fill="#9b4dff"
          {...line}
        />
        {facet('M49 14v28L31 72 12 82Z', '#d2adff')}
        {facet('M51 14v28l18 30 19 10Z', '#7a2be0')}
        {facet('M31 74h38l17 12H14Z', '#6a20cb')}
        {facet('M50 42 68 72H32Z', '#b77dff')}
        {facet('M46 52l3 5-8 12-5 1Z', '#fff')}
      </>
    ),
  },
  {
    name: 'Clear diamond',
    tint: '#d0f6ff',
    art: (
      <>
        <path d="M26 16h48l22 24-46 52L4 40Z" fill="#a5efff" {...line} />
        {facet('M28 19h20L33 39H10Z', '#fff')}
        {facet('M52 19h20l18 20H67Z', '#63d3ee')}
        {facet('M50 19l15 20H35Z', '#dcfaff')}
        {facet('M10 42h23l15 44Z', '#7fe3f8')}
        {facet('M90 42H67L52 86Z', '#35b3d3')}
        {facet('M36 42h28L50 86Z', '#c5f6ff')}
      </>
    ),
  },
]

export function Gem({ kind, className }: { kind: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {GEMS[kind]?.art}
    </svg>
  )
}

/** Stands in for a rival's gem: something is in there, nobody says what. */
export function Pouch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path
        d="M36 34C14 50 8 64 12 78c3 12 16 14 38 14s35-2 38-14c4-14-2-28-24-44Z"
        fill="#8b7bb8"
        {...line}
      />
      <path d="M64 34c22 16 28 30 24 44-3 12-16 14-34 14 20-12 22-34 6-58Z" fill="#675796" />
      <path d="M36 32 26 12l14 6 10-9 10 9 14-6-10 20Z" fill="#a899d1" {...line} />
      <path d="M32 34h36" stroke="#ffd22e" strokeWidth="13" strokeLinecap="round" />
      <path
        d="M32 27.5h36a6.5 6.5 0 0 1 0 13H32a6.5 6.5 0 0 1 0-13Z"
        fill="none"
        {...line}
        strokeWidth="5"
      />
    </svg>
  )
}
