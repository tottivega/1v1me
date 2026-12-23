import type { Side } from '@shared/games/coinflip'

const line = { stroke: '#1b1340', strokeWidth: 6, strokeLinejoin: 'round' } as const

/** Gold with a crowned champion. Silver with the same champion's behind. */
const METAL = {
  heads: { rim: '#ffc21a', field: '#ffe27a', shine: '#fff3b8', shade: '#e09a06' },
  tails: { rim: '#aab4e6', field: '#dfe4ff', shine: '#ffffff', shade: '#8490cc' },
} as const

export function CoinFace({ side, className }: { side: Side; className?: string }) {
  const metal = METAL[side]
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <circle cx="100" cy="100" r="96" fill={metal.rim} {...line} strokeWidth="8" />
      {Array.from({ length: 28 }, (_, i) => (
        <path
          key={i}
          d="M100 8v11"
          stroke={metal.shade}
          strokeWidth="6"
          strokeLinecap="round"
          transform={`rotate(${(i * 360) / 28} 100 100)`}
        />
      ))}
      <circle cx="100" cy="100" r="75" fill={metal.field} {...line} strokeWidth="5" />
      <path
        d="M39 92a62 62 0 0 1 38-49"
        fill="none"
        stroke={metal.shine}
        strokeWidth="9"
        strokeLinecap="round"
      />
      {side === 'heads' ? <Head /> : <Tail />}
    </svg>
  )
}

function Head() {
  return (
    <g>
      <path d="M62 158q4-26 38-26t38 26q-38 20-76 0Z" fill="#e8505f" {...line} />
      <path d="M57 98 52 66l26 12M143 98l5-32-26 12" fill="#e09a06" {...line} />
      <path
        d="M100 76c30 0 48 15 48 38 0 22-22 38-48 38s-48-16-48-38c0-23 18-38 48-38Z"
        fill="#ffb02e"
        {...line}
      />
      <path d="M76 130q24-20 48 0-6 18-24 18t-24-18Z" fill="#fff3d1" />
      <g fill="#1b1340">
        <ellipse cx="80" cy="110" rx="6.5" ry="8.5" />
        <ellipse cx="120" cy="110" rx="6.5" ry="8.5" />
        <path d="M92 122h16q-2 9-8 9t-8-9Z" />
      </g>
      <path d="M90 137q10 8 20 0" fill="none" {...line} strokeLinecap="round" strokeWidth="5" />
      <path d="m62 82-8-42 26 17 20-29 20 29 26-17-8 42q-38-14-76 0Z" fill="#ff5a6e" {...line} />
      <g fill="#fff3b8">
        <circle cx="100" cy="60" r="6" />
        <circle cx="76" cy="66" r="4.5" />
        <circle cx="124" cy="66" r="4.5" />
      </g>
    </g>
  )
}

/** The same fighter walking off: two ears, no face, and one enormous tail. */
function Tail() {
  return (
    <g>
      <path d="M50 164q2-46 36-46t36 46q-36 18-72 0Z" fill="#8b6bff" {...line} />
      <path d="m55 86-3-36 24 16M117 86l3-36-24 16" fill="#8b6bff" {...line} />
      <path
        d="M86 62c26 0 40 14 40 34s-16 32-40 32-40-12-40-32 14-34 40-34Z"
        fill="#a68bff"
        {...line}
      />
      <path d="M58 122q28 14 56 0l4 14q-32 14-64 0Z" fill="#ff5a6e" {...line} />
      <path
        d="M92 166c34 8 66-10 68-46 1-24-14-34-12-56-24 10-34 32-26 54 6 18-8 28-28 26-14 0-16 18-2 22Z"
        fill="#c9b8ff"
        {...line}
      />
      <path d="M160 116c0-24-14-32-12-52-20 8-30 26-28 44l12-8 8 12 10-10Z" fill="#fff" {...line} />
    </g>
  )
}
