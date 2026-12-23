// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useStore } from '../store'
import { useVerdicts } from './useVerdicts'

beforeEach(() => {
  vi.useFakeTimers()
  useStore.setState({ frozenAt: null })
})
afterEach(() => void vi.useRealTimers())

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

it('freezes after a miss, and holds the freeze through a pause', () => {
  const { result, rerender } = renderHook(([solved, misses]) => useVerdicts(solved, misses, 900), {
    initialProps: [0, 0] as [number, number],
  })
  expect(result.current.frozen).toBe(false)
  rerender([0, 1])
  wait(500)
  act(() => useStore.setState({ frozenAt: performance.now() }))
  wait(5000)
  expect(result.current.frozen).toBe(true)
  act(() => useStore.setState({ frozenAt: null }))
  wait(350)
  expect(result.current.frozen).toBe(true)
  wait(100)
  expect(result.current.frozen).toBe(false)
  rerender([1, 1])
  expect(result.current).toMatchObject({ last: 'right', frozen: false })
})
