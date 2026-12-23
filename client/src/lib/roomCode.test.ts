import { expect, it } from 'vitest'
import { newRoomCode, parseRoomCode } from './roomCode'

it.each([
  ['wolf 42', 'WOLF-42'],
  ['  WOLF-42 ', 'WOLF-42'],
  ['https://example.com/room/WOLF-42?x=1', 'WOLF-42'],
  ['<b>', ''],
  ['42', ''],
  ['https://example.com/', ''],
])('reads %j as %j', (raw, code) => expect(parseRoomCode(raw)).toBe(code))

it('makes codes that survive a round trip', () => {
  for (let i = 0; i < 200; i++) {
    const code = newRoomCode()
    expect(parseRoomCode(code)).toBe(code)
  }
})
