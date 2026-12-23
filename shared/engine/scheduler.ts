/**
 * Timers that can be paused together and thrown away together.
 *
 * Every delay in a match goes through one of these. Pausing for a dropped
 * player freezes all of them, and disposing a finished round guarantees that
 * nothing it scheduled can fire into the next one.
 *
 * It reads `performance.now()` because the wall clock jumps when a machine syncs
 * its time, and games here are decided by milliseconds.
 */
export interface Timer {
  cancel(): void
  remaining(): number
}

interface Entry {
  fn: () => void
  left: number
  startedAt: number
  handle: ReturnType<typeof setTimeout> | null
}

export class Scheduler {
  private entries = new Set<Entry>()
  private paused = false
  private disposed = false
  private elapsed = 0
  private runningSince = performance.now()

  /** Milliseconds of unpaused time since creation. Only ever moves forward. */
  now(): number {
    return this.elapsed + (this.paused ? 0 : Math.max(0, performance.now() - this.runningSince))
  }

  after(ms: number, fn: () => void): Timer {
    const entry: Entry = { fn, left: ms, startedAt: performance.now(), handle: null }
    if (!this.disposed) {
      this.entries.add(entry)
      if (!this.paused) this.arm(entry)
    }
    return {
      cancel: () => this.drop(entry),
      remaining: () => {
        if (!this.entries.has(entry)) return 0
        const spent = entry.handle === null ? 0 : performance.now() - entry.startedAt
        return Math.max(0, entry.left - spent)
      },
    }
  }

  pause(): void {
    if (this.paused || this.disposed) return
    this.elapsed = this.now()
    this.paused = true
    for (const entry of this.entries) {
      if (entry.handle === null) continue
      clearTimeout(entry.handle)
      entry.handle = null
      entry.left = Math.max(0, entry.left - (performance.now() - entry.startedAt))
    }
  }

  resume(): void {
    if (!this.paused || this.disposed) return
    this.paused = false
    this.runningSince = performance.now()
    for (const entry of this.entries) this.arm(entry)
  }

  dispose(): void {
    for (const entry of [...this.entries]) this.drop(entry)
    this.disposed = true
  }

  private arm(entry: Entry): void {
    entry.startedAt = performance.now()
    entry.handle = setTimeout(() => {
      this.entries.delete(entry)
      entry.fn()
    }, entry.left)
  }

  private drop(entry: Entry): void {
    if (entry.handle !== null) clearTimeout(entry.handle)
    this.entries.delete(entry)
  }
}
