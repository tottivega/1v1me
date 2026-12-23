import { createRoot } from 'react-dom/client'
import { Fighter } from '../src/art/Fighter'
import { Logo } from '../src/ui/Logo'
import { Split } from '../src/ui/Split'
import '../src/styles/base.css'

/** The link preview. Screenshot this at 1200 x 630 into `public/share.png`. */
createRoot(document.getElementById('root')!).render(
  <Split>
    <div style={{ position: 'relative', height: 630 }}>
      <div style={{ position: 'absolute', left: 20, bottom: -30, width: 470 }}>
        <Fighter id="fox" side="blue" mood="focus" />
      </div>
      <div style={{ position: 'absolute', right: 20, bottom: -30, width: 470 }}>
        <Fighter id="octopus" side="orange" mood="focus" flip />
      </div>
      <div style={{ position: 'absolute', top: 44, left: 330, width: 540 }}>
        <Logo />
      </div>
    </div>
  </Split>,
)
