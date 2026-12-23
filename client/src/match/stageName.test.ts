import { expect, it } from 'vitest'
import { stageName } from './stageName'

it.each([
  ['Ann', 'Ann'],
  ['Maximiliano', 'Maximilia…'],
  ['Bob the Builder', 'Bob the Bu…'],
  ['WWWWWWWWWWWWWWWW', 'WWWWW…'],
  ['漢字漢字漢字漢字', '漢字漢字漢…'],
])('shows %s as %s', (nickname, short) => expect(stageName(nickname)).toBe(short))
