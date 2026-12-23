import { useEffect, useRef, useState } from 'react'
import type { TyperView } from '@shared/games/fastesttyper'
import { noise, notes } from '../../lib/sound'
import { isTouchDevice } from '../../store'
import type { StageProps } from '../types'
import { Newspaper } from './Newspaper'
import { Newsroom } from './Newsroom'
import { Paper } from './Paper'
import { Reporter } from './Reporter'
import { Typewriter } from './Typewriter'
import { useTyping } from './useTyping'
import styles from './FastestTyper.module.css'

/** A newsroom at midnight. Both reporters race through the same page. */
export default function FastestTyper({
  view,
  me,
  rival,
  watching,
  send,
  result,
}: StageProps<TyperView>) {
  const { lines } = view
  const confirmed = view.progress[me.id]!
  const theirs = view.progress[rival.id]!
  const playing = !watching && !result
  const { position, stroke, slips } = useTyping({ lines, confirmed, enabled: playing, send })
  const mine = watching ? confirmed : position
  const root = useFocus(playing)
  const away = useAway(playing)
  const [touch] = useState(isTouchDevice)

  const total = lines.reduce((sum, line) => sum + line.length, 0)
  const lettersOf = ({ line, chars }: { line: number; chars: number }) =>
    lines.slice(0, line).reduce((sum, l) => sum + l.length, 0) + chars
  const gap = lettersOf(mine) - lettersOf(theirs)

  useEffect(() => {
    if (stroke.count === 0) return
    if (stroke.ok) clack(1, stroke.key === ' ')
    else {
      noise({ f: 260, t: 0.07, gain: 0.5, type: 'lowpass' })
      notes({ f: [150, 110], t: 0.1, type: 'square', gain: 0.1 })
    }
  }, [stroke])
  useOnChange(mine.line, () => carriageReturn(1))
  useOnChange(theirs.line, () => carriageReturn(0.25))
  useOnChange(theirs.chars, () => clack(0.13, false))
  useEffect(() => {
    if (!result) return
    noise({ f: [400, 2600], t: 0.4, gain: 0.26, q: 2 })
    noise({ f: [700, 160], t: 0.16, at: 0.42, gain: 0.6 })
    notes({ f: [150, 60], t: 0.18, at: 0.42, type: 'sine', gain: 0.5 })
  }, [result])

  const leader = watching && gap < 0 ? theirs : mine
  const markers = [
    { player: rival, progress: theirs, flip: true },
    ...(watching ? [{ player: me, progress: mine, flip: false }] : []),
  ]
  const target = playing ? lines[mine.line]?.[mine.chars] : undefined
  return (
    // Holding the focus here keeps keys away from the buttons in the corners.
    <div className={styles.room} ref={root} tabIndex={-1}>
      <Newsroom />
      <div className={styles.layout}>
        <div className={styles.machine}>
          <Paper
            lines={lines}
            at={leader}
            slips={slips}
            stroke={stroke}
            active={playing}
            fresh={playing && mine.line === 0 && mine.chars === 0 && !touch}
            markers={markers}
          />
          <Typewriter stroke={stroke} target={target} />
          {touch && playing && stroke.count === 0 && (
            <p className={styles.note}>
              <strong>This one needs a keyboard</strong>
              Connect one and start typing.
            </p>
          )}
          {away && playing && (
            <p className={styles.note} role="status">
              <strong>Click to keep typing</strong>
              Your keys are going somewhere else.
            </p>
          )}
        </div>
        <Reporter
          player={me}
          place="left"
          lines={lines}
          progress={mine}
          behind={gap < -8}
          share={lettersOf(mine) / total}
          result={result}
        />
        <Reporter
          player={rival}
          place="right"
          lines={lines}
          progress={theirs}
          behind={gap > 8}
          share={lettersOf(theirs) / total}
          result={result}
        />
      </div>
      {result && (
        <Newspaper
          winner={[me, rival].find((p) => p.id === result.winnerId) ?? null}
          loser={result.winnerId === me.id ? rival : me}
          mine={!watching && result.winnerId === me.id}
        />
      )}
    </div>
  )
}

/** Takes the focus on arrival and again after every click, unless a dialog is open. */
function useFocus(enabled: boolean) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!enabled) return
    const take = () => {
      if (!document.querySelector('dialog[open]')) root.current?.focus({ preventScroll: true })
    }
    take()
    let timer: ReturnType<typeof setTimeout>
    // Afterwards, so the click still does what it was meant to do.
    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(take)
    }
    window.addEventListener('click', later)
    window.addEventListener('focus', later)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('click', later)
      window.removeEventListener('focus', later)
    }
  }, [enabled])
  return root
}

/** True while another window or tab has the keyboard. */
function useAway(enabled: boolean) {
  const [away, setAway] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const leave = () => setAway(true)
    const back = () => setAway(false)
    window.addEventListener('blur', leave)
    window.addEventListener('focus', back)
    return () => {
      window.removeEventListener('blur', leave)
      window.removeEventListener('focus', back)
    }
  }, [enabled])
  return away
}

function useOnChange(value: number, react: () => void) {
  const latest = useRef(react)
  latest.current = react
  const before = useRef(value)
  useEffect(() => {
    if (before.current === value) return
    before.current = value
    latest.current()
  }, [value])
}

function clack(gain: number, soft: boolean) {
  const f = soft ? 900 : 1900 + Math.random() * 900
  noise({ f, t: 0.035, gain: 0.5 * gain, q: 1.4 }, { f: 340, t: 0.05, at: 0.012, gain: 0.4 * gain })
}
function carriageReturn(gain: number) {
  notes(
    { f: 2093, t: 0.5, type: 'sine', gain: 0.22 * gain },
    { f: 4186, t: 0.25, type: 'sine', gain: 0.08 * gain },
  )
  noise({ f: [900, 2600], t: 0.2, at: 0.06, gain: 0.24 * gain, q: 5 })
}
