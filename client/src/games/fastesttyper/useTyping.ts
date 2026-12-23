import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'

export interface Progress {
  line: number
  chars: number
}

/** The last key, right or wrong. `count` tells two equal presses apart. */
export interface Stroke {
  key: string
  ok: boolean
  count: number
}

/** How often to check whether the rules caught up with the fingers. */
const RESEND_MS = 150

const isBehind = (a: Progress, b: Progress) =>
  a.line < b.line || (a.line === b.line && a.chars < b.chars)

/**
 * Runs ahead of the network. Letters count here at once and are sent as text.
 * The rules drop text that arrives too early or out of order, so everything
 * they have not confirmed goes out again until they have.
 */
export function useTyping({
  lines,
  confirmed,
  enabled,
  send,
}: {
  lines: string[]
  confirmed: Progress
  enabled: boolean
  send: (type: string, fields?: Record<string, unknown>) => void
}) {
  const [typed, setTyped] = useState<Progress>({ line: confirmed.line, chars: confirmed.chars })
  const [stroke, setStroke] = useState<Stroke>({ key: '', ok: true, count: 0 })
  /** Letters that took more than one try, as "line:char". */
  const [slips, setSlips] = useState<ReadonlySet<string>>(new Set())

  // Refs, because several keys can land before the next render.
  const at = useRef(typed)
  const known = useRef(confirmed)
  const sentAt = useRef(0)
  known.current = confirmed
  if (isBehind(at.current, confirmed)) at.current = { ...confirmed }
  const position = isBehind(typed, confirmed) ? confirmed : typed

  const actions = useRef({
    /** Sends whatever the rules have not confirmed, oldest line first. */
    push() {
      sentAt.current = performance.now()
      const { line, chars } = at.current
      for (let i = known.current.line; i < line; i++) send('type', { line: i, text: lines[i] })
      const text = lines[line]?.slice(0, chars)
      if (text) send('type', { line, text })
    },
    press(key: string) {
      const { line, chars } = at.current
      const target = lines[line]?.[chars]
      if (target === undefined) return
      const ok = key === target
      // Many people end a line with a space. It is not a mistake.
      if (!ok && key === ' ' && chars === 0) return
      setStroke(({ count }) => ({ key, ok, count: count + 1 }))
      if (!ok) {
        setSlips((old) => new Set(old).add(`${line}:${chars}`))
        return
      }
      const done = chars + 1 === lines[line]!.length
      at.current = done ? { line: line + 1, chars: 0 } : { line, chars: chars + 1 }
      setTyped(at.current)
      actions.current.push()
    },
  })

  useEffect(() => {
    if (!enabled) return
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      if (document.querySelector('dialog[open]')) return
      const onButton = event.target instanceof HTMLButtonElement
      if (event.key === 'Enter' && !onButton) event.preventDefault()
      const key = letterOf(event)
      if (!key || (key === ' ' && onButton)) return
      // Space would scroll and a slash would open the search in some browsers.
      event.preventDefault()
      const { frozenAt, status } = useStore.getState()
      if (event.repeat || frozenAt !== null || status === 'offline') return
      actions.current.press(key)
    }
    const timer = setInterval(() => {
      const waited = performance.now() - sentAt.current
      if (waited >= RESEND_MS && isBehind(known.current, at.current)) actions.current.push()
    }, RESEND_MS)
    window.addEventListener('keydown', down)
    return () => {
      window.removeEventListener('keydown', down)
      clearInterval(timer)
    }
  }, [enabled])

  return { position, stroke, slips }
}

/** The letter on the key in lower case, also with caps lock or a non-Latin layout. */
function letterOf({ key, code }: KeyboardEvent): string | null {
  if (/^[ -~]$/.test(key)) return key.toLowerCase()
  if (key.length === 1 && /^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase()
  return null
}
