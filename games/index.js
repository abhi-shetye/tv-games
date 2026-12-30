// THE GAME LIST. To add a game: copy games/_template to games/<id>, then add one line here.
// kind is the shelf it stands on. min and max are player counts; counts: [2, 4] seats only those numbers.
// turns: true gives the host a "Skip this turn" button (the game's tv.js has skip()).
export const KINDS = [['board', 'Board'], ['cards', 'Cards'], ['action', 'Action'], ['party', 'Party']];

export const GAMES = [
  { id: 'bumper-arena', kind: 'action', name: 'Bumper Arena', min: 2, max: 8, blurb: 'Shove the others off a shrinking island. Last one standing takes the round.' },
  { id: 'quiz', kind: 'party', name: 'Quiz', min: 2, max: 16, blurb: 'Ten questions, four answers, fifteen seconds each. Right and fast scores most.' },
  { id: 'bluff', kind: 'cards', name: 'Bluff', min: 3, max: 8, turns: true, blurb: 'Play cards face down and say what they are. Lie well, and call out the liars.' },
  { id: 'ludo', kind: 'board', name: 'Ludo', min: 2, max: 4, turns: true, blurb: 'Roll a six to set out, send rivals back to their yard and bring all four pieces home.' },
  { id: 'snakes-ladders', kind: 'board', name: 'Snakes and Ladders', min: 2, max: 6, turns: true, blurb: 'Roll and move. Ladders lift you, snakes drop you. All luck, so anyone can win.' },
  { id: 'tic-tac-toe', kind: 'board', name: 'Tic Tac Toe', min: 2, max: 2, turns: true, blurb: 'Three in a row wins a round. A quick match, the best of five.' },
  { id: 'four-row', kind: 'board', name: 'Four in a Row', min: 2, max: 2, turns: true, blurb: 'Drop pieces into the rack. The first to line up four wins.' },
  { id: 'reversi', kind: 'board', name: 'Reversi', min: 2, max: 2, turns: true, blurb: 'Trap the other player\'s pieces between yours and they turn into yours. Most pieces wins.' },
  { id: 'dots-boxes', kind: 'board', name: 'Dots and Boxes', min: 2, max: 4, turns: true, blurb: 'Draw one line a turn. Close a box to score and draw again.' },
  { id: 'last-card', kind: 'cards', name: 'Last Card', min: 2, max: 8, turns: true, blurb: 'Match the suit or the number to shed your cards. Skip, Flip, +2 and Wild cards stir it up.' },
  { id: 'rummy', kind: 'cards', name: 'Rummy', min: 2, max: 6, turns: true, blurb: 'Draw one, discard one. Be the first with every card in a set or a run.' },
  { id: 'teen-patti', kind: 'cards', name: 'Teen Patti', min: 3, max: 8, turns: true, blurb: 'Three cards each. Bet blind or look first, and bluff for the pot. Chips only, no money.' },
  { id: 'tambola', kind: 'cards', name: 'Tambola', min: 2, max: 16, blurb: 'The TV calls numbers. Mark your ticket and be first to claim a line or the full house.' },
  { id: 'memory', kind: 'cards', name: 'Memory Match', min: 2, max: 6, turns: true, blurb: 'Turn over two cards a turn. Find a pair, keep it and go again.' },
  { id: 'checkers', kind: 'board', name: 'Checkers', min: 2, max: 2, turns: true, blurb: 'Jump over pieces to take them. A capture must be taken, and the far row makes a king.' },
  { id: 'chess', kind: 'board', name: 'Chess', min: 2, max: 2, blurb: 'The whole game, with five minutes each on the clock so it cannot stall the party.' },
  { id: 'sea-battle', kind: 'board', name: 'Sea Battle', min: 2, max: 2, turns: true, blurb: 'Hide your fleet on your phone, then take turns to shoot. A hit shoots again.' },
  { id: 'tap-sprint', kind: 'action', name: 'Tap Sprint', min: 2, max: 12, blurb: 'A sprint down the track. Tap left, right, left, right as fast as you can.' },
  { id: 'flap-race', kind: 'action', name: 'Flap Race', min: 2, max: 10, blurb: 'Tap to flap through the gaps in the towers. The last one in the air wins the round.' },
  { id: 'snake-arena', kind: 'action', name: 'Snake Arena', min: 2, max: 10, blurb: 'Eat seeds to grow, and do not hit a wall or a snake. The last snake alive wins the round.' },
  { id: 'light-trails', kind: 'action', name: 'Light Trails', min: 2, max: 8, blurb: 'Your line never goes away. Box the others in; touch a line and you are out.' },
  { id: 'air-hockey', kind: 'action', name: 'Air Hockey', min: 2, max: 4, counts: [2, 4], blurb: 'Slide your mallet, smack the puck into the other goal. One against one or two against two; first to 7.' },
  { id: 'tank-battle', kind: 'action', name: 'Tank Battle', min: 2, max: 8, blurb: 'Tanks in a maze. Shots bounce off the walls, and one hit knocks you out.' },
  { id: 'bomb-maze', kind: 'action', name: 'Bomb Maze', min: 2, max: 4, blurb: 'Blow up crates, find longer blasts, and box the others in. The last one standing wins the round.' },
  { id: 'carrom', kind: 'board', name: 'Carrom', min: 2, max: 4, turns: true, blurb: 'Flick the striker to pocket the coins. Black 1, white 2, and 5 for the queen if you cover it.' },
  { id: 'city-deeds', kind: 'board', name: 'City Deeds', min: 2, max: 6, turns: true, blurb: 'Roll round the board, buy cities and collect rent. After 30 minutes the richest player wins.' },
  { id: 'chalk-circuit', kind: 'action', name: 'Chalk Circuit', min: 2, max: 12, blurb: 'Race toy cars round a chalk track. Grab a die for a Spring, Marbles, a Cork bumper or a Magnet.' },
  { id: 'draw-guess', kind: 'party', name: 'Draw & Guess', min: 3, max: 16, turns: true, blurb: 'One player draws a secret word on their phone. Everyone else races to guess it.' },
];
