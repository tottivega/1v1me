import type { StageProps } from '../types'

// Placeholder until the stage is drawn.
export default function Stage({ view }: StageProps<unknown>) {
  return <pre>{JSON.stringify(view, null, 1)}</pre>
}
