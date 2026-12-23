import type { ReactNode } from 'react'
import styles from './Town.module.css'

interface FrontProps {
  x: number
  /** Where it meets the street. */
  y: number
  w: number
  h: number
  wall: 'a' | 'b' | 'c' | 'd'
  top: 'step' | 'curve' | 'peak' | 'flat'
  sign?: string
  children?: ReactNode
}

/** One false-front building: a tall flat face with far less behind it. */
function Front({ x, y, w, h, wall, top, sign, children }: FrontProps) {
  const cap = h * 0.16
  const crown = {
    step: `M0 ${cap}h${w * 0.18}V0h${w * 0.64}v${cap}H${w}V${h}H0Z`,
    curve: `M0 ${cap}q${w * 0.2} 0 ${w * 0.24}-${cap * 0.6}q${w * 0.26}-${cap * 0.8} ${w * 0.52} 0q${w * 0.04} ${cap * 0.6} ${w * 0.24} ${cap * 0.6}V${h}H0Z`,
    peak: `M0 ${cap}L${w / 2} 0 ${w} ${cap}V${h}H0Z`,
    flat: `M0 0H${w}V${h}H0Z`,
  }[top]
  const awning = h * 0.62
  return (
    <g transform={`translate(${x} ${y - h})`}>
      <path d={crown} className={styles[wall]} />
      <path d={`M${w * 0.82} ${cap}H${w}V${h}h${-w * 0.18}Z`} className={styles.shade} />
      <g className={styles.plank}>
        <path d={`M0 ${h * 0.36}h${w}M0 ${h * 0.46}h${w}M0 ${h * 0.56}h${w}`} />
      </g>
      {/* Upstairs windows, shutters closed. */}
      {[0.14, 0.62].map((at) => (
        <g key={at} transform={`translate(${w * at} ${h * 0.4})`}>
          <rect width={w * 0.24} height={h * 0.16} className={styles.glass} />
          <path
            d={`M${w * 0.12} 0v${h * 0.16}M0 ${h * 0.08}h${w * 0.24}`}
            className={styles.line}
          />
        </g>
      ))}
      <rect x={w * 0.1} y={h * 0.68} width={w * 0.8} height={h * 0.32} className={styles.dark} />
      {children ?? (
        <path
          d={`M${w * 0.34} ${h * 0.76}h${w * 0.15}v${h * 0.16}h${-w * 0.15}ZM${w * 0.51} ${h * 0.76}h${w * 0.15}v${h * 0.16}h${-w * 0.15}Z`}
          className={styles.door}
        />
      )}
      <path
        d={`M${-w * 0.04} ${awning + h * 0.09}L${w * 0.04} ${awning}h${w * 0.92}l${w * 0.08} ${h * 0.09}Z`}
        className={styles.awning}
      />
      <path
        d={`M${w * 0.02} ${awning + h * 0.09}V${h}M${w * 0.98} ${awning + h * 0.09}V${h}`}
        className={styles.post}
      />
      <rect x={-w * 0.05} y={h * 0.96} width={w * 1.1} height={h * 0.06} className={styles.walk} />
      {sign && (
        <g transform={`translate(${w * 0.14} ${h * 0.15})`}>
          <rect width={w * 0.72} height={h * 0.17} rx="5" className={styles.board} />
          <text x={w * 0.36} y={h * 0.13} className={styles.letters} fontSize={h * 0.125}>
            {sign}
          </text>
        </g>
      )}
    </g>
  )
}

/** Main street at noon. Its colours come from the stage, which flips them all at once. */
export function Town({ noon }: { noon: boolean }) {
  return (
    <div className={styles.town} aria-hidden="true">
      <i className={styles.halo} />
      <i className={styles.sun} />
      <svg viewBox="0 0 1000 1000" className={styles.rays}>
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d="M500 500 380-600h240Z" transform={`rotate(${(i * 360) / 14} 500 500)`} />
        ))}
      </svg>
      <svg viewBox="0 0 1200 200" preserveAspectRatio="xMidYMax slice" className={styles.mesas}>
        <path d="M-20 210V128h90l20-54h150l24 62h120l22-30h70l16 30h210l26-48h120l18-34h110l26 74h240v82Z" />
      </svg>
      <div className={styles.ground} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.street}>
        <path d="M44 0h12l74 100H-30Z" className={styles.dust} />
        <path d="M48 0 16 100h7L49 0ZM51 0l26 100h7L52 0Z" className={styles.rut} />
      </svg>
      <svg viewBox="0 0 160 300" className={styles.tower}>
        <path d="M22 130h116v172H22Z" className={styles.c} />
        <path d="M110 130h28v172h-28Z" className={styles.shade} />
        <path d="M12 132 80 26l68 106Z" className={styles.a} />
        <path d="M80 28V4" className={styles.line} />
        <circle cx="80" cy="150" r="42" className={styles.face} />
        <path d="M80 114v7M80 179v7M44 150h7M109 150h7" className={styles.line} />
        {/* A minute to twelve, until it is twelve. */}
        <g className={styles.hands}>
          <path d="M80 150v-18" transform={noon ? undefined : 'rotate(-3 80 150)'} />
          <path d="M80 150v-30" transform={noon ? undefined : 'rotate(-22 80 150)'} />
        </g>
        <path d="M58 302v-50q22-26 44 0v50Z" className={styles.dark} />
      </svg>
      <svg viewBox="0 0 1000 500" className={`${styles.row} ${styles.left}`}>
        <Front x={862} y={398} w={120} h={150} wall="b" top="peak" />
        <Front x={690} y={414} w={184} h={246} wall="d" top="step" sign="Bank" />
        <Front x={432} y={438} w={272} h={340} wall="a" top="curve" sign="Saloon" />
        <Front x={20} y={480} w={420} h={452} wall="c" top="step" sign="Hotel" />
        <Front x={-460} y={490} w={480} h={420} wall="b" top="flat" />
      </svg>
      <svg viewBox="0 0 1000 500" className={`${styles.row} ${styles.right}`}>
        <Front x={18} y={398} w={120} h={140} wall="c" top="flat" />
        <Front x={126} y={414} w={184} h={236} wall="a" top="peak" sign="Barber" />
        <Front x={296} y={438} w={272} h={350} wall="b" top="step" sign="Sheriff" />
        <Front x={560} y={480} w={420} h={446} wall="d" top="curve" sign="Feed" />
        <Front x={980} y={490} w={480} h={420} wall="a" top="flat" />
      </svg>
      <div className={styles.roll}>
        <svg viewBox="0 0 100 100" className={styles.weed}>
          <circle cx="50" cy="50" r="42" />
          <path d="M14 40c30-30 60-20 74 6M20 72c10-40 50-50 66-14M36 14c-14 40 10 62 42 60M60 10c26 30 10 70-24 78M12 54c26 20 54 20 76-2M30 28c24 0 40 20 38 52" />
        </svg>
      </div>
    </div>
  )
}
