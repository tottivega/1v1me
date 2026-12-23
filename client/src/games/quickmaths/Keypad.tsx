import styles from './QuickMaths.module.css'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Backspace', '0', 'Enter']
const NAMES: Record<string, string> = { Backspace: 'Delete', Enter: 'Hand in' }

/** A pocket calculator with nothing in it but the keys. */
export function Keypad({
  hit,
  onPress,
  frozen,
  canSubmit,
  done,
}: {
  /** The last key pressed, on screen or on a real keyboard. */
  hit: { key: string; count: number }
  onPress: (key: string) => void
  frozen: boolean
  canSubmit: boolean
  done: boolean
}) {
  return (
    <div className={styles.pad} data-frozen={frozen} data-done={done}>
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={NAMES[key]}
          className={styles.key}
          data-kind={key.length > 1 ? key : undefined}
          data-ready={key === 'Enter' && canSubmit}
          disabled={done}
          // pointerdown is a whole tap faster than click. Two thumbs may overlap.
          onPointerDown={(event) => {
            event.preventDefault()
            if (event.button === 0) onPress(key)
          }}
          // Only a screen reader or a focused key still gets here.
          onClick={(event) => event.detail === 0 && onPress(key)}
        >
          <span
            // A new element restarts the press animation.
            key={hit.key === key ? hit.count : 'rest'}
            className={hit.key === key ? styles.pressed : ''}
          >
            {key === 'Backspace' ? <DeleteIcon /> : key === 'Enter' ? <CheckIcon /> : key}
          </span>
        </button>
      ))}
      {frozen && (
        <div className={styles.ice}>
          <svg viewBox="0 0 200 200" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0h200v200H0Z" fill="#c4f0ff" opacity=".86" />
            <path d="M0 0h76L0 92ZM120 0h34L0 176v-38ZM200 74v60l-66 66H92Z" fill="#fff" />
            <path
              d="m70 0 14 34-22 22 18 30M200 150l-34-12-14 22-30-8M0 150l26-6 12 20"
              fill="none"
              stroke="#5fb9de"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </svg>
          <strong>Frozen</strong>
          <span className={styles.thaw}>
            <i />
          </span>
        </div>
      )}
    </div>
  )
}

const glyph = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

const DeleteIcon = () => (
  <svg viewBox="0 0 32 24" aria-hidden="true" {...glyph}>
    <path d="M10 3h17a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H10l-8-9ZM15 9l7 7M22 9l-7 7" />
  </svg>
)
const CheckIcon = () => (
  <svg viewBox="0 0 32 24" aria-hidden="true" {...glyph} strokeWidth={4.4}>
    <path d="m6 13 7 7L27 4" />
  </svg>
)
