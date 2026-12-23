/** Milliseconds as the stopwatch shows them. */
export const toSeconds = (ms: number) => (ms / 1000).toFixed(2)

export function missText(stop: number, targetMs: number): string {
  const off = stop - targetMs
  const size = Math.abs(off) < 10 ? (Math.abs(off) / 1000).toFixed(3) : toSeconds(Math.abs(off))
  if (off === 0) return 'Dead on'
  return `${size} ${off < 0 ? 'early' : 'late'}`
}
