// Spiellogik ohne Oberfläche – entspricht Models.swift, ScoreGame.swift und JuleModels.swift.

// Eindeutige Kennung (crypto.randomUUID gibt es nur über https/localhost).
const uid = () => globalThis.crypto?.randomUUID?.()
  ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
const clone = value => JSON.parse(JSON.stringify(value));
const sum = numbers => numbers.reduce((a, b) => a + b, 0);
const makePlayers = names => names.map(name => ({ id: uid(), name }));

// ---------- Flip 7 ----------
const FLIP7_BONUS = 15, GIFT_CARD_BONUS = 10, MAX_GIFT_WRAPS = 3;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const edition = (id, title, subtitle, vengeance) => ({
  id, title, subtitle, vengeance,
  brutal: id === 'vengeanceBrutal',
  gifts: id === 'flipmas',
  numbers: range(0, vengeance ? 13 : 12),
});
const EDITIONS = [
  edition('original', 'Flip 7', 'Original, Deluxe & The Nightmare Before Christmas', false),
  edition('flipmas', 'Flip 7: The 12 Days of Flipmas', 'Christmas edition with Gift Wrap and Gift Card', false),
  edition('vengeance', 'Flip 7: With a Vengeance', 'Standard rules – round scores never drop below 0', true),
  edition('vengeanceBrutal', 'With a Vengeance – Brutal Mode', 'Negative round scores, Flip 7 bonus can hit an opponent', true),
];
const editionOf = id => EDITIONS.find(e => e.id === id);

const newHand = () => ({
  numbers: [], secondThirteen: false, plus: [], timesTwo: false,
  divideByTwo: false, minus: [], busted: false, penaltyTarget: null,
  wrapped: [], giftCard: false,
});
const newEntry = () => ({ hand: newHand(), manual: null });

const wrappedOf = hand => hand.wrapped.filter(n => hand.numbers.includes(n));
const flip7Count = hand => hand.numbers.length + wrappedOf(hand).length;
const isFlip7 = hand => !hand.busted && flip7Count(hand) >= 7;

function handScore(hand, ed) {
  const bonus = isFlip7(hand) && !(ed.brutal && hand.penaltyTarget) ? FLIP7_BONUS : 0;
  if (!ed.vengeance) {
    if (hand.busted) return 0;
    let points = sum(hand.numbers);
    if (ed.gifts) points += sum(wrappedOf(hand));
    if (hand.timesTwo) points *= 2;
    points += sum(hand.plus);
    if (ed.gifts && hand.giftCard) points += GIFT_CARD_BONUS;
    return points + bonus;
  }
  const minus = sum(hand.minus);
  if (hand.busted) return ed.brutal ? 0 - minus : 0;
  if (hand.numbers.includes(0)) return bonus;
  let points = sum(hand.numbers);
  if (hand.secondThirteen && hand.numbers.includes(13)) points += 13;
  if (hand.divideByTwo) points = Math.floor(points / 2);
  points -= minus;
  if (!ed.brutal) points = Math.max(0, points);
  return points + bonus;
}

/** Punkte aller Spieler einer Runde: { spielerId: punkte } */
function flipRoundScores(game, round) {
  const ed = editionOf(game.edition), result = {};
  for (const p of game.players) {
    const entry = round.entries[p.id] ?? newEntry();
    result[p.id] = entry.manual ?? handScore(entry.hand, ed);
  }
  if (ed.brutal) for (const p of game.players) {
    const entry = round.entries[p.id];
    if (!entry || entry.manual !== null || !isFlip7(entry.hand)) continue;
    if (entry.hand.penaltyTarget in result) result[entry.hand.penaltyTarget] -= FLIP7_BONUS;
  }
  return result;
}
const flipTotal = (game, id) => sum(game.rounds.map(r => flipRoundScores(game, r)[id]));
// ended: von Hand beendet, bevor jemand das Ziel erreicht hat
const flipFinished = game => !!game.ended || game.players.some(p => flipTotal(game, p.id) >= game.target);
function flipLeaders(game) {
  const best = Math.max(...game.players.map(p => flipTotal(game, p.id)));
  return game.players.filter(p => flipTotal(game, p.id) === best);
}

// ---------- Höchste / niedrigste Punktzahl ----------
const TITLES = {
  chef: { label: 'Boss', icon: 'crown' },
  viceChef: { label: 'Vice Boss', icon: 'crownLine' },
  viceDepp: { label: 'Vice Dunce', icon: 'thumbLine' },
  depp: { label: 'Dunce', icon: 'thumb' },
};

function roundTitles(game, round) {
  if (!game.chefDepp || game.mode !== 'lowest') return {};
  const points = p => round.points[p.id] ?? 0;
  const values = [...new Set(game.players.map(points))].sort((a, b) => a - b);
  if (values.length < 2) return {};
  const result = {};
  const award = (title, value) => {
    for (const p of game.players) if (points(p) === value) result[p.id] ??= title;
  };
  award('chef', values[0]);
  award('depp', values.at(-1));
  if (values.length >= 3) award('viceChef', values[1]);
  if (values.length >= 4) award('viceDepp', values.at(-2));
  return result;
}

const scoreTotal = (game, id, count = game.rounds.length) =>
  sum(game.rounds.slice(0, count).map(r => r.points[id] ?? 0));

function scorePlaces(game, count) {
  const totals = game.players.map(p => scoreTotal(game, p.id, count));
  return Object.fromEntries(game.players.map((p, i) => [p.id,
    1 + totals.filter(v => game.mode === 'highest' ? v > totals[i] : v < totals[i]).length]));
}

function standings(game) {
  const n = game.rounds.length;
  const now = scorePlaces(game, n), before = n < 2 ? now : scorePlaces(game, n - 1);
  return game.players
    .map(p => ({ player: p, total: scoreTotal(game, p.id), place: now[p.id], movement: before[p.id] - now[p.id] }))
    .sort((a, b) => a.place - b.place);
}

const winnersOf = finished => standings(finished.game).filter(s => s.place === 1).map(s => s.player);

function titleCounts(game, id) {
  const all = game.rounds.map(r => roundTitles(game, r)[id]);
  return Object.keys(TITLES).map(title => ({ title, count: all.filter(x => x === title).length }))
    .filter(x => x.count);
}

function eveningPlayers(evening) {
  const seen = new Map();
  for (const g of evening.games) for (const p of g.game.players) if (!seen.has(p.id)) seen.set(p.id, p);
  return [...seen.values()];
}
const winsOf = (evening, id) => evening.games.filter(g => winnersOf(g).some(p => p.id === id)).length;
function eveningLeaders(evening) {
  const players = eveningPlayers(evening);
  const best = Math.max(0, ...players.map(p => winsOf(evening, p.id)));
  return best ? players.filter(p => winsOf(evening, p.id) === best) : [];
}

// ---------- Quando ----------
// Handsumme zählt als Punkte, die niedrigste bekommt 0. Wer klopft und nicht
// allein die niedrigste Summe hat, bekommt seine Summe plus 5 Strafpunkte.
const KNOCK_PENALTY = 5;
const quandoHand = entry => entry?.manual ?? sum(entry?.cards ?? []);
function quandoRoundScores(game, round) {
  const hands = game.players.map(p => quandoHand(round.entries[p.id])), low = Math.min(...hands);
  const alone = hands.filter(h => h === low).length === 1;
  return Object.fromEntries(game.players.map((p, i) => [p.id,
    p.id === round.knocker && !(alone && hands[i] === low) ? hands[i] + KNOCK_PENALTY : hands[i] === low ? 0 : hands[i]]));
}
const quandoTotal = (game, id) => sum(game.rounds.map(r => quandoRoundScores(game, r)[id]));
const quandoFinished = game => !!game.ended || game.players.some(p => quandoTotal(game, p.id) >= game.target);
function quandoLeaders(game) {
  const best = Math.min(...game.players.map(p => quandoTotal(game, p.id)));
  return game.players.filter(p => quandoTotal(game, p.id) === best);
}

// ---------- Jule / Schocken ----------
const VARIANTS = [
  { id: 'jule', title: 'Jule', subtitle: '4-2-1 is the Jule (7 beer mats), 1-1-x is Max' },
  { id: 'schocken', title: 'Schocken', subtitle: '1-1-x is a Schock, 4-2-1 is a simple throw' },
];

/** Wert eines Wurfs. rank: höher ist besser; chips: null = alle Deckel (Aus). */
function judgeThrow(dice, variant) {
  const s = [...dice].sort((a, b) => a - b), [a, b, c] = s;
  const jule = variant === 'jule';
  if (c === 1) return { kind: 'aus', chips: null, rank: [5, 0], name: [jule ? 'Aus – all beer mats' : 'Schock aus – all beer mats'] };
  if (jule && s.join('') === '124') return { kind: 'jule', chips: 7, rank: [4, 0], name: ['Jule'] };
  if (b === 1) return { kind: 'max', chips: c, rank: [3, c], name: [jule ? 'Max %lld' : 'Schock %lld', c] };
  if (a === c) return { kind: 'three', chips: 3, rank: [2, a], name: [jule ? 'Three of a kind' : 'General'] };
  if (b === a + 1 && c === b + 1) return { kind: 'straight', chips: 2, rank: [1, c], name: ['Straight'] };
  return { kind: 'simple', chips: 1, rank: [0, c * 100 + b * 10 + a], name: ['Simple throw'] };
}
const earnsShot = (roll, variant) =>
  roll.rolls === 1 && ['jule', 'aus'].includes(judgeThrow(roll.dice, variant).kind);

/** entries in Wurfreihenfolge: [{ id, dice, rolls }]. Bei Gleichstand verliert der spätere Wurf. */
function decideThrows(entries, variant) {
  if (entries.length < 2) return null;
  const ranked = entries.map((e, order) => {
    const value = judgeThrow(e.dice, variant);
    return { id: e.id, value, key: [...value.rank, -e.rolls, -order] };
  }).sort((x, y) => {
    const i = x.key.findIndex((v, n) => v !== y.key[n]);
    return i < 0 ? 0 : x.key[i] - y.key[i];
  });
  return { loser: ranked[0].id, winner: ranked.at(-1).id, best: ranked.at(-1).value };
}

const newJuleGame = () => ({ phase: 'firstHalf', chips: {}, halfLosers: [], loser: null, shots: {} });
const newJuleSession = (names, totalChips, variant) => ({
  players: makePlayers(names), totalChips, variant,
  lostGames: {}, beers: [], game: newJuleGame(), history: [],
});

const Jule = {
  chips: (s, id) => s.game.chips[id] ?? 0,
  shots: (s, id) => s.game.shots[id] ?? 0,
  pot: s => s.totalChips - sum(Object.values(s.game.chips)),
  participants: s => s.game.phase === 'finale' ? s.players.filter(p => s.game.halfLosers.includes(p.id)) : s.players,
  active: s => Jule.pot(s) > 0 ? Jule.participants(s) : Jule.participants(s).filter(p => Jule.chips(s, p.id) > 0),
  durchmarsch: s => s.game.halfLosers.length === 2 && s.game.halfLosers[0] === s.game.halfLosers[1],
  played: s => sum(Object.values(s.lostGames)),
  lost: (s, id) => s.lostGames[id] ?? 0,
  leaders: s => s.players.filter(p => Jule.lost(s, p.id) === Math.min(...s.players.map(q => Jule.lost(s, q.id)))),
  openBeers: s => s.beers.filter(b => !b.given).length,

  remember(s) { s.history.push(clone(s.game)); },
  add(s, id, n) { s.game.chips[id] = Jule.chips(s, id) + n; },

  record(s, best, winner, loser) {
    if (s.game.phase === 'finished' || winner === loser) return;
    Jule.remember(s);
    if (best.chips === null) s.game.chips = { [loser]: s.totalChips };
    else if (Jule.pot(s) > 0) Jule.add(s, loser, Math.min(best.chips, Jule.pot(s)));
    else {
      const moved = Math.min(best.chips, Jule.chips(s, winner));
      Jule.add(s, winner, -moved);
      Jule.add(s, loser, moved);
    }
    if (Jule.chips(s, loser) === s.totalChips) Jule.finishHalf(s, loser);
  },
  /** source: 'pot' oder Spieler-ID */
  transfer(s, count, source, receiver) {
    if (s.game.phase === 'finished' || count <= 0 || source === receiver) return;
    const moved = Math.min(count, source === 'pot' ? Jule.pot(s) : Jule.chips(s, source));
    if (moved <= 0) return;
    Jule.remember(s);
    if (source !== 'pot') Jule.add(s, source, -moved);
    Jule.add(s, receiver, moved);
    if (Jule.chips(s, receiver) === s.totalChips) Jule.finishHalf(s, receiver);
  },
  giveAll(s, receiver) {
    if (s.game.phase === 'finished' || !Jule.participants(s).some(p => p.id === receiver)) return;
    Jule.remember(s);
    s.game.chips = { [receiver]: s.totalChips };
    Jule.finishHalf(s, receiver);
  },
  addShot(s, id, remember = true) {
    if (remember) Jule.remember(s);
    s.game.shots[id] = Jule.shots(s, id) + 1;
  },
  drinkShot(s, id) {
    if (!Jule.shots(s, id)) return;
    Jule.remember(s);
    s.game.shots[id]--;
  },
  finishHalf(s, loser) {
    const g = s.game;
    g.chips = {};
    if (g.phase === 'finale') return Jule.endGame(s, loser);
    g.halfLosers.push(loser);
    if (g.phase === 'firstHalf') g.phase = 'secondHalf';
    else if (Jule.durchmarsch(s)) Jule.endGame(s, loser);
    else g.phase = 'finale';
  },
  endGame(s, loser) {
    s.game.phase = 'finished';
    s.game.loser = loser;
    s.lostGames[loser] = Jule.lost(s, loser) + 1;
    s.beers.push({ id: uid(), loser, given: false });
  },
  undo(s) {
    const previous = s.history.pop();
    if (!previous) return;
    // Der entscheidende Wurf nimmt auch das verlorene Spiel und die Bierrunde zurück.
    if (s.game.phase === 'finished' && previous.phase !== 'finished') {
      const loser = s.game.loser;
      s.lostGames[loser]--;
      const i = s.beers.findLastIndex(b => b.loser === loser);
      if (i >= 0) s.beers.splice(i, 1);
    }
    s.game = previous;
  },
  next(s) { s.game = newJuleGame(); s.history = []; },
};

/** Verteilt die Deckel (nach Nummer) so auf die Besitzer, dass möglichst wenige wandern. */
function reassignMats(previous, session) {
  const need = { pot: Jule.pot(session), ...session.game.chips };
  const result = previous.length === session.totalChips ? [...previous] : Array(session.totalChips).fill('pot');
  const kept = {}, free = [];
  result.forEach((owner, i) => {
    if ((kept[owner] ?? 0) < (need[owner] ?? 0)) kept[owner] = (kept[owner] ?? 0) + 1;
    else free.push(i);
  });
  for (const owner of ['pot', ...session.players.map(p => p.id)])
    while ((kept[owner] ?? 0) < (need[owner] ?? 0) && free.length) {
      result[free.shift()] = owner;
      kept[owner] = (kept[owner] ?? 0) + 1;
    }
  return result;
}
