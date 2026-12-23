# 1v1 ME

Settle it with a friend, in the browser. Send a link, pick a fighter, and play a best of five across
thirteen quick games. No accounts, nothing to install, phone against laptop is fine.

### [Play it now](https://1v1me-eta.vercel.app)

![Five of the games being won and lost](docs/media/play.webp)

## Try it with a friend

1. Open [1v1me-eta.vercel.app](https://1v1me-eta.vercel.app), choose a name and a fighter, and start a
   room.
2. Send the link, or let them scan the QR code.
3. Tap **I am ready** on both sides.

Nobody around? [Play the bot](https://1v1me-eta.vercel.app/practice), or open the same room in two
windows and lose to yourself.

## The games

![Quick Maths, Memory Match, Tap Sequence, Fastest Typer, Dead Stop, Rock Paper Scissors, Drop Four and Coin Flip](docs/media/games.webp)

| Reflexes                                     | Brains                                            | Nerve                                     |
| -------------------------------------------- | ------------------------------------------------- | ----------------------------------------- |
| **Quick Draw** Shoot on the signal           | **Quick Maths** Out-calculate them                | **Rock Paper Scissors** You know this one |
| **Click Speed** Mash your rocket upwards     | **Color Word** Read the word, ignore the paint    | **Penalty Shootout** Shoot, then save     |
| **Dead Stop** Stop a hidden clock            | **Memory Match** Rebuild a row of gems            | **Kaboom** Take turns cutting wires       |
| **Fastest Typer** Five lines, keyboards only | **Tap Sequence** Repeat a riff that keeps growing | **Coin Flip** When nothing else will do   |
|                                              | **Drop Four** Four in a row wins                  |                                           |

You can choose which games are in, ban or pick some first, watch other people's matches, and send
emotes at the worst possible moment.

## How it works

- **The rules do not know where they run.** The engine in `shared/` is plain TypeScript with no
  network and no DOM. The server puts it behind WebSockets, and practice mode runs the same code in
  the browser tab against a bot.
- **The server decides everything.** Browsers send intentions and receive only what that player may
  see, so the network tab holds no secrets.
- **Dropping out is normal.** Losing signal pauses the match, reconnecting takes back the same seat,
  and reloading in the middle of a round picks it up again.
- **It runs on serverless.** Two players can land on different Vercel instances. One hosts the room,
  the other relays through Redis, and the room moves house if its host goes away.
- **Everything you see is code.** Fighters, stages and icons are SVG and CSS, and the sounds are
  synthesized. There are no image or audio files in the game.

[Architecture](docs/architecture.md) has the details, and [Adding a game](docs/adding-a-game.md)
walks through a new one.

Built with TypeScript, React, Vite, Node, `ws` and Redis. Tested with Vitest and Playwright.

## Run it yourself

Needs Node 22 or later.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. To play from a phone on the same network, run
`npm run dev -w client -- --host` next to `npm run dev -w server` and open the address it prints.

```bash
npm run check                    # types, lint, unit tests, formatting
npm run test:e2e                 # whole matches in a real browser, desktop and phone
npm run build && npm start       # the production build, on port 3001
```

### Deploying

`vercel.json` turns the repository into one Vercel project: the client as static files and the server
as a WebSocket function. Set `REDIS_URL` so that instances can find each other. Without Vercel,
`npm start` serves the whole thing from a single process and does not need Redis.
