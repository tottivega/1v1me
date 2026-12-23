import { getVolume, setVolume as storeVolume } from './storage'

/**
 * Every sound is synthesized, so there is nothing to download and nothing to
 * wait for. The context only starts after a tap, as browsers require.
 */
let context: AudioContext | null = null
let master: GainNode | null = null
let volume = getVolume()

function output(): { ctx: AudioContext; out: AudioNode } | null {
  if (volume === 0 || typeof AudioContext === 'undefined') return null
  if (!context) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = volume * 0.6
    // Mashing stacks dozens of hits; this keeps the sum from clipping.
    const limiter = context.createDynamicsCompressor()
    master.connect(limiter).connect(context.destination)
  }
  return { ctx: context, out: master! }
}

type Play = (ctx: AudioContext, out: AudioNode) => void

/** A sound asked for while the audio was still waking is dropped after this long. */
const FRESH_MS = 250
let waiting: { play: Play; since: number }[] = []

/**
 * The clock of a sleeping context stands still, so anything scheduled on it would come
 * out all at once on waking. Those sounds wait here instead, and only the fresh ones play.
 */
function playNow(play: Play): void {
  const audio = output()
  if (!audio) return
  if (audio.ctx.state === 'running') return play(audio.ctx, audio.out)
  waiting.push({ play, since: performance.now() })
  wake()
}

/** Phones also put audio to sleep for calls and other apps ("interrupted" on iOS). */
function wake(): void {
  if (!context || !master || volume === 0 || context.state === 'running') return
  const [ctx, out] = [context, master]
  ctx.resume().then(
    () => {
      const fresh = waiting.filter(({ since }) => performance.now() - since < FRESH_MS)
      waiting = []
      for (const { play } of fresh) play(ctx, out)
    },
    // No audio device, or not allowed yet. The game goes on in silence.
    () => (waiting = []),
  )
}
// iOS only lets audio start when a finger lifts, and most stages play on the way down.
if (typeof window !== 'undefined') window.addEventListener('pointerup', wake, { passive: true })

export function currentVolume(): number {
  return volume
}
export function changeVolume(value: number): void {
  volume = value
  storeVolume(value)
  if (master && context) master.gain.setTargetAtTime(value * 0.6, context.currentTime, 0.02)
}

interface Note {
  /** Hz. A pair glides from the first to the second. */
  f: number | [number, number]
  /** Seconds. */
  t?: number
  at?: number
  type?: OscillatorType
  gain?: number
}

export function notes(...list: Note[]): void {
  playNow((ctx, out) => playNotes(ctx, out, list))
}

function playNotes(ctx: AudioContext, out: AudioNode, list: Note[]): void {
  for (const { f, t = 0.12, at = 0, type = 'triangle', gain = 0.3 } of list) {
    const start = ctx.currentTime + at
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    const [from, to] = Array.isArray(f) ? f : [f, f]
    osc.type = type
    osc.frequency.setValueAtTime(from, start)
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + t)
    env.gain.setValueAtTime(0.0001, start)
    env.gain.exponentialRampToValueAtTime(gain, start + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, start + t)
    osc.connect(env).connect(out)
    osc.start(start)
    osc.stop(start + t + 0.02)
  }
}

interface Burst {
  /** Filter frequency in Hz. A pair sweeps. */
  f: number | [number, number]
  t?: number
  at?: number
  gain?: number
  q?: number
  type?: BiquadFilterType
}

let whiteNoise: AudioBuffer | null = null
export function noise(...list: Burst[]): void {
  playNow((ctx, out) => playNoise(ctx, out, list))
}

function playNoise(ctx: AudioContext, out: AudioNode, list: Burst[]): void {
  if (!whiteNoise) {
    whiteNoise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = whiteNoise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  for (const { f, t = 0.1, at = 0, gain = 0.3, q = 1, type = 'bandpass' } of list) {
    const start = ctx.currentTime + at
    const source = ctx.createBufferSource()
    source.buffer = whiteNoise
    source.loop = true
    const filter = ctx.createBiquadFilter()
    const [from, to] = Array.isArray(f) ? f : [f, f]
    filter.type = type
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, start)
    if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, start + t)
    const env = ctx.createGain()
    env.gain.setValueAtTime(gain, start)
    env.gain.exponentialRampToValueAtTime(0.0001, start + t)
    source.connect(filter).connect(env).connect(out)
    source.start(start, Math.random() * 0.5)
    source.stop(start + t + 0.02)
  }
}

/** The shared vocabulary. Games add their own with `notes` and `noise`. */
export const sfx = {
  tap: () => notes({ f: [520, 700], t: 0.05, gain: 0.16 }),
  back: () => notes({ f: [520, 340], t: 0.07, gain: 0.16 }),
  ready: () => notes({ f: 523, t: 0.09 }, { f: 784, t: 0.16, at: 0.08 }),
  join: () =>
    notes({ f: 392, t: 0.09 }, { f: 523, t: 0.09, at: 0.08 }, { f: 659, t: 0.18, at: 0.16 }),
  tick: () => notes({ f: 660, t: 0.07, type: 'square', gain: 0.1 }),
  go: () =>
    notes({ f: 1046, t: 0.24, type: 'square', gain: 0.13 }, { f: 1318, t: 0.24, gain: 0.2 }),
  good: () => notes({ f: 880, t: 0.07, gain: 0.24 }, { f: 1318, t: 0.13, at: 0.06, gain: 0.24 }),
  bad: () => notes({ f: [220, 110], t: 0.24, type: 'sawtooth', gain: 0.18 }),
  hit: () => {
    noise({ f: [900, 300], t: 0.09, gain: 0.5 })
    notes({ f: [170, 60], t: 0.12, type: 'sine', gain: 0.6 })
  },
  whoosh: () => noise({ f: [300, 2400], t: 0.22, gain: 0.22, q: 2 }),
  bell: () => {
    const ring = [0, 0.16]
    notes(
      ...ring.flatMap((at) => [
        { f: 1480, t: 0.7, at, type: 'sine' as const, gain: 0.22 },
        { f: 2217, t: 0.4, at, type: 'sine' as const, gain: 0.12 },
      ]),
    )
  },
  roundWin: () =>
    notes({ f: 523, t: 0.1 }, { f: 659, t: 0.1, at: 0.09 }, { f: 784, t: 0.26, at: 0.18 }),
  roundLose: () => notes({ f: 392, t: 0.14 }, { f: [330, 262], t: 0.34, at: 0.13 }),
  draw: () => notes({ f: 440, t: 0.14 }, { f: 440, t: 0.2, at: 0.16 }),
  matchWin: () =>
    notes(
      ...[523, 523, 523, 698, 880, 784, 880, 1046].map((f, i) => ({
        f,
        t: i === 7 ? 0.7 : 0.13,
        at: [0, 0.12, 0.24, 0.36, 0.52, 0.66, 0.78, 0.92][i]!,
        type: 'square' as const,
        gain: 0.12,
      })),
    ),
  matchLose: () =>
    notes(
      { f: [392, 370], t: 0.28, type: 'sawtooth', gain: 0.13 },
      { f: [349, 330], t: 0.28, at: 0.3, type: 'sawtooth', gain: 0.13 },
      { f: [311, 220], t: 0.8, at: 0.6, type: 'sawtooth', gain: 0.13 },
    ),
}
