import { FIGHTERS, type FighterId } from '@shared/catalog'
import { Fighter, fighterName, type Side } from '../art/Fighter'
import { sfx } from '../lib/sound'
import styles from './FighterPicker.module.css'

interface FighterPickerProps {
  value: FighterId
  onChange: (id: FighterId) => void
  side: Side
  /** The rival's fighter, which cannot be chosen. */
  taken?: FighterId
}

export function FighterPicker({ value, onChange, side, taken }: FighterPickerProps) {
  return (
    <div className={styles.grid} role="radiogroup" aria-label="Fighter">
      {FIGHTERS.map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={id === value}
          aria-label={fighterName(id)}
          title={fighterName(id)}
          disabled={id === taken}
          onClick={() => {
            sfx.tap()
            onChange(id)
          }}
        >
          <Fighter id={id} side={side} mood={id === value ? 'happy' : 'idle'} />
        </button>
      ))}
    </div>
  )
}
