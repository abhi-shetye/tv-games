# TV Games

Play together on the TV. The TV is the board and every phone is a controller. No app to install.

- Open the site in a browser on the TV and choose **Open the board**. It shows a QR code and a 4-letter room code.
- Everyone joins from their phone's browser, on the same Wi-Fi as the TV. The first phone in is the host and
  picks the game.
- The game plays on the TV. Each phone shows that player's buttons, cards and anything only they should see.

Phones talk to the TV directly over WebRTC. The public PeerJS broker is used once per phone for the join
handshake, so the internet is needed to load the page and to join. There is no server of our own, no
accounts and no tracking. There is no relay either, so a phone must be able to reach the TV on the local
network.

## In the box

28 games, on four shelves. The host's phone shows them by kind.

| Game | Kind | Players | What it is |
|---|---|---|---|
| Ludo | Board | 2 to 4 | Roll a six to set out, send rivals back to their yard and bring all four pieces home. |
| Snakes and Ladders | Board | 2 to 6 | Roll and move. Ladders lift you, snakes drop you. All luck, so anyone can win. |
| Tic Tac Toe | Board | 2 | Three in a row wins a round. A quick match, the best of five. |
| Four in a Row | Board | 2 | Drop pieces into the rack. The first to line up four wins. |
| Reversi | Board | 2 | Trap the other player's pieces between yours and they turn into yours. Most pieces wins. |
| Dots and Boxes | Board | 2 to 4 | Draw one line a turn. Close a box to score and draw again. |
| Checkers | Board | 2 | Jump over pieces to take them. A capture must be taken, and the far row makes a king. |
| Chess | Board | 2 | The whole game, with five minutes each on the clock so it cannot stall the party. |
| Sea Battle | Board | 2 | Hide your fleet on your phone, then take turns to shoot. A hit shoots again. |
| Carrom | Board | 2 to 4 | Flick the striker to pocket the coins. Black 1, white 2, and 5 for the queen if you cover it. |
| City Deeds | Board | 2 to 6 | Roll round the board, buy cities and collect rent. After 30 minutes the richest player wins. |
| Bluff | Cards | 3 to 8 | Play cards face down and say what they are. Lie well, and call out the liars. |
| Last Card | Cards | 2 to 8 | Match the suit or the number to shed your cards. Skip, Flip, +2 and Wild cards stir it up. |
| Rummy | Cards | 2 to 6 | Draw one, discard one. Be the first with every card in a set or a run. |
| Teen Patti | Cards | 3 to 8 | Three cards each. Bet blind or look first, and bluff for the pot. Chips only, no money. |
| Tambola | Cards | 2 to 16 | The TV calls numbers. Mark your ticket and be first to claim a line or the full house. |
| Memory Match | Cards | 2 to 6 | Turn over two cards a turn. Find a pair, keep it and go again. |
| Bumper Arena | Action | 2 to 8 | Shove the others off a shrinking island. Last one standing takes the round. |
| Tap Sprint | Action | 2 to 12 | A sprint down the track. Tap left, right, left, right as fast as you can. |
| Flap Race | Action | 2 to 10 | Tap to flap through the gaps in the towers. The last one in the air wins the round. |
| Snake Arena | Action | 2 to 10 | Eat seeds to grow, and do not hit a wall or a snake. The last snake alive wins the round. |
| Light Trails | Action | 2 to 8 | Your line never goes away. Box the others in; touch a line and you are out. |
| Air Hockey | Action | 2 or 4 | Slide your mallet, smack the puck into the other goal. One against one or two against two; first to 7. |
| Tank Battle | Action | 2 to 8 | Tanks in a maze. Shots bounce off the walls, and one hit knocks you out. |
| Bomb Maze | Action | 2 to 4 | Blow up crates, find longer blasts, and box the others in. The last one standing wins the round. |
| Chalk Circuit | Action | 2 to 12 | Race toy cars round a chalk track. Grab a die for a Spring, Marbles, a Cork bumper or a Magnet. |
| Quiz | Party | 2 to 16 | Ten questions, four answers, fifteen seconds each. Right and fast scores most. |
| Draw & Guess | Party | 3 to 16 | One player draws a secret word on their phone. Everyone else races to guess it. |

When more people are in the room than a game takes, the ones who have waited longest play and the rest
watch; the next game turns it round. In a game with turns the host has a "Skip this turn" button for a
player who has wandered off.

House rules worth knowing:

- **Tic Tac Toe** is the plain 3 by 3 game, best of five rounds.
- **Chess** promotes a pawn to a queen without asking. Each player has five minutes.
- **Carrom** is point carrom: everyone shoots from the one base line, in any direction. Pocket a coin and
  you shoot again. The queen counts only if you pocket another coin with it or on your next shot. Pocket
  the striker and you lose a point.
- **City Deeds** has no trading and no auctions. Short of money, your cheapest deeds go back to the bank
  at half price. After 30 minutes the round is finished and the richest player wins.
- **Teen Patti** is played for chips that exist only in that game. A player who runs out is lent more.
- **Rummy** is one deal of seven cards; the phone sorts your sets and runs for you.
- **Tambola**: the TV calls a number every six seconds, and says it aloud when sound is on and the TV's
  browser has a voice. Early five, each line and the full house are prizes.
- The action games other than Air Hockey and Chalk Circuit are a few short rounds with points.

In the games with a stick and a button (Bumper Arena, Tank Battle, Bomb Maze) the stick starts on the left
with the button on the right. "Move the stick to the right" swaps them, and the phone remembers
the choice. A phone held sideways gets the stick at one end of the screen and the button at the other.

The quiz questions are in `games/quiz/packs/general.json` and the drawing words in
`games/draw-guess/words/general.json`. Edit those files to add your own. A question looks like
`{ "q": "...", "options": ["four", "different", "answer", "texts"], "answer": 0 }`, where `answer` is the
position of the right option, counted from 0. `node --test` checks both files.

### Chalk Circuit: steering, items, tracks

The car drives itself. There are two ways to steer, and the "Steer with" button on the phone switches
between them. The phone remembers the choice; it is kept on the phone and sent nowhere.

- **Buttons:** hold Left or Right to steer, and both to brake.
- **Stick:** drag sideways to steer and pull down to brake. A short drag turns gently, a long one turns hard.

A phone held sideways gets the steering at the ends of the screen. Drive over a die to get an item, and use
it with the button:

| Item | What it does |
|---|---|
| Spring | A short burst of speed. |
| Marbles | Drops three behind you. A car that hits one skids for a second. |
| Cork bumper | For 5 seconds marbles and knocks do not slow you, and you shove harder. |
| Magnet | Pulls you toward the car ahead for a few seconds. |

Cars further back get the better items. A race is 3 laps and ends 15 seconds after the winner; a cup is 3
races, and the cup leader starts the next race at the back.

The tracks are in `games/chalk-circuit/tracks.js`: each is a list of points in a box 1600 wide and 840 high,
and the notes at the top of that file say how to draw one. `node --test` checks every track. To watch cars
drive a track without a phone in each hand, open the board as `tv.html?autodrive`. Speeds, steering and item
times are the `TUNE` numbers at the top of `games/chalk-circuit/rules.js`.

## If a phone cannot join

The phone says which step failed. It keeps trying, so it joins by itself once the cause is gone.

| The phone says | What it means | What to do |
|---|---|---|
| No board is open with code ... | No TV has that code. | Check the code on the TV. A TV left closed for 6 hours gets a new code. |
| This phone cannot reach the join service. | The phone did not get an answer from the PeerJS broker. | Check that the phone is online. Turn off any ad blocker or VPN. |
| The TV is there, but this phone cannot get through to it. | The phone found the TV but no direct link opens. | On Android 17 or later, allow "Nearby devices" for the browser (Settings, Apps, Chrome, Permissions): without it Android keeps the browser off the local network and nothing asks for it. Use the same Wi-Fi as the TV, not mobile data or a guest network. Turn off any VPN. On an iPhone use Safari; other browsers need "Local Network" allowed in Settings. |
| This browser cannot link to the TV. | The browser has no WebRTC. | Open the page in Chrome, or in Safari on an iPhone. |
| This phone has an old copy. | The TV runs a newer copy of the site, and fetching it again did not help. | Close the tab and scan the code on the TV again. |
| Could not join. Reload the page and try again. | The phone still runs a copy of the site from before 30 December 2026. | Reload the page on that phone. |

If every phone fails at the third step, the router keeps Wi-Fi devices apart (often called "client
isolation" or "AP isolation"). Turn that off in the router's settings.

## After an update

A page that was left open, or that the browser kept a copy of, still runs the old files. A phone like that
once showed an empty screen for a game it did not know, while the host's phone had the controls. So the TV
and each phone now tell each other a version number when the phone joins. The older page fetches the site
again and reloads by itself; a TV waits until no game is on, and keeps its room code.

If you publish a change yourself: raise `VERSION` in `kit/net.js` by one with every push that changes what
the TV or a phone runs. Without that the pages cannot tell old from new.

## Run it on your computer

Nothing to build or install. Serve the folder and open it:

```
python -m http.server 8123
```

Then open `http://localhost:8123/tv.html` in one tab and `http://localhost:8123/play.html` in others.
Add `?as=anna`, `?as=ben` and so on to `play.html` so each tab is a different player
(`play.html?as=anna#BCDF`).

Run the tests with `node --test`.

To fill a room without sixteen phones, open `http://localhost:8123/test/phones.html?n=16#BCDF` (use the code
on the board). It puts 16 controllers on one page, each a different player who joins by themselves.

To watch a whole game without touching anything, open
`http://localhost:8123/test/table.html?n=4&game=carrom&monkey=150&quick`. It puts the board and 4 phones on
one page, picks the game, and presses random buttons on every phone. `quick` shortens the games. `pw` and
`ph` set the phones' size (`pw=640&ph=360` is a phone held sideways). In the console, `table.state()` says
what every screen shows and `await table.check()` plays, runs the accessibility check and reports.

To check a screen for accessibility, run this in the browser console of any page of the site:
`(await import('/test/audit.js')).audit()`. It lists missing names, small touch targets, low contrast,
heading jumps and sideways scroll. It does not replace a run with the keyboard or a screen reader.

## Accessibility

- Text contrast is at least 4.5:1 in the light scheme, the dark scheme and on the board. Borders, focus rings
  and player pieces are at least 3:1. Every piece also carries the player's initial, and every state has a
  word beside its colour.
- Everything on a phone works with the keyboard: Tab, Enter and Space, arrow keys on the sticks and pads, Esc
  to close a menu. Touch targets are at least 48 px, except the squares of a board 7 or 8
  squares wide on a narrow phone, which are 36 to 45 px wide. Pages hold at 320 px wide with no sideways scroll.
- A line of text beside every canvas and board says what is happening, for screen readers.
- Animations stop when the device asks for reduced motion.
- Known limits: drawing needs a pointer or a finger, the quiz and drawing clocks cannot be extended, and the
  board is made to be watched, so a player who cannot see the TV misses the island, the board, the drawing
  and the race track.

## Add a game

A game is one folder plus one line.

1. Copy `games/_template` to `games/your-game`.
2. Write `tv.js` (runs on the TV and holds the whole game) and `phone.js` (draws what the TV sends and
   reports what the player does).
3. Add one line to `games/index.js`:
   `{ id: 'your-game', kind: 'board', name: 'Your Game', min: 2, max: 8, blurb: 'One line about it.' },`
   (`kind` is the shelf: `board`, `cards`, `action` or `party`)
4. Draw its picture in `games/thumbs.js`, under the same id. Without one, the game's lid shows its initial and
   `npm test` fails.

What a game gets:

| On the TV (`tv.js`) | On a phone (`phone.js`) |
|---|---|
| `ctx.root`: your part of the page | `ctx.root`: your part of the page |
| `ctx.players`: `[{ id, name, token, away }]` | `ctx.me`: `{ id, name, token }` |
| `ctx.send(playerId, msg)`, `ctx.broadcast(msg)` | `ctx.send(msg)` |
| `ctx.onInput((playerId, msg) => {})` | `ctx.onMessage((msg) => {})` |
| `ctx.end(ranking)`, `ctx.sound.play(name)` | `ctx.pads` (stick, slide, press, hold, draw), `ctx.buzz(ms)` |
| return `{ sync(playerId), stop(), skip() }` | return `{ stop() }` |

`skip()` is optional. A game with turns adds `turns: true` to its line in `games/index.js`; the host then
gets a "Skip this turn" button, for a player who has wandered off, and the TV calls `skip()`.

Three rules:

- **Send full views.** After each change, send a phone everything it needs to draw its screen, never just
  the change. `sync(playerId)` sends the same thing, and that is all a rejoining phone needs.
- **Check every input.** Whatever a phone sends is untrusted. Check its shape, whose turn it is and its
  limits before using it. Show player text with `textContent`, never `innerHTML`.
- **Finish with a ranking.** `ctx.end([[first], [second, tiedSecond], [third]])`. The top three groups
  score 3, 2 and 1 on the evening's tally.

Messages are JSON and must stay under 16 KB each. Put rules that can be tested without a screen in a
`rules.js` beside the game and test them in `test/`. `kit/rules.js` has `shuffle` and `rankBy` (scores to a
ranking), and `kit/pieces.js` has `rosterRow` (a row of the player list on the TV) and `countdown`.

Most of a new game is already in the kit. A board game starts from `tvTable` in `kit/board.js` (the board,
a status line and the player list). An action game starts from `rounds` in `kit/stage.js` (the canvas, the
3-2-1 count, rounds and points) with `gamepad` or `buttonpad` from `kit/gamepad.js` on the phone. A card game
uses `kit/cards.js`. The smallest examples to copy are `games/tap-sprint` and `games/four-row`.

## Where things are

```
index.html   landing page        tv.html   the board        play.html   the controller
kit/net.js     links between phones and TV (PeerJS)
kit/room.js    seats, host, who plays, tally, input checks (pure logic, tested)
kit/tv.js      the board page    kit/phone.js   the controller page
kit/pads.js    ready-made phone inputs: stick, touchpad, button, hold button, drawing pad
kit/gamepad.js a stick with a button (or buttons alone), with the left or right switch and the sideways layout
kit/board.js   the TV layout of a board game, and boards made of squares
kit/stage.js   the TV canvas of an action game: the loop, rounds and points
kit/cards.js   playing cards    kit/die.js   a die
kit/pieces.js  player pieces and small page builders    kit/rules.js   helpers for games' rules
kit/sound.js   sound effects made in code
kit/ui.css     the look: felt table, cream card stock, one vermilion accent
games/         one folder per game, listed in games/index.js
test/          rule tests for node --test, the many-phones page, the whole-table page and the accessibility check
vendor/, fonts/   PeerJS, a QR generator and two typefaces, copied in (see vendor/README.md)
```

## Licence

MIT. See `LICENSE`. Vendored files keep their own licences, listed in `vendor/README.md`.
