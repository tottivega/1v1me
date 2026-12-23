const ROOM = 11

/** Capital W and M, and most scripts drawn in squares, take about double the width. */
const widthOf = (letter: string) =>
  /[WM@%\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]|\p{Extended_Pictographic}/u.test(
    letter,
  )
    ? 1.7
    : 1

/**
 * A nickname short enough for a sentence on a stage, where "did not pick" matters
 * more than the end of a name. The full one is in the corner of the screen.
 */
export function stageName(nickname: string): string {
  let width = 0
  let short = ''
  for (const letter of nickname) {
    width += widthOf(letter)
    if (width > ROOM) return `${[...short].slice(0, -1).join('').trim()}…`
    short += letter
  }
  return nickname
}
