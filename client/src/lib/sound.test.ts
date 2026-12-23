// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'

const param = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  setTargetAtTime: vi.fn(),
})
const node = () => {
  const it = { gain: param(), frequency: param(), start: vi.fn(), stop: vi.fn(), connect: vi.fn() }
  it.connect.mockImplementation((to: unknown) => to)
  return it
}

it('waits for sleeping audio, and drops what has gone stale by then', async () => {
  const started: ReturnType<typeof node>[] = []
  const wakes: { yes: () => void; no: (reason: Error) => void }[] = []
  const fake = {
    state: 'interrupted',
    currentTime: 0,
    destination: {},
    createGain: node,
    createDynamicsCompressor: node,
    createOscillator: () => {
      const osc = node()
      started.push(osc)
      return osc
    },
    resume: () => new Promise<void>((yes, no) => wakes.push({ yes, no })),
  }
  vi.stubGlobal('AudioContext', function () {
    return fake
  })
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
  const { changeVolume, sfx } = await import('./sound')
  changeVolume(1)

  sfx.tap()
  now.mockReturnValue(2000)
  sfx.tap()
  expect(started).toHaveLength(0)
  now.mockReturnValue(2100)
  wakes[0]!.yes()
  await Promise.resolve()
  expect(started).toHaveLength(1)

  // A device with no audio at all says no, and nothing may be thrown.
  sfx.tap()
  wakes.at(-1)!.no(new Error('no device'))
  await Promise.resolve()
  expect(started).toHaveLength(1)

  fake.state = 'running'
  sfx.tap()
  expect(started).toHaveLength(2)
})
