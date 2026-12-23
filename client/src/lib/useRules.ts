import { useEffect, useRef, useState } from 'react'
import type { RoomConfig } from '@shared/protocol'
import { useStore } from '../store'

/** After this long without an answer, the room's own rules are the truth again. */
const PATIENCE_MS = 3000

/**
 * The rules as the host last set them, before the room has confirmed them. Each change
 * sends all the rules, so it has to build on the one before it and not on the last
 * answer: over a slow line, a second quick tap would otherwise undo the first.
 */
export function useRules(confirmed: RoomConfig) {
  const send = useStore((s) => s.send)
  const [pending, setPending] = useState<RoomConfig | null>(null)
  const latest = useRef(confirmed)
  const settled = !pending || same(pending, confirmed)
  const rules = settled ? confirmed : pending

  useEffect(() => {
    latest.current = rules
  }, [rules])
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setPending(null), settled ? 0 : PATIENCE_MS)
    return () => clearTimeout(timer)
  }, [pending, settled])

  const change = (patch: (rules: RoomConfig) => Partial<RoomConfig>) => {
    const next = { ...latest.current, ...patch(latest.current) }
    if (next.games.length === 0) return
    latest.current = next
    setPending(next)
    send({ type: 'config', config: next })
  }
  return [rules, change] as const
}

function same(a: RoomConfig, b: RoomConfig): boolean {
  return (
    a.bestOf === b.bestOf &&
    a.draft === b.draft &&
    a.draftCount === b.draftCount &&
    a.open === b.open &&
    a.games.join() === b.games.join()
  )
}
