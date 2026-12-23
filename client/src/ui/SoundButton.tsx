import { useState } from 'react'
import { MuteIcon, SoundIcon } from '../art/icons'
import { changeVolume, currentVolume } from '../lib/sound'
import { IconButton } from './Button'

export function SoundButton({ className }: { className?: string }) {
  const [on, setOn] = useState(currentVolume() > 0)
  return (
    <IconButton
      className={className}
      label={on ? 'Mute sound' : 'Turn sound on'}
      onClick={() => {
        changeVolume(on ? 0 : 0.7)
        setOn(!on)
      }}
    >
      {on ? <SoundIcon /> : <MuteIcon />}
    </IconButton>
  )
}
