# Architecture

One rule explains most of the code: **the rules of the game do not know where they are running.**

```
shared/            Pure TypeScript. No sockets, no React, no Node.
  catalog.ts       Which games and fighters exist
  protocol.ts      Every message that crosses the wire
  games/           One file per game: its rules, what each player may see, and a bot
  engine/          Rooms, rounds, the game queue, pausable timers, practice

server/            Gives a room a network
  hub.ts           Connects sockets to rooms, wherever those rooms live
  directory.ts     Where rooms are findable from: memory, or Redis

client/            Draws what it is told
  net/             A socket that puts itself back together
  store.ts         The last thing the server said, and nothing else
  match/           What surrounds a game: HUD, intro, results
  games/           One stage per game
  art/             Fighters and icons, all SVG

api/server.js      The same server as a Vercel Function
```

## One engine, two hosts

`Room` takes messages in and calls `send(memberId, message)`. The server connects that to
WebSockets. Practice mode connects it to a bot, inside the browser tab. So practice is the real game,
works with no backend, and there is no second implementation to keep in step.

## State, not patches

On every change the server sends the whole `RoomView`, plus the current game as each viewer may see
it. A player who reconnects, a spectator who arrives late and a player who never left reach the same
state by the same path. Rooms are small, so this costs a few hundred bytes.

Countdowns travel as time remaining. Client and server clocks never have to agree.

## Trust

- Clients send intentions. Rules validate them and decide.
- `view(state, viewer)` decides what a browser receives. Secrets are left out, not hidden with CSS.
  Spectators get no more than the players do: one could be a rival's second tab.
- Joining returns a private token, and only the token reclaims a seat. Player ids are public.
- Reaction times are measured in the browser, since a duel should not be won by the better
  connection. The server knows when it sent the signal and rejects claims that cannot be true.

## When someone drops out

Every timer goes through the room's `Scheduler`. When a player disconnects it pauses, and the round
freezes with its clock. They have 20 seconds to return to the same seat before the match is forfeit.
The client reconnects by itself, and a reload counts as a reconnection. Absences add up over a match,
so dropping out again and again ends in a forfeit too. A round that was already decided keeps its
result, whoever leaves.

## More than one server

On Vercel, two players in one room can land on different instances that share no memory. Redis is the
meeting point:

- The first instance to need a room **claims** it and runs it. The claim expires after 12 seconds
  unless it is renewed.
- Other instances **relay** their players' messages to it over pub/sub.
- When nobody is left on the hosting instance, it hands over a **snapshot** and the room continues
  elsewhere. It waits a moment first, so a reload finds its round where it was. After a move the score
  and any decided round survive, and an undecided round starts again.
- Only the holder of the claim can save or delete a snapshot, so an instance that was suspended and
  wakes up late cannot overwrite newer state.
- An instance that hears from a player it does not know sends them to look for the room again.
- If the instance dies, its claim runs out and another one picks the room up from its last snapshot.

Without `REDIS_URL` everything happens in one process and none of this is involved.

Vercel ends a socket after five minutes, so the client replaces an ageing one between rounds: the new
socket takes the seat before the old one lets go.

## Tests

| What    | How                                                                                    |
| ------- | -------------------------------------------------------------------------------------- |
| Rules   | Unit tests, plus 120 bot matches per game for fairness and endings, plus garbage input |
| Rooms   | Fake timers: disconnects, forfeits, rematches, drafts, moving between processes        |
| Servers | Real sockets; two instances over a fake directory, and over real Redis in CI           |
| Browser | Playwright on desktop and phone against the production build                           |
