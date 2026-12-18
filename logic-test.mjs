// Headless tests for the Saltspire Duel rules engine: catalogue shape,
// a scripted duel, resonance, burn/bloom ticks, draft flow, and 200
// greedy-bot campaigns to prove the ladder is winnable but losable.
import { CARDS, FOE_CARDS, OPPONENTS, STARTER_DECK, DRAFT_POOL, SUITS } from './game/src/data.js';
import {
  newCampaign, startDuel, playCard, endPlayerTurn, foeStep,
  beginPlayerTurn, chooseDraft, foeIntentText, starRating,
} from './game/src/logic.js';

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; } else { failed++; console.error('FAIL:', name); }
}

// Catalogue sanity
for (const [id, c] of Object.entries(CARDS)) {
  check(`${id} suit valid`, !!SUITS[c.suit]);
  check(`${id} cost sane`, c.cost >= 0 && c.cost <= 3);
  check(`${id} has text`, typeof c.text === 'string' && c.text.length > 3);
}
for (const id of [...STARTER_DECK, ...DRAFT_POOL]) check(`deck card ${id} exists`, !!CARDS[id]);
for (const o of OPPONENTS) for (const id of o.deck) check(`foe card ${id} exists`, !!FOE_CARDS[id]);
check('three opponents', OPPONENTS.length === 3);
check('starter deck 16', STARTER_DECK.length === 16);

// Scripted duel: energy, damage, block absorption, intent text
{
  const s = newCampaign(42);
  startDuel(s);
  check('phase battle', s.phase === 'battle');
  check('hand of 5', s.player.hand.length === 5);
  check('foe hand face-up 4', s.foe.hand.length === 4);
  check('intent non-empty', foeIntentText(s).length > 2);
  const foeHp = s.foe.hp;
  const jab = s.player.hand.find((c) => CARDS[c.id].dmg);
  if (jab) {
    const energy = s.player.energy;
    playCard(s, jab.uid);
    check('energy spent', s.player.energy === energy - CARDS[jab.id].cost);
    check('foe took damage or burn', s.foe.hp < foeHp || s.foe.burn > 0);
  }
  // Unaffordable card is denied, not played
  s.player.energy = 0;
  const pricey = s.player.hand.find((c) => CARDS[c.id].cost > 0);
  if (pricey) {
    const before = s.player.hand.length;
    const ev = playCard(s, pricey.uid);
    check('denied event', ev.some((e) => e.type === 'denied'));
    check('denied card stays', s.player.hand.length === before);
  }
}

// Resonance: third tide card in a turn deals 5 bonus
{
  const s = newCampaign(7);
  startDuel(s);
  s.player.energy = 9;
  s.player.hand = ['tide_jab', 'tide_jab', 'tide_jab']
    .map((id, i) => ({ uid: 5000 + i, id }));
  const before = s.foe.hp;
  let resonance = false;
  for (const c of [...s.player.hand]) {
    const ev = playCard(s, c.uid);
    if (ev.some((e) => e.type === 'resonance')) resonance = true;
  }
  check('tide resonance fired', resonance);
  check('resonance damage counted', before - s.foe.hp === 7 * 3 + 5);
  check('resonance stat', s.stats.resonances === 1);
}

// Burn ticks on foe at round start; bloom/burn tick on player at turn end
{
  const s = newCampaign(9);
  startDuel(s);
  s.foe.burn = 3;
  const foeHp = s.foe.hp;
  endPlayerTurn(s);
  while (s.foe.playsLeft > 0 && s.phase === 'battle') foeStep(s);
  beginPlayerTurn(s);
  check('foe burn ticked', s.foe.hp === foeHp - 3 && s.foe.burn === 2);
  check('new hand drawn', s.player.hand.length === 5);
  check('energy refilled', s.player.energy === s.player.maxEnergy);
  s.player.hp = 20; s.player.bloom = 4; s.player.burn = 2; s.player.block = 9;
  endPlayerTurn(s);
  check('bloom healed then burn seared', s.player.hp === 22);
  check('bloom/burn decay', s.player.bloom === 3 && s.player.burn === 1);
}

// Draft flow: killing foe 1 offers 3 cards, choosing climbs the ladder
{
  const s = newCampaign(11);
  startDuel(s);
  s.foe.hp = 1;
  s.player.energy = 3;
  s.player.hand = [{ uid: 6000, id: 'tide_jab' }];
  playCard(s, 6000);
  check('draft phase after win', s.phase === 'draft');
  check('three draft choices', s.draftChoices.length === 3);
  const deckBefore = s.deck.length;
  chooseDraft(s, s.draftChoices[0]);
  check('deck grew', s.deck.length === deckBefore + 1);
  check('second opponent', s.opponentIndex === 1 && s.phase === 'battle');
}

// Greedy bot campaigns: block when intent is big, else hit hard.
function botTurn(s) {
  let guard = 0;
  while (s.phase === 'battle' && s.turn === 'player' && guard++ < 30) {
    const playable = s.player.hand.filter((c) => CARDS[c.id].cost <= s.player.energy);
    if (!playable.length) break;
    const intentDmg = Number((foeIntentText(s).match(/Attack (\d+)/) || [0, 0])[1]);
    const needBlock = intentDmg - s.player.block > 6;
    playable.sort((a, b) => {
      const A = CARDS[a.id], B = CARDS[b.id];
      const score = (d) => (d.dmg || 0) * (d.hits || 1) + (d.burn || 0) * 2.5
        + (needBlock ? (d.block || 0) * 1.6 : (d.block || 0) * 0.5)
        + (s.player.hp < 16 ? (d.heal || 0) * 1.5 : (d.heal || 0) * 0.4)
        + (d.draw || 0) * 3 + (d.energy || 0) * 4 - d.cost;
      return score(B) - score(A);
    });
    playCard(s, playable[0].uid);
  }
  if (s.phase !== 'battle') return;
  endPlayerTurn(s);
  let g2 = 0;
  while (s.phase === 'battle' && s.turn === 'foe' && s.foe.playsLeft > 0 && g2++ < 10) foeStep(s);
  if (s.phase === 'battle') beginPlayerTurn(s);
}

let wins = 0, losses = 0, stuck = 0;
for (let seed = 1; seed <= 200; seed++) {
  const s = newCampaign(seed * 7919);
  startDuel(s);
  let guard = 0;
  while (guard++ < 400) {
    if (s.phase === 'battle') botTurn(s);
    else if (s.phase === 'draft') {
      const pick = [...s.draftChoices].sort((a, b) =>
        ((CARDS[b].dmg || 0) + (CARDS[b].block || 0)) - ((CARDS[a].dmg || 0) + (CARDS[a].block || 0)))[0];
      chooseDraft(s, pick);
    } else break;
  }
  if (s.phase === 'victory') { wins++; check('stars 1-3', starRating(s) >= 1); }
  else if (s.phase === 'defeat') losses++;
  else stuck++;
}
console.log(`bot campaigns: ${wins} wins / ${losses} losses / ${stuck} stuck of 200`);
check('ladder winnable', wins >= 25);
check('ladder losable', losses >= 10);
check('no stuck campaigns', stuck === 0);

console.log(`logic-test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
