// THE GAME LIST. To add a game: copy games/_template to games/<id>, then add one line here.
// kind is the shelf it stands on. min and max are player counts; counts: [2, 4] seats only those numbers.
// turns: true gives the host a "Skip this turn" button (the game's tv.js has skip()).
export const KINDS = [['board', 'Board'], ['cards', 'Cards'], ['action', 'Action'], ['party', 'Party']];

export const GAMES = [
  { id: 'bumper-arena', kind: 'action', name: 'Bumper Arena', min: 2, max: 8, blurb: 'Shove the others off a shrinking island. Last one standing takes the round.' },
  { id: 'quiz', kind: 'party', name: 'Quiz', min: 2, max: 16, blurb: 'Ten questions, four answers, fifteen seconds each. Right and fast scores most.' },
  { id: 'bluff', kind: 'cards', name: 'Bluff', min: 3, max: 8, turns: true, blurb: 'Play cards face down and say what they are. Lie well, and call out the liars.' },
  { id: 'ludo', kind: 'board', name: 'Ludo', min: 2, max: 4, turns: true, blurb: 'Roll a six to set out, send rivals back to their yard and bring all four pieces home.' },
  { id: 'chalk-circuit', kind: 'action', name: 'Chalk Circuit', min: 2, max: 12, blurb: 'Race toy cars round a chalk track. Grab a die for a Spring, Marbles, a Cork bumper or a Magnet.' },
  { id: 'draw-guess', kind: 'party', name: 'Draw & Guess', min: 3, max: 16, turns: true, blurb: 'One player draws a secret word on their phone. Everyone else races to guess it.' },
];
