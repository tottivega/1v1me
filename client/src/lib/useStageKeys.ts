import { useEffect, useRef } from 'react'

const isPress = (key: string) => key === 'Enter' || key === ' '

/**
 * Keyboard play for a stage. Listens everywhere, so nothing needs focus first,
 * but a focused button outside the stage keeps the keys that press it, and an
 * open dialog keeps them all.
 *
 * Return true from the handler when the key was used.
 */
export function useStageKeys(onKey: (event: KeyboardEvent) => boolean | void): void {
  const latest = useRef(onKey)
  latest.current = onKey
  useEffect(() => {
    const used = new Set<string>()
    const down = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (document.querySelector('dialog[open]')) return
      const control = event.target instanceof Element && event.target.closest('button, a, input')
      if (control && !control.closest('[data-stage]') && isPress(event.key)) return
      if (!latest.current(event)) return
      used.add(event.key)
      event.preventDefault()
    }
    // Some browsers press a focused button when the key comes back up.
    const up = (event: KeyboardEvent) => {
      if (used.delete(event.key) && isPress(event.key)) event.preventDefault()
    }
    // Muting with the mouse should not leave the space bar on the mute button. Caught on
    // the way down, before the click changes what is under it.
    const click = (event: MouseEvent) => {
      const control = event.target instanceof Element && event.target.closest('button')
      if (event.detail > 0 && control && !control.closest('[data-stage]')) control.blur()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('click', click, true)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('click', click, true)
    }
  }, [])
}
