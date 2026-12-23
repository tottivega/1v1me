# 1v1 ME

Two-player minigame duels in the browser. Read [docs/architecture.md](docs/architecture.md) before
changing how things fit together, and [docs/adding-a-game.md](docs/adding-a-game.md) before touching
a game.

```bash
npm run dev         # server on 3001, client on 5173
npm run check       # types, lint, unit tests, formatting
npm run test:e2e    # Playwright against the production build
```

Things that are easy to get wrong:

- Game rules live in `shared/games` and stay pure. No `Date.now()`, `setTimeout` or `Math.random()`:
  use `ctx`, or pausing and replaying break.
- Whatever `view()` returns reaches the player's browser. Leave secrets out of it.
- The client never works out a winner. It draws `view` and `result`.
- No emoji, image files or animation libraries. Art is SVG and CSS, outlined in `--ink`.
- Decorative motion stops under `prefers-reduced-motion`.
- Pushing to `master` deploys.
