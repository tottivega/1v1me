import type { ReactNode } from 'react'
import styles from './Shop.module.css'

const COBALT = '#3a63d8'
const CHERRY = '#e8506b'

/** Porcelain. Each piece stands on y = 0 and is about 100 tall. */
const PIECES: Record<string, ReactNode> = {
  teapot: (
    <>
      <path d="M44-52c34-8 38 34 4 34" fill="none" strokeWidth="13" />
      <path d="M44-52c34-8 38 34 4 34" fill="none" stroke="#fff" strokeWidth="4" />
      <path d="m-44-34-34-24-10 6 26 42 20 4Z" />
      <path d="M-50-36c0-28 22-36 50-36s50 8 50 36S34 0 0 0s-50-8-50-36Z" />
      <path d="M-26-70c4-14 48-14 52 0Z" />
      <circle cy="-88" r="8" />
      <path d="M-46-26q46 18 92 0" fill="none" stroke={COBALT} strokeWidth="8" />
    </>
  ),
  vase: (
    <>
      <path d="M-16-116h32l-6 24c40 18 36 72 12 92h-44c-24-20-28-74 12-92Z" />
      <path d="M-33-50q33 14 66 0M-33-34q33 14 66 0" fill="none" stroke={CHERRY} strokeWidth="7" />
    </>
  ),
  plate: (
    <>
      <circle cy="-50" r="50" />
      <circle cy="-50" r="32" fill="none" stroke={COBALT} strokeWidth="7" />
      <path d="M0-66v32M-16-50h32" stroke={COBALT} strokeWidth="7" />
    </>
  ),
  cups: (
    <>
      <path d="M26-32c24-4 24 24 2 22" fill="none" strokeWidth="6" />
      <path d="M-32-44h64q0 44-22 44h-20q-22 0-22-44Z" />
      <path d="M22-76c24-4 24 24 2 22" fill="none" strokeWidth="6" />
      <path d="M-30-88h60q0 44-20 44h-20q-20 0-20-44Z" />
      <path d="M-28-74h56M-29-30h58" stroke={CHERRY} strokeWidth="7" />
    </>
  ),
  urn: (
    <>
      <path d="M-34-84c-34-10-30 38 2 34M34-84c34-10 30 38-2 34" fill="none" strokeWidth="6" />
      <path d="M-22-112h44v14c34 14 28 66-8 84l8 14h-44l8-14c-36-18-42-70-8-84Z" />
      <path d="m0-78 18 20L0-38l-18-20Z" fill={COBALT} />
    </>
  ),
  cat: (
    <>
      <path d="M-30 0c-8-34 4-44 8-50-12-14-8-40-6-54l16 12h24l16-12c2 14 6 40-6 54 4 6 16 16 8 50Z" />
      <path d="M-14-72v5M14-72v5M-6-58q6 6 12 0" fill="none" />
      <path d="M-22-42q22 10 44 0" fill="none" stroke={CHERRY} strokeWidth="8" />
      <circle cy="-32" r="6" fill="#ffd22e" />
    </>
  ),
}
/** What is left of anything, afterwards. */
const SHARDS = (
  <>
    <path d="M-44 0q-4-26 10-34l12 14 10-18 10 38ZM12 0l6-24 12 10 12-14q8 16 2 28Z" />
    <path d="M-34-12q14 6 26 2" fill="none" stroke={COBALT} strokeWidth="7" />
  </>
)

const SHELVES: Array<{ y: number; items: Array<[kind: string, x: number]> }> = [
  {
    y: 190,
    items: [
      ['urn', 90],
      ['plate', 214],
      ['teapot', 350],
      ['vase', 486],
      ['cups', 588],
      ['cat', 1010],
      ['plate', 1126],
      ['urn', 1254],
      ['teapot', 1398],
      ['vase', 1530],
    ],
  },
  {
    y: 400,
    items: [
      ['cups', 70],
      ['cat', 180],
      ['vase', 290],
      ['plate', 404],
      ['urn', 530],
      ['teapot', 670],
      ['cups', 800],
      ['plate', 920],
      ['vase', 1040],
      ['teapot', 1170],
      ['cat', 1310],
      ['plate', 1424],
      ['urn', 1550],
    ],
  },
]

/** The worst possible place for a bomb. */
export function Shop({ rattle, blown }: { rattle: number; blown: boolean }) {
  return (
    <div className={styles.shop} data-blown={blown} aria-hidden="true">
      <svg viewBox="0 0 1600 560" preserveAspectRatio="xMidYMax slice" className={styles.wall}>
        <path d="M-1200-900h4000v1500h-4000Z" className={styles.paper} />
        {Array.from({ length: 34 }, (_, i) => (
          <path key={i} d={`M${-860 + i * 100}-900h50v1500h-50Z`} className={styles.stripe} />
        ))}
        {SHELVES.map(({ y, items }) => (
          <g key={y}>
            <path d={`M-1200 ${y + 22}h4000v20h-4000Z`} className={styles.shadow} />
            <g key={rattle} className={rattle ? styles.rattle : undefined}>
              {items.map(([kind, x], i) => (
                <g key={x} transform={`translate(${x} ${y})`} className={styles.china}>
                  <g style={{ animationDelay: `${(i % 3) * 40}ms` }}>
                    {blown && i % 5 !== 2 ? SHARDS : PIECES[kind]}
                  </g>
                </g>
              ))}
            </g>
            <path d={`M-1200 ${y}h4000v24h-4000Z`} className={styles.shelf} />
          </g>
        ))}
      </svg>
      <div className={styles.table} />
    </div>
  )
}
