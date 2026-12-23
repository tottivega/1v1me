import { useEffect, useState } from 'react'
import { useStore } from '../store'

/**
 * Turns two running totals into moments: the last answer was right or wrong, and
 * a wrong one freezes the player for a while. That freeze waits during a pause,
 * as it does in the rules.
 */
export function useVerdicts(solved: number, misses: number, penaltyMs: number) {
  const [state, setState] = useState({
    solved,
    misses,
    last: null as 'right' | 'wrong' | null,
    count: 0,
    frozen: false,
    /** Of the freeze, when it last started or resumed. */
    leftMs: 0,
  })
  if (state.solved !== solved || state.misses !== misses) {
    const wrong = misses > state.misses
    setState({
      solved,
      misses,
      last: wrong ? 'wrong' : 'right',
      count: state.count + 1,
      frozen: wrong,
      leftMs: wrong ? penaltyMs : 0,
    })
  }
  const paused = useStore((s) => s.frozenAt !== null)
  const { frozen, count, leftMs } = state
  useEffect(() => {
    if (!frozen || paused) return
    const start = performance.now()
    const thaw = setTimeout(() => setState((now) => ({ ...now, frozen: false })), leftMs)
    return () => {
      clearTimeout(thaw)
      const spent = performance.now() - start
      // Only a pause resumes this freeze. A new miss brings its own.
      setState((now) => (now.count === count ? { ...now, leftMs: now.leftMs - spent } : now))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- leftMs is read at the start only
  }, [frozen, count, paused])
  return state
}
