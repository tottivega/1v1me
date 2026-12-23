import type { Stroke } from './useTyping'
import styles from './FastestTyper.module.css'

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

/** The machine itself. Its keys follow the real keyboard. */
export function Typewriter({ stroke, target }: { stroke: Stroke; target: string | undefined }) {
  const key = (letter: string) => {
    const hit = stroke.key === letter
    return (
      <i
        key={letter}
        className={letter === ' ' ? styles.bar : styles.key}
        data-target={letter === target}
      >
        <b
          key={hit ? stroke.count : 'rest'}
          className={hit ? (stroke.ok ? styles.struck : styles.jammed) : undefined}
        >
          {letter.toUpperCase()}
        </b>
      </i>
    )
  }
  return (
    <div className={styles.typewriter} aria-hidden="true">
      <div className={styles.platen}>
        <i className={styles.knob} />
        <i className={styles.knob} />
        <i className={styles.lever} />
        <i className={styles.bail} />
      </div>
      <div className={styles.body}>
        <div className={styles.plate}>
          <i />
          <span>Deadline 88</span>
          <i />
        </div>
        <div className={styles.keys}>
          {ROWS.map((row) => (
            <div key={row}>{[...row].map(key)}</div>
          ))}
          <div>{key(' ')}</div>
        </div>
      </div>
    </div>
  )
}
