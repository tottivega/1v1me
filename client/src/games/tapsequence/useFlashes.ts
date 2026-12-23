import { useEffect, useRef, useState } from 'react'
import { LEAD_IN_MS, type TapSequenceView } from '@shared/games/tapsequence'
import { useStore } from '../../store'

/** How much of each step a pad stays lit. The dark rest separates two of the same in a row. */
const LIT = 0.6

export interface Flash {
  /** Which flash of the row this is, or the last one shown while dark. -1 before the first. */
  step: number
  lit: boolean
}
const DARK: Flash = { step: -1, lit: false }

/**
 * Plays the row back on the beat the rules use: a lead-in, then one flash every
 * `stepMs`. The rules set no countdown for this phase, so the clock starts from
 * the view's own `elapsedMs` and stands still while the match waits for someone.
 */
export function useFlashes(view: TapSequenceView): Flash {
  const [flash, setFlash] = useState(DARK)
  const { phase, level, stepMs, length } = view
  // Only read when a row starts: later views must not restart it.
  const startFrom = useRef(0)
  startFrom.current = view.elapsedMs
  useEffect(() => {
    setFlash(DARK)
    if (phase !== 'watch') return
    let last = performance.now()
    let elapsed = startFrom.current
    let shown = DARK
    let frame = 0
    const tick = () => {
      const now = performance.now()
      if (useStore.getState().frozenAt === null) elapsed += now - last
      last = now
      const beat = (elapsed - LEAD_IN_MS) / stepMs
      const step = Math.min(length - 1, Math.floor(beat))
      if (step >= 0) {
        const lit = beat - step < LIT
        if (step !== shown.step || lit !== shown.lit) setFlash((shown = { step, lit }))
        if (step === length - 1 && !lit) return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, level, stepMs, length])
  return phase === 'watch' ? flash : DARK
}
