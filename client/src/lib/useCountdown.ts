import { useEffect, useState } from 'react'
import { useStore, type Countdown } from '../store'

/** Time left on a countdown in ms, or null without one. Stands still while the match waits. */
export function remaining(countdown: Countdown | null, frozenAt: number | null): number | null {
  if (!countdown) return null
  return Math.max(0, countdown.endsAt - (frozenAt ?? performance.now()))
}

/** Whole seconds left. Re-renders only when the number changes. */
export function useSeconds(countdown: Countdown | null, ignoreFreeze = false): number | null {
  const frozenAt = useStore((s) => s.frozenAt)
  const read = () => {
    const ms = remaining(countdown, ignoreFreeze ? null : frozenAt)
    return ms === null ? null : Math.ceil(ms / 1000)
  }
  const [seconds, setSeconds] = useState(read)
  useEffect(() => {
    setSeconds(read())
    if (!countdown) return
    const timer = setInterval(() => setSeconds(read()), 100)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `read` only depends on these
  }, [countdown, frozenAt, ignoreFreeze])
  return seconds
}
