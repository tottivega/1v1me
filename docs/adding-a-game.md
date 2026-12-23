# Adding a game

A game is two files that never meet: **rules** that decide everything, and a **stage** that draws
whatever the rules say. TypeScript asks for each missing piece once the id exists.

1. **`shared/catalog.ts`**: add the id, name, a one-sentence `howTo` and a `kind`.
2. **`shared/games/<id>.ts`**: implement `GameRules`, then list it in `shared/games/index.ts`.
3. **`client/src/games/<id>/<Name>.tsx`**: draw the stage, then list it in `client/src/games/index.ts`.
4. **`client/src/art/GameIcon.tsx`**: draw its icon.

`shared/games/games.test.ts` picks the new game up by itself. It plays 120 rounds between bots to
check that rounds end and no seat is favoured, and throws garbage input at it. Add a `describe` for
the rules that make the game what it is.

## Rules

- Hold secrets back in `view(state, viewer)`. Whatever it returns reaches that person's browser.
  A spectator is `viewer === null`.
- Validate every field of `input`. It comes from the network.
- Use `ctx.after`, `ctx.deadline` and `ctx.now()`, never `setTimeout` or `Date.now()`. They stop
  when a player drops out and the match pauses.
- Use `ctx.random()`, so tests can replay a round.
- `ctx.finish(winnerId, holdMs)` ends the round. `holdMs` is how long the ending stays on screen.
- Give both players the same material. If the luck differs, the game is unfair.
- Write a bot that is fun to beat.

## Stages

A stage receives `StageProps<View>` (`client/src/games/types.ts`). `clickspeed` is a good example.

**It draws, it does not decide.** Never work out a winner or a score in the client. Read them from
`view` and `result`. Local state is for feel only: answering a tap before the network does, or
timing an animation.

**It works for everyone who sees it.** The same component renders for both players and for
spectators. `me` stands on the left. When `watching` is true there is no "me" to speak of: hide the
controls and the words "you" and "your". A stage can also mount halfway through a round (after a
reload), so it must look right from the current `view` alone.

**Layout.** The stage fills its box (`height: 100%`) and never scrolls. It has to work from
360 x 560 to 1920 x 1000, in portrait and landscape. The HUD above it already shows names, wins, the
countdown and the game's name, so do not repeat them. Buttons for reactions, sound and leaving float
over the top corners: keep the first 60px at the top left (60px wide) and top right (110px wide)
free of anything that matters. On phones, put controls within reach of a thumb.

**Look.** Each game is its own place: one full-bleed illustrated scene with its own palette, not a
card on a page. What holds them together: ink outlines (`var(--ink)`, 4px), hard shadows with no
blur, flat colour, `var(--display)` for the words that matter, and the two fighters. `me.side` and
`rival.side` give the colours. Draw with SVG and CSS. No emoji, no image files, no animation
libraries, no gradients as decoration, no all-caps.

**The fighters react.** `<Fighter mood look flip />` is how a stage shows tension: worried when
behind, `moodAfter(result.winnerId, id)` once decided. The left one looks right, the right one is
flipped.

**Every action answers.** Within a frame of the tap: something moves and something sounds
(`notes`, `noise` and `sfx` in `lib/sound.ts`). A rival's action should be visible too. The ending
is the best moment, so stage it: `result` arrives while the last view stays up for a second or more.

**Honest about input.** `send` returns false when the input went nowhere, as when the match is paused.
Show a tap as done only after a true, or the screen and the rules drift apart.

**Accessible.** Controls are real buttons with names, and playable from a keyboard (`useStageKeys`). Colour is never
the only signal. Decorative motion stops under `prefers-reduced-motion`, while motion that carries
information stays. Controls are at least 44px.

**Words.** Short, plain, sentence case. Say what to do now ("Your turn", "Wait for it").

**Performance.** Animate `transform` and `opacity`. No timers that re-render the whole stage many
times a second. If something has to follow the clock, animate it with CSS or a ref in
`requestAnimationFrame`.
