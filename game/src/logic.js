// Saltspire Duel — pure rules engine. No DOM, no timers: the renderer
// calls these functions and animates the events they return, and the
// Node test-suite plays whole campaigns against them headlessly.

import { CARDS, FOE_CARDS, OPPONENTS, STARTER_DECK, DRAFT_POOL, PLAYER } from './data.js';

// Deterministic RNG (mulberry32) so screenshot presets and tests are
// reproducible while normal play seeds from the clock.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

let uidCounter = 1;
function inst(cardId) { return { uid: uidCounter++, id: cardId }; }

export function newCampaign(seed) {
  const rng = makeRng(seed);
  const state = {
    seed, rng,
    phase: 'title',           // title | battle | draft | victory | defeat
    opponentIndex: 0,
    round: 1,
    turn: 'player',           // player | foe
    deck: STARTER_DECK.slice(),   // card ids the player owns
    player: {
      hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, block: 0, burn: 0, bloom: 0,
      energy: PLAYER.energy, maxEnergy: PLAYER.energy,
      hand: [], drawPile: [], discard: [], exhausted: [],
    },
    foe: null,
    suitPlayed: { tide: 0, ember: 0, thorn: 0, star: 0 },
    resonanceFired: {},
    draftChoices: [],
    log: [],
    stats: { damageDealt: 0, damageTaken: 0, cardsPlayed: 0, resonances: 0,
             duelsWon: 0, roundsPlayed: 0 },
    score: 0,
  };
  return state;
}

function log(state, text, kind) {
  state.log.push({ text, kind: kind || 'info' });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// Start (or restart) the duel against the current opponent. Player HP
// carries across the ladder; a small mend is granted between duels.
export function startDuel(state, { mend = 0 } = {}) {
  const spec = OPPONENTS[state.opponentIndex];
  const p = state.player;
  p.hp = Math.min(p.maxHp, p.hp + mend);
  p.block = 0; p.burn = 0; p.bloom = 0;
  p.energy = p.maxEnergy;
  p.hand = []; p.discard = []; p.exhausted = [];
  p.drawPile = shuffled(state.deck.map(inst), state.rng);
  state.foe = {
    spec, name: spec.name, title: spec.title,
    hp: spec.hp, maxHp: spec.hp, block: 0, burn: 0, charge: 0,
    hand: [], drawPile: shuffled(spec.deck.map(inst), state.rng), discard: [],
    playsLeft: 0,
  };
  state.round = 1;
  state.turn = 'player';
  state.phase = 'battle';
  drawCards(state, PLAYER.handSize);
  drawFoeCards(state, 4);
  resetSuitCounts(state);
  log(state, `${spec.name} bars the way. “${spec.taunt}”`, 'foe');
  return state;
}

function resetSuitCounts(state) {
  state.suitPlayed = { tide: 0, ember: 0, thorn: 0, star: 0 };
  state.resonanceFired = {};
}

export function drawCards(state, n) {
  const p = state.player;
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (p.drawPile.length === 0) {
      if (p.discard.length === 0) break;
      p.drawPile = shuffled(p.discard, state.rng);
      p.discard = [];
      log(state, 'Discard shuffled back into the deck.', 'info');
    }
    const card = p.drawPile.pop();
    p.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

function drawFoeCards(state, n) {
  const f = state.foe;
  for (let i = 0; i < n; i++) {
    if (f.drawPile.length === 0) {
      if (f.discard.length === 0) break;
      f.drawPile = shuffled(f.discard, state.rng);
      f.discard = [];
    }
    f.hand.push(f.drawPile.pop());
  }
}

// What the foe plans to do this turn, shown to the player as intent.
// The AI favours finishing blows, then its biggest attack, then setup.
export function foePlan(state) {
  const f = state.foe;
  if (!f) return [];
  const scored = f.hand.map((c) => {
    const def = FOE_CARDS[c.id];
    let score = (def.dmg || 0) * 2 + (def.burn || 0) * 3 + (def.charge || 0);
    if (def.block) score += f.hp < f.maxHp * 0.5 ? 9 : 3;
    if (def.heal) score += f.hp < f.maxHp * 0.45 ? 16 : 1;
    if (def.dmg && def.dmg + f.charge >= state.player.hp + state.player.block) score += 40;
    return { card: c, def, score };
  }).sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.min(f.spec.playsPerTurn, scored.length));
}

export function foeIntentText(state) {
  const plan = foePlan(state);
  if (!plan.length) return 'No intent';
  let dmg = 0, burn = 0, other = [];
  let chargeCounted = false;
  for (const { def } of plan) {
    // Charge is spent on the foe's first damaging card only (foeStep).
    if (def.dmg) { dmg += def.dmg + (chargeCounted ? 0 : state.foe.charge); chargeCounted = true; }
    if (def.burn) burn += def.burn;
    if (def.block) other.push(`+${def.block} Block`);
    if (def.heal) other.push(`Heal ${def.heal}`);
    if (def.charge) other.push(`Charge +${def.charge}`);
  }
  const parts = [];
  if (dmg) parts.push(`Attack ${dmg}`);
  if (burn) parts.push(`${burn} Burn`);
  return parts.concat(other).join(' · ') || 'Waiting';
}

function dealDamage(state, target, amount, { pierce = false, source = 'player' } = {}) {
  const events = [];
  let remaining = amount;
  if (!pierce && target.block > 0) {
    const absorbed = Math.min(target.block, remaining);
    target.block -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0) events.push({ type: 'blocked', who: target === state.player ? 'player' : 'foe', amount: absorbed });
  }
  if (remaining > 0) {
    target.hp = Math.max(0, target.hp - remaining);
    events.push({ type: 'damage', who: target === state.player ? 'player' : 'foe', amount: remaining });
    if (source === 'player' && target === state.foe) {
      state.stats.damageDealt += remaining;
      state.score += remaining * 10;
    }
    if (target === state.player) state.stats.damageTaken += remaining;
  }
  return events;
}

function checkEnd(state, events) {
  if (state.phase !== 'battle') return true;
  if (state.foe.hp <= 0) {
    state.stats.duelsWon += 1;
    state.score += 250 + state.player.hp * 5;
    log(state, `${state.foe.name} falls. “${state.foe.spec.defeatLine}”`, 'win');
    if (state.opponentIndex >= OPPONENTS.length - 1) {
      state.phase = 'victory';
      state.score += 500;
      events.push({ type: 'victory' });
    } else {
      state.phase = 'draft';
      state.draftChoices = shuffled(DRAFT_POOL, state.rng).slice(0, 3);
      events.push({ type: 'draft' });
    }
    return true;
  }
  if (state.player.hp <= 0) {
    state.phase = 'defeat';
    log(state, 'The bell tolls under the water, and stops.', 'lose');
    events.push({ type: 'defeat' });
    return true;
  }
  return false;
}

// Play a card from the player's hand by uid. Returns animation events.
export function playCard(state, uid) {
  const events = [];
  if (state.phase !== 'battle' || state.turn !== 'player') return events;
  const p = state.player, f = state.foe;
  const idx = p.hand.findIndex((c) => c.uid === uid);
  if (idx < 0) return events;
  const card = p.hand[idx];
  const def = CARDS[card.id];
  if (def.cost > p.energy) {
    events.push({ type: 'denied', uid });
    return events;
  }
  p.hand.splice(idx, 1);
  p.energy -= def.cost;
  state.stats.cardsPlayed += 1;
  events.push({ type: 'play', who: 'player', cardId: card.id, uid });
  log(state, `You play ${def.name}.`, 'player');

  const hits = def.hits || 1;
  for (let h = 0; h < hits && def.dmg; h++) {
    events.push(...dealDamage(state, f, def.dmg, { pierce: !!def.pierce }));
  }
  if (def.block) { p.block += def.block; events.push({ type: 'block', who: 'player', amount: def.block }); }
  if (def.heal) {
    const healed = Math.min(def.heal, p.maxHp - p.hp);
    p.hp += healed;
    if (healed) events.push({ type: 'heal', who: 'player', amount: healed });
  }
  if (def.burn) { f.burn += def.burn; events.push({ type: 'burn', who: 'foe', amount: def.burn }); }
  if (def.bloom) { p.bloom += def.bloom; events.push({ type: 'bloom', who: 'player', amount: def.bloom }); }
  if (def.selfBurn) { p.burn += def.selfBurn; events.push({ type: 'burn', who: 'player', amount: def.selfBurn }); }
  if (def.energy) { p.energy += def.energy; events.push({ type: 'energy', amount: def.energy }); }
  if (def.draw) {
    const drawn = drawCards(state, def.draw);
    events.push({ type: 'draw', count: drawn.length });
  }

  // Suit resonance: the third card of a suit in one turn pays off.
  state.suitPlayed[def.suit] += 1;
  if (state.suitPlayed[def.suit] >= 3 && !state.resonanceFired[def.suit]) {
    state.resonanceFired[def.suit] = true;
    state.stats.resonances += 1;
    state.score += 60;
    events.push({ type: 'resonance', suit: def.suit });
    if (def.suit === 'tide') events.push(...dealDamage(state, f, 5));
    if (def.suit === 'ember') { f.burn += 3; events.push({ type: 'burn', who: 'foe', amount: 3 }); }
    if (def.suit === 'thorn') { p.block += 8; events.push({ type: 'block', who: 'player', amount: 8 }); }
    if (def.suit === 'star') {
      const healed = Math.min(4, p.maxHp - p.hp);
      p.hp += healed;
      if (healed) events.push({ type: 'heal', who: 'player', amount: healed });
      drawCards(state, 1);
      events.push({ type: 'draw', count: 1 });
    }
    log(state, `${def.suit[0].toUpperCase() + def.suit.slice(1)} Resonance!`, 'resonance');
  }

  if (def.exhaust) p.exhausted.push(card); else p.discard.push(card);
  checkEnd(state, events);
  return events;
}

// End the player's turn: burn/bloom tick for the player, then the foe
// acts one card at a time via foeStep() so the renderer can animate.
export function endPlayerTurn(state) {
  const events = [];
  if (state.phase !== 'battle' || state.turn !== 'player') return events;
  const p = state.player, f = state.foe;
  // Unplayed cards are discarded; a fresh hand comes next round.
  p.discard.push(...p.hand);
  p.hand = [];
  state.stats.roundsPlayed += 1;

  if (p.bloom > 0) {
    const healed = Math.min(p.bloom, p.maxHp - p.hp);
    p.hp += healed;
    p.bloom = Math.max(0, p.bloom - 1);
    if (healed) { events.push({ type: 'heal', who: 'player', amount: healed }); log(state, `Bloom mends ${healed}.`, 'player'); }
  }
  if (p.burn > 0) {
    events.push(...dealDamage(state, p, p.burn, { pierce: true, source: 'burn' }));
    log(state, `Burn sears you for ${p.burn}.`, 'foe');
    p.burn = Math.max(0, p.burn - 1);
  }
  if (checkEnd(state, events)) return events;

  state.turn = 'foe';
  f.block = 0; // foe block lasts only through the player's turn
  f.playsLeft = Math.min(f.spec.playsPerTurn, f.hand.length);
  events.push({ type: 'foeTurn' });
  return events;
}

// The foe plays its single best card. Returns events; when playsLeft
// reaches 0 the renderer calls beginPlayerTurn().
export function foeStep(state) {
  const events = [];
  if (state.phase !== 'battle' || state.turn !== 'foe') return events;
  const f = state.foe, p = state.player;
  if (f.playsLeft <= 0 || f.hand.length === 0) return events;
  const plan = foePlan(state);
  if (!plan.length) { f.playsLeft = 0; return events; }
  const { card, def } = plan[0];
  f.hand = f.hand.filter((c) => c.uid !== card.uid);
  f.discard.push(card);
  f.playsLeft -= 1;
  events.push({ type: 'play', who: 'foe', cardId: card.id, uid: card.uid });
  log(state, `${f.name} plays ${def.name}.`, 'foe');

  if (def.dmg) {
    const total = def.dmg + f.charge;
    if (f.charge) log(state, `Charged blow: +${f.charge}.`, 'foe');
    f.charge = 0;
    events.push(...dealDamage(state, p, total, { source: 'foe' }));
  }
  if (def.burn) { p.burn += def.burn; events.push({ type: 'burn', who: 'player', amount: def.burn }); }
  if (def.block) { f.block += def.block; events.push({ type: 'block', who: 'foe', amount: def.block }); }
  if (def.heal) {
    const healed = Math.min(def.heal, f.maxHp - f.hp);
    f.hp += healed;
    if (healed) events.push({ type: 'heal', who: 'foe', amount: healed });
  }
  if (def.charge) { f.charge += def.charge; events.push({ type: 'charge', amount: def.charge }); }
  checkEnd(state, events);
  return events;
}

export function beginPlayerTurn(state) {
  const events = [];
  if (state.phase !== 'battle') return events;
  const p = state.player, f = state.foe;
  // Foe burn ticks at the start of the player's round.
  if (f.burn > 0) {
    events.push(...dealDamage(state, f, f.burn, { pierce: true, source: 'burn' }));
    log(state, `Burn sears ${f.name} for ${f.burn}.`, 'player');
    f.burn = Math.max(0, f.burn - 1);
    if (checkEnd(state, events)) return events;
  }
  drawFoeCards(state, Math.max(0, 4 - f.hand.length));
  state.round += 1;
  state.turn = 'player';
  p.block = 0;
  p.energy = p.maxEnergy;
  resetSuitCounts(state);
  drawCards(state, PLAYER.handSize);
  events.push({ type: 'playerTurn', round: state.round });
  return events;
}

// Draft: add the chosen card to the owned deck and climb to the next foe.
export function chooseDraft(state, cardId) {
  if (state.phase !== 'draft') return state;
  if (cardId && state.draftChoices.includes(cardId)) {
    state.deck.push(cardId);
    log(state, `${CARDS[cardId].name} joins your deck.`, 'win');
  }
  state.opponentIndex += 1;
  return startDuel(state, { mend: 10 });
}

export function starRating(state) {
  if (state.phase !== 'victory') return 0;
  const hpFrac = state.player.hp / state.player.maxHp;
  if (hpFrac >= 0.55) return 3;
  if (hpFrac >= 0.3) return 2;
  return 1;
}
