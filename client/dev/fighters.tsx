import { createRoot } from 'react-dom/client'
import { FIGHTERS } from '@shared/catalog'
import { Fighter, type Mood } from '../src/art/Fighter'

const MOODS: Mood[] = ['idle', 'focus', 'happy', 'worried', 'hurt']
createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 110px)', gap: 8, padding: 10 }}>
    {MOODS.flatMap((mood, row) =>
      FIGHTERS.map((id, i) => (
        <Fighter
          key={id + mood}
          id={id}
          mood={mood}
          side={(i + row) % 2 ? 'orange' : 'blue'}
          flip={row === 2}
        />
      )),
    )}
  </div>,
)
