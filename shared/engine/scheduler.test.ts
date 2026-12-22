import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Scheduler } from './scheduler'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('freezes timers and the clock while paused', () => {
  const scheduler = new Scheduler()
  const fn = vi.fn()
  const timer = scheduler.after(1000, fn)
  vi.advanceTimersByTime(400)
  scheduler.pause()
  vi.advanceTimersByTime(10_000)
  expect(fn).not.toHaveBeenCalled()
  expect(timer.remaining()).toBe(600)
  expect(scheduler.now()).toBe(400)

  scheduler.resume()
  vi.advanceTimersByTime(599)
  expect(fn).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(fn).toHaveBeenCalledOnce()
  expect(scheduler.now()).toBe(1000)
})

it('holds timers that were added while paused', () => {
  const scheduler = new Scheduler()
  const fn = vi.fn()
  scheduler.pause()
  scheduler.after(100, fn)
  vi.advanceTimersByTime(1000)
  expect(fn).not.toHaveBeenCalled()
  scheduler.resume()
  vi.advanceTimersByTime(100)
  expect(fn).toHaveBeenCalledOnce()
})

it('never fires after being disposed', () => {
  const scheduler = new Scheduler()
  const fn = vi.fn()
  scheduler.after(100, fn)
  scheduler.dispose()
  scheduler.after(100, fn)
  scheduler.resume()
  vi.advanceTimersByTime(1000)
  expect(fn).not.toHaveBeenCalled()
})
