# TV Games

Play together on the TV. The TV is the board and every phone is a controller. No app to install.

- Open the site in a browser on the TV and choose **Open the board**. It shows a QR code and a 4-letter room code.
- Everyone joins from their phone's browser. The first phone in is the host and picks the game.
- The game plays on the TV. Each phone shows that player's buttons, cards and anything only they should see.

Phones talk to the TV directly over WebRTC. The public PeerJS broker is used once per phone for the join
handshake, so the internet is needed to load the page and to join. There is no server of our own, no
accounts and no tracking.

## Run it on your computer

Nothing to build or install. Serve the folder and open it:

```
python -m http.server 8123
```

Then open `http://localhost:8123/tv.html` in one tab and `http://localhost:8123/play.html` in others.
Add `?as=anna`, `?as=ben` and so on to `play.html` so each tab is a different player
(`play.html?as=anna#BCDF`).

Run the tests with `node --test`.

## Add a game

A game is one folder plus one line.

1. Copy `games/_template` to `games/your-game`.
2. Write `tv.js` (runs on the TV and holds the whole game) and `phone.js` (draws what the TV sends and
   reports what the player does).
3. Add one line to `games/index.js`:
   `{ id: 'your-game', name: 'Your Game', min: 2, max: 8, blurb: 'One line about it.' },`

What a game gets:

| On the TV (`tv.js`) | On a phone (`phone.js`) |
|---|---|
| `ctx.root`: your part of the page | `ctx.root`: your part of the page |
| `ctx.players`: `[{ id, name, token, away }]` | `ctx.me`: `{ id, name, token }` |
| `ctx.send(playerId, msg)`, `ctx.broadcast(msg)` | `ctx.send(msg)` |
| `ctx.onInput((playerId, msg) => {})` | `ctx.onMessage((msg) => {})` |
| `ctx.end(ranking)`, `ctx.sound.play(name)` | `ctx.pads` (stick, press), `ctx.buzz(ms)` |
| return `{ sync(playerId), stop() }` | return `{ stop() }` |

Three rules:

- **Send full views.** After each change, send a phone everything it needs to draw its screen, never just
  the change. `sync(playerId)` sends the same thing, and that is all a rejoining phone needs.
- **Check every input.** Whatever a phone sends is untrusted. Check its shape, whose turn it is and its
  limits before using it. Show player text with `textContent`, never `innerHTML`.
- **Finish with a ranking.** `ctx.end([[first], [second, tiedSecond], [third]])`. The top three groups
  score 3, 2 and 1 on the evening's tally.

Messages are JSON and must stay under 16 KB each. Put rules that can be tested without a screen in a
`rules.js` beside the game and test them in `test/`.

## Where things are

```
index.html   landing page        tv.html   the board        play.html   the controller
kit/net.js     links between phones and TV (PeerJS)
kit/room.js    seats, host, who plays, tally, input checks (pure logic, tested)
kit/tv.js      the board page    kit/phone.js   the controller page
kit/pads.js    ready-made phone inputs    kit/sound.js   sound effects made in code
kit/ui.css     the look: felt table, cream card stock, one vermilion accent
games/         one folder per game, listed in games/index.js
vendor/, fonts/   PeerJS, a QR generator and two typefaces, copied in (see vendor/README.md)
```

## Licence

MIT. See `LICENSE`. Vendored files keep their own licences, listed in `vendor/README.md`.
