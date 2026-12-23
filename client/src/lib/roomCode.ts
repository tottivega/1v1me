import { ROOM_ID } from '@shared/protocol'

const WORDS = [
  'WOLF',
  'FROG',
  'BEAR',
  'TACO',
  'PUNK',
  'JAZZ',
  'MOON',
  'LAVA',
  'BOLT',
  'DUEL',
  'KICK',
  'SLAM',
  'BEEF',
  'FURY',
  'DUCK',
  'ZOOM',
  'ROCK',
  'COLA',
  'NINJA',
  'TURBO',
  'PIZZA',
  'MANGO',
  'ROBOT',
  'COMET',
]

/** Easy to say out loud, and one of 21,600 so strangers rarely collide. */
export function newRoomCode(): string {
  const word = WORDS[Math.floor(Math.random() * WORDS.length)]
  return `${word}-${100 + Math.floor(Math.random() * 900)}`
}

/** Accepts "wolf 42", " WOLF-42 " or a whole pasted invite link. '' if it cannot be a code. */
export function parseRoomCode(raw: string): string {
  const code = raw.includes('/') ? (raw.split('/room/')[1] ?? '').split(/[/?#]/)[0]! : raw
  const clean = code
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16)
  return ROOM_ID.test(clean) ? clean : ''
}
