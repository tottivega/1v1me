import { useEffect, useRef } from 'react'

/**
 * Keyboard play for a stage. Listens everywhere, so nothing needs focus first,
 * but leaves keys alone when they belong to a control outside the stage, such as
 * the leave button or a dialog.
 *
 * Return true from the handler when the key was used.
 */
export function useStageKeys(onKey: (event: KeyboardEvent) => boolean | void): void {
  const latest = useRef(onKey)
  latest.current = onKey
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const elsewhere = event.target instanceof Element && event.target.closest('header, dialog')
      if (elsewhere || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (latest.current(event)) event.preventDefault()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
