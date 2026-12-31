// City Deeds: go round the board, buy the cities you land on, and collect rent from everyone who stops there.
// 28 spaces: 18 cities in six groups of three, two stations, two Luck spaces and a few fees. No trading and no
// auctions: a turn is a roll and at most one yes or no. No DOM and no timers, so Node can test it.
import { shuffle } from '../../kit/rules.js';

export const START_MONEY = 1500, GO = 200;
export const GROUPS = ['Coast', 'South', 'Centre', 'North', 'Metro', 'Capital']; // cheapest first
const city = (name, group, price) => ({ kind: 'city', name, group, price });

export const SPACES = [
  { kind: 'start', name: 'Start' },
  city('Kochi', 0, 60), city('Mangaluru', 0, 60), { kind: 'luck', name: 'Luck' }, city('Panaji', 0, 80),
  { kind: 'station', name: 'Central Station', price: 150 },
  city('Madurai', 1, 100), city('Mysuru', 1, 100), city('Coimbatore', 1, 120),
  { kind: 'rest', name: 'Tea stall' },
  city('Nagpur', 2, 140), { kind: 'fee', name: 'Road tax', amount: 100 }, city('Indore', 2, 140), city('Bhopal', 2, 160),
  { kind: 'bonus', name: 'Festival', amount: 100 },
  city('Jaipur', 3, 180), city('Lucknow', 3, 180), { kind: 'luck', name: 'Luck' }, city('Chandigarh', 3, 200),
  { kind: 'station', name: 'Harbour', price: 150 },
  city('Kolkata', 4, 220), city('Hyderabad', 4, 220), city('Pune', 4, 240),
  { kind: 'fee', name: 'Toll gate', amount: 50 },
  city('Bengaluru', 5, 260), { kind: 'fee', name: 'Income tax', amount: 150 }, city('Delhi', 5, 260), city('Mumbai', 5, 300),
];

// Luck cards: [what it says, money]. 'start' sends you to Start, where you collect as usual.
export const LUCK = [
  ['Your shop has a good month. Collect 100.', 100], ['A cousin repays a loan. Collect 50.', 50],
  ['You win the kite-flying prize. Collect 150.', 150], ['A wedding gift arrives. Collect 80.', 80],
  ['Sweets for the whole street. Pay 50.', -50], ['The roof leaks. Pay 100 for repairs.', -100],
  ['Your scooter needs a new tyre. Pay 40.', -40], ['Take the express to Start and collect 200.', 'start'],
  ['Your mango orchard has a bumper crop. Collect 120.', 120], ['Your rangoli wins the Diwali contest. Collect 60.', 60],
  ['An old tenant pays the rent they owed. Collect 90.', 90], ['Your tea stall is the talk of the town. Collect 70.', 70],
  ['The bank pays you interest. Collect 40.', 40], ['Your team wins the street cricket cup. Collect 110.', 110],
  ['You sell a family painting. Collect 130.', 130], ['You find a lost ring and get a reward. Collect 80.', 80],
  ['You treat the family to a feast. Pay 60.', -60], ['Your phone falls in a puddle. Pay 80 for repairs.', -80],
  ['A fine for jumping the signal. Pay 30.', -30], ['School books for the new term. Pay 50.', -50],
  ['The water pump breaks down. Pay 40.', -40], ['You hire a band for the festival. Pay 30.', -30],
  ['The monsoon floods your shop. Pay 30 to clean up.', -30], ['A free rail pass. Ride to Start and collect 200.', 'start'],
  ['Your auntie sends you home by taxi. Go to Start and collect 200.', 'start'],
];

const RISE = [1, 3, 6, 10]; // the rent of a city with 0, 1, 2 or 3 houses, in base rents
const deed = (i) => SPACES[i].kind === 'city' || SPACES[i].kind === 'station';
export const houseCost = (i) => SPACES[i].price / 2;
export const owned = (s, who) => SPACES.map((_, i) => i).filter((i) => s.owner[i] === who);
const value = (s, i) => SPACES[i].price + s.level[i] * houseCost(i); // what was paid for a deed and its houses

export function newGame(players, rnd = Math.random) {
  return {
    money: Array(players).fill(START_MONEY), at: Array(players).fill(0), out: Array(players).fill(false), gone: [],
    owner: Array(SPACES.length).fill(null), level: Array(SPACES.length).fill(0),
    turn: 0, need: 'roll', last: false, deck: shuffle(LUCK.map((_, k) => k), rnd), drawn: 0,
  };
}

// What a visitor pays. A city: a fifth of its price; twice that when its owner holds the whole group; more with houses.
// A station: 40, or 100 when its owner holds both.
export function rentOf(s, i) {
  const sp = SPACES[i], who = s.owner[i];
  if (who == null) return 0;
  if (sp.kind === 'station') return SPACES.every((o, k) => o.kind !== 'station' || s.owner[k] === who) ? 100 : 40;
  const base = sp.price / 5;
  if (s.level[i]) return base * RISE[s.level[i]];
  return SPACES.every((o, k) => o.group !== sp.group || s.owner[k] === who) ? base * 2 : base;
}

export const worth = (s, who) => (s.out[who] ? 0 : s.money[who] + owned(s, who).reduce((sum, i) => sum + value(s, i), 0));

// Pay the bank (to = null) or another player. Short of money: your cheapest deeds go back to the bank at half
// of what they cost you, until the bill is paid. Nothing left to sell: you pay what you have and are out.
function charge(s, who, amount, to) {
  const sold = [];
  while (s.money[who] < amount) {
    const i = owned(s, who).sort((a, b) => value(s, a) - value(s, b))[0];
    if (i == null) break;
    s.money[who] += value(s, i) / 2;
    s.owner[i] = null; s.level[i] = 0;
    sold.push(i);
  }
  const paid = Math.min(amount, s.money[who]), bust = paid < amount;
  s.money[who] -= paid;
  if (to != null) s.money[to] += paid;
  if (bust) { s.out[who] = true; s.gone.push(who); }
  return { amount, paid, to, sold, bust };
}

function endTurn(s) {
  const n = s.money.length;
  if (s.out.filter((o) => !o).length <= 1) { s.need = 'over'; return; }
  let next = s.turn;
  do next = (next + 1) % n; while (s.out[next]);
  if (s.last && next <= s.turn) { s.need = 'over'; return; } // time was up: the round has now been played to its end
  s.turn = next;
  s.need = 'roll';
}

// Roll and move. Returns what happened: { who, dice, to, passed, luck, gain, bill, offer: 'buy' | 'build' | null, short }.
export function roll(s, who, rnd = Math.random) {
  if (s.need !== 'roll' || who !== s.turn) return null;
  const dice = [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)], from = s.at[who];
  const ev = { who, dice, to: (from + dice[0] + dice[1]) % SPACES.length, passed: false, luck: null, gain: 0, bill: null, offer: null, short: false };
  if (ev.to < from) { s.money[who] += GO; ev.passed = true; }
  s.at[who] = ev.to;
  const sp = SPACES[ev.to];
  if (sp.kind === 'bonus') { s.money[who] += sp.amount; ev.gain = sp.amount; }
  if (sp.kind === 'fee') ev.bill = charge(s, who, sp.amount, null);
  if (sp.kind === 'luck') {
    const [text, what] = LUCK[s.deck[s.drawn++ % s.deck.length]];
    ev.luck = text;
    if (what === 'start') { s.at[who] = ev.to = 0; s.money[who] += GO; ev.passed = true; }
    else if (what > 0) { s.money[who] += what; ev.gain = what; }
    else ev.bill = charge(s, who, -what, null);
  }
  if (deed(ev.to)) {
    const owner = s.owner[ev.to];
    if (owner == null) { if (s.money[who] >= sp.price) ev.offer = 'buy'; else ev.short = true; }
    else if (owner !== who) ev.bill = charge(s, who, rentOf(s, ev.to), owner);
    else if (sp.kind === 'city' && s.level[ev.to] < 3 && s.money[who] >= houseCost(ev.to)) ev.offer = 'build';
  }
  if (ev.offer) s.need = ev.offer; else endTurn(s);
  return ev;
}

// Yes or no to the offer: buy the deed you stand on, or build a house on your own city.
export function answer(s, who, yes) {
  if ((s.need !== 'buy' && s.need !== 'build') || who !== s.turn) return null;
  const i = s.at[who], ev = { who, kind: s.need, yes: !!yes, at: i };
  if (yes && s.need === 'buy') { s.money[who] -= SPACES[i].price; s.owner[i] = who; }
  if (yes && s.need === 'build') { s.money[who] -= houseCost(i); s.level[i]++; }
  endTurn(s);
  return ev;
}

// The host skips a player who has wandered off: no roll, or "no" to the offer.
export function pass(s) {
  if (s.need === 'over') return false;
  endTurn(s);
  return true;
}

// Time is up: the round is played to its end, so everyone has had the same number of turns.
export function cap(s) { s.last = true; }

// Best first: those still in by what they are worth (money, deeds and houses), then those who went out, last out first.
export function ranking(s) {
  const inGame = s.money.map((_, who) => who).filter((who) => !s.out[who]);
  const groups = [...new Set(inGame.map((who) => worth(s, who)))].sort((a, b) => b - a).map((w) => inGame.filter((who) => worth(s, who) === w));
  return [...groups, ...[...s.gone].reverse().map((who) => [who])];
}
