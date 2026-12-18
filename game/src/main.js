// Saltspire Duel — renderer and input. All rules live in logic.js;
// this file draws the state, animates the events the engine returns,
// and translates mouse / keyboard into engine calls.

import { CARDS, FOE_CARDS, SUITS, OPPONENTS } from './data.js';
import {
  newCampaign, startDuel, playCard, endPlayerTurn, foeStep,
  beginPlayerTurn, chooseDraft, foeIntentText, starRating,
} from './logic.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// Fit the fixed 1280x720 stage into any desktop window.
function fit() {
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `scale(${s})`;
}
window.addEventListener('resize', fit);
fit();

// ---- suit artwork: small inline SVG motifs, drawn per card ----
function suitArt(suit) {
  const ink = 'rgba(255,248,230,.92)';
  const soft = 'rgba(255,248,230,.45)';
  if (suit === 'tide') return `<svg viewBox="0 0 140 82" preserveAspectRatio="none">
    <path d="M0 52 Q 18 34 35 52 T 70 52 T 105 52 T 140 52 V82 H0 Z" fill="${soft}"/>
    <path d="M0 62 Q 18 46 35 62 T 70 62 T 105 62 T 140 62 V82 H0 Z" fill="${ink}" opacity=".55"/>
    <circle cx="104" cy="24" r="11" fill="${ink}"/><circle cx="100" cy="21" r="9" fill="rgba(20,88,110,.55)"/>
    <path d="M14 30 q10 -12 24 -6 q-12 2 -14 12 q-8 -8 -10 -6Z" fill="${ink}"/></svg>`;
  if (suit === 'ember') return `<svg viewBox="0 0 140 82" preserveAspectRatio="none">
    <path d="M70 6 C 84 26 96 38 92 56 C 89 70 80 78 70 78 C 58 78 49 69 48 55 C 47 42 56 34 60 22 C 64 32 68 36 72 38 C 68 26 68 14 70 6Z" fill="${ink}"/>
    <path d="M70 34 C 78 45 82 52 80 62 C 78 70 74 74 70 74 C 64 74 60 68 60 60 C 60 50 66 44 70 34Z" fill="rgba(224,106,44,.85)"/>
    <circle cx="34" cy="58" r="3.4" fill="${ink}"/><circle cx="108" cy="48" r="2.8" fill="${ink}"/>
    <circle cx="96" cy="20" r="2.2" fill="${soft}"/><circle cx="44" cy="26" r="2.4" fill="${soft}"/></svg>`;
  if (suit === 'thorn') return `<svg viewBox="0 0 140 82" preserveAspectRatio="none">
    <path d="M70 80 C 68 52 68 30 70 8" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M70 44 C 50 44 36 32 32 12 C 52 14 66 26 70 44Z" fill="${ink}"/>
    <path d="M70 58 C 90 58 104 46 108 26 C 88 28 74 40 70 58Z" fill="${soft}"/>
    <path d="M70 30 l-14 -10 M70 30 l14 -10 M70 52 l-16 -8 M70 52 l16 -8" stroke="${ink}" stroke-width="4" stroke-linecap="round"/></svg>`;
  return `<svg viewBox="0 0 140 82" preserveAspectRatio="none">
    <path d="M70 6 L78 32 L106 32 L84 48 L92 76 L70 59 L48 76 L56 48 L34 32 L62 32 Z" fill="${ink}"/>
    <circle cx="26" cy="18" r="2.6" fill="${ink}"/><circle cx="116" cy="14" r="2.2" fill="${soft}"/>
    <circle cx="122" cy="62" r="2.6" fill="${ink}"/><circle cx="18" cy="64" r="2" fill="${soft}"/></svg>`;
}

// Hooded-figure portraits, tinted per combatant.
function portraitArt(cloak, accent, skin) {
  return `<svg viewBox="0 0 118 148" preserveAspectRatio="xMidYMid slice">
    <rect width="118" height="148" fill="rgba(10,30,42,.6)"/>
    <circle cx="92" cy="26" r="13" fill="rgba(240,220,150,.85)"/>
    <path d="M8 148 C 14 104 30 88 59 86 C 88 88 104 104 110 148 Z" fill="${cloak}"/>
    <path d="M59 14 C 84 14 96 38 94 66 C 93 84 84 96 59 98 C 34 96 25 84 24 66 C 22 38 34 14 59 14Z" fill="${cloak}"/>
    <ellipse cx="59" cy="58" rx="21" ry="25" fill="${skin}"/>
    <path d="M38 52 C 44 34 74 34 80 52 C 70 42 48 42 38 52Z" fill="${cloak}"/>
    <circle cx="51" cy="58" r="3" fill="#1c1410"/><circle cx="67" cy="58" r="3" fill="#1c1410"/>
    <path d="M50 74 Q 59 79 68 74" stroke="#7a4a38" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M40 96 L59 122 L78 96 L72 92 L59 108 L46 92Z" fill="${accent}"/>
    <circle cx="59" cy="128" r="7" fill="${accent}"/>
    <path d="M0 140 Q 20 132 40 140 T 80 140 T 118 140 V148 H0Z" fill="rgba(46,157,184,.5)"/></svg>`;
}

function badges(def) {
  const out = [];
  if (def.dmg) out.push(`<span class="badge dmg">DMG ${def.dmg}${def.hits ? '×' + def.hits : ''}</span>`);
  if (def.block) out.push(`<span class="badge blk">Block ${def.block}</span>`);
  if (def.heal) out.push(`<span class="badge heal">Heal ${def.heal}</span>`);
  if (def.burn) out.push(`<span class="badge dmg">Burn ${def.burn}</span>`);
  if (def.draw) out.push(`<span class="badge aux">Draw ${def.draw}</span>`);
  if (def.energy) out.push(`<span class="badge aux">+${def.energy} Energy</span>`);
  if (def.bloom) out.push(`<span class="badge heal">Bloom ${def.bloom}</span>`);
  return out.join('');
}

function cardHtml(cardId, def, { cls = '', style = '', attrs = '' } = {}) {
  const suit = SUITS[def.suit];
  return `<div class="card ${def.rarity || ''} ${cls}" ${attrs}
      style="--suit:${suit.color}; --deep:${suit.deep}; ${style}">
    <div class="band"></div>
    <div class="cost">${def.cost}</div>
    <div class="cname">${def.name}</div>
    <div class="art">${suitArt(def.suit)}</div>
    <div class="kind"><span>${suit.name}</span><span>${def.rarity || ''}</span></div>
    <div class="ctext">${def.text}</div>
    <div class="badges">${badges(def)}</div>
  </div>`;
}

// ---- game state ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = newCampaign(shot ? 20261218 : (Date.now() % 2147483647));
let busy = false;        // true while foe animation runs
let focusIdx = 0;        // keyboard-focused hand card
let helpOpen = false;
let generation = 0; // bumped on restart so stale foe timers die

function chipsFor(who) {
  const chips = [];
  if (who.block > 0) chips.push(`<span class="chip block">⛨ Block ${who.block}</span>`);
  if (who.burn > 0) chips.push(`<span class="chip burn">Burn ${who.burn}/turn</span>`);
  if (who.bloom > 0) chips.push(`<span class="chip bloom">Bloom ${who.bloom}</span>`);
  if (who.charge > 0) chips.push(`<span class="chip charge">Charged +${who.charge}</span>`);
  return chips.join('');
}

function hpBar(who) {
  const pct = Math.max(0, Math.round((who.hp / who.maxHp) * 100));
  return `<div class="hpbar ${pct <= 30 ? 'low' : ''}">
    <div class="fill" style="width:${pct}%"></div>
    <div class="hptext">♥ ${who.hp} / ${who.maxHp}</div></div>`;
}

function render() {
  const p = state.player, f = state.foe;
  $('hudDuel').innerHTML = `Duel <b>${Math.min(state.opponentIndex + 1, 3)} / 3</b>`;
  $('hudRound').innerHTML = `Round <b>${state.round}</b>`;
  $('hudScore').innerHTML = `Score <b>${state.score}</b>`;

  if (f) {
    $('foeBox').innerHTML = `
      <div class="portrait" id="foePortrait">${portraitArt(f.spec.cloak, f.spec.accent, '#c9a586')}</div>
      <div class="plate">
        <div class="name">${f.name}</div>
        <div class="title">${f.title}</div>
        ${hpBar(f)}
        <div class="chips">
          <span class="chip intent">Intent: ${state.phase === 'battle' ? foeIntentText(state) : '—'}</span>
          ${chipsFor(f)}
        </div>
      </div>`;
    $('foeHand').innerHTML = f.hand.map((c, i) =>
      cardHtml(c.id, FOE_CARDS[c.id], { style: `--tilt:${(i - (f.hand.length - 1) / 2) * 2.2}deg` })
    ).join('');
  }

  const orbs = Array.from({ length: Math.max(p.maxEnergy, p.energy) }, (_, i) =>
    `<span class="orb ${i < p.energy ? '' : 'spent'}"></span>`).join('');
  $('playerBox').innerHTML = `
    <div class="portrait" id="playerPortrait">${portraitArt('#173f57', '#e8b93b', '#e0b48f')}</div>
    <div class="plate">
      <div class="name" style="font-size:16.5px; white-space:nowrap">You, the Bell-Ringer</div>
      ${hpBar(p)}
      <div class="energy">${orbs}<span>Energy ${p.energy}/${p.maxEnergy}</span></div>
      <div class="chips">${chipsFor(p)}</div>
    </div>`;

  const handEl = $('hand');
  const fanScale = p.hand.length <= 5 ? 1 : Math.max(0.62, 5.35 / p.hand.length);
  handEl.style.transform = `scale(${fanScale})`;
  handEl.style.transformOrigin = 'left bottom';
  handEl.innerHTML = p.hand.map((c, i) => {
    const def = CARDS[c.id];
    const tilt = (i - (p.hand.length - 1) / 2) * 2.4;
    const lift = Math.abs(i - (p.hand.length - 1) / 2) * 5;
    return cardHtml(c.id, def, {
      cls: `${def.cost > p.energy || busy ? 'unaffordable' : ''} ${i === focusIdx ? 'focused' : ''}`,
      style: `--tilt:${tilt}deg; --lift:${lift}px`,
      attrs: `data-uid="${c.uid}" data-idx="${i}" tabindex="0"`,
    })
      .replace('<div class="cost">', `<div class="key">${i + 1}</div><div class="cost">`);
  }).join('');
  for (const el of $('hand').querySelectorAll('.card')) {
    el.addEventListener('click', () => tryPlay(Number(el.dataset.uid)));
    el.addEventListener('mouseenter', () => { focusIdx = Number(el.dataset.idx); });
  }

  $('resonance').innerHTML = Object.entries(SUITS).map(([key, suit]) => {
    const n = state.suitPlayed[key];
    const pips = [0, 1, 2].map((i) =>
      `<span class="pip ${n > i ? 'on' : ''}"></span>`).join('');
    return `<span class="res ${state.resonanceFired[key] ? 'fired' : ''}"
      style="--suit:${suit.color}" title="${suit.resonance}">${suit.name} ${pips}</span>`;
  }).join('');

  $('piles').innerHTML = `
    <div class="pile"><span class="count">${p.drawPile.length}</span><span class="plabel">draw pile</span></div>
    <div class="pile discard"><span class="count">${p.discard.length}</span><span class="plabel">discard</span></div>`;

  $('log').innerHTML = state.log.slice(-7).map((l) =>
    `<div class="${l.kind}">${l.text}</div>`).join('');

  const endBtn = $('endTurn');
  endBtn.disabled = busy || state.phase !== 'battle' || state.turn !== 'player';
  endBtn.firstChild.textContent = state.turn === 'foe' ? 'Foe acts…' : 'End Turn';

  renderOverlay();
}

// ---- overlays: title / draft / victory / defeat / help ----
function ladderHtml() {
  return `<div class="ladder">${OPPONENTS.map((o, i) => `
    <div class="rung">
      <div class="rname">${i + 1}. ${o.name}</div>
      <div class="rtitle">${o.title}</div>
      <div class="rhp">♥ ${o.hp} life · plays ${o.playsPerTurn} cards a turn</div>
    </div>`).join('')}</div>`;
}

function statsHtml() {
  const s = state.stats;
  const cell = (v, l) => `<div><div class="sv">${v}</div><div class="sl">${l}</div></div>`;
  return `<div class="statsGrid">
    ${cell(state.score, 'Score')}${cell(s.damageDealt, 'Damage dealt')}
    ${cell(s.cardsPlayed, 'Cards played')}${cell(s.resonances, 'Resonances')}
    ${cell(s.duelsWon + ' / 3', 'Duels won')}</div>`;
}

function renderOverlay() {
  const ov = $('overlay');
  if (helpOpen) {
    ov.className = 'show';
    ov.innerHTML = `<div class="panel"><h2>How to play</h2>
      <p style="text-align:left">Climb the Saltspire and out-duel its three keepers.
      Each round you draw <b>5 cards</b> and spend <b>3 Energy</b> (the gold orbs).
      Cards cost the number in the gold circle; <b>Block</b> soaks damage until your
      next round, <b>Burn</b> sears at turn's end, <b>Bloom</b> mends you.
      Play <b>three cards of one suit</b> in a round to trigger its Resonance —
      Tide crashes for damage, Ember sets fires, Thorn thickens your Block,
      Star heals and draws. The foe's hand and intent are face up: plan around them.
      Win a duel to draft a new card and mend 10 life; fall, and the bell goes silent.</p>
      <div class="keys"><b>Click</b> or <b>1–5</b> play a card · <b>← →</b> choose ·
      <b>Enter</b> play chosen · <b>E</b> end turn · <b>M</b> mute · <b>R</b> restart · <b>H</b> help</div>
      <button class="bigbtn" id="ovBtn" type="button">Back to the duel</button></div>`;
    $('ovBtn').onclick = () => { helpOpen = false; sfx.click(); render(); };
    return;
  }
  if (state.phase === 'title') {
    ov.className = 'show';
    ov.innerHTML = `<div class="panel">
      <h1>Saltspire Duel</h1>
      <div class="sub">Cards of the Drowned Bell — a three-duel climb</div>
      <p>Your hand against the keepers of the spire. Spend energy, stack Block,
      kindle Burn, and ring a suit Resonance to turn the tide. Draft a stronger
      deck after every victory — if you live.</p>
      ${ladderHtml()}
      <button class="bigbtn" id="ovBtn" type="button">Begin the climb</button>
      <div class="keys"><b>Click</b> / <b>1–5</b> play card · <b>E</b> end turn ·
      <b>H</b> how to play · <b>M</b> mute · <b>R</b> restart</div></div>`;
    $('ovBtn').onclick = () => { sfx.bell(); startDuel(state); render(); };
    return;
  }
  if (state.phase === 'draft') {
    ov.className = 'show';
    ov.innerHTML = `<div class="panel">
      <h2>Duel won — draft a card</h2>
      <div class="sub">You mend 10 life. One of these joins your deck for the next keeper.</div>
      <div class="draftRow">${state.draftChoices.map((id) =>
        cardHtml(id, CARDS[id], { attrs: `data-draft="${id}"` })).join('')}</div>
      <div class="keys">Click a card, or press <b>1</b> / <b>2</b> / <b>3</b></div></div>`;
    for (const el of ov.querySelectorAll('[data-draft]')) {
      el.addEventListener('click', () => { sfx.heal(); chooseDraft(state, el.dataset.draft); render(); });
    }
    return;
  }
  if (state.phase === 'victory') {
    const stars = starRating(state);
    ov.className = 'show';
    ov.innerHTML = `<div class="panel">
      <h2>Victory — the bell rings true</h2>
      <div class="stars">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span></div>
      <div class="sub">All three keepers yield the Saltspire. The tide carries the sound home.</div>
      ${statsHtml()}
      <button class="bigbtn" id="ovBtn" type="button">Climb again (R)</button></div>`;
    $('ovBtn').onclick = restart;
    return;
  }
  if (state.phase === 'defeat') {
    ov.className = 'show';
    ov.innerHTML = `<div class="panel">
      <h2>Defeat — the bell goes silent</h2>
      <div class="sub">${state.foe ? state.foe.name : 'The keeper'} keeps the spire… this time.</div>
      ${statsHtml()}
      <button class="bigbtn" id="ovBtn" type="button">Try again (R)</button></div>`;
    $('ovBtn').onclick = restart;
    return;
  }
  ov.className = '';
  ov.innerHTML = '';
}

function restart() {
  generation += 1;
  state = newCampaign(Date.now() % 2147483647);
  busy = false; focusIdx = 0; helpOpen = false;
  sfx.bell();
  startDuel(state);
  render();
}

// ---- event animation ----
function floater(who, text, color) {
  const anchor = who === 'foe' ? $('foePortrait') : $('playerPortrait');
  if (!anchor) return;
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = color;
  const r = anchor.getBoundingClientRect();
  const sr = stage.getBoundingClientRect();
  const scale = sr.width / 1280;
  el.style.left = `${(r.left - sr.left) / scale + 30 + Math.random() * 40}px`;
  el.style.top = `${(r.top - sr.top) / scale + 6}px`;
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1200);
  anchor.classList.remove('shake');
  void anchor.offsetWidth;
  anchor.classList.add('shake');
}

let bannerTimer = null;
function banner(text) {
  const b = $('banner');
  b.textContent = text;
  b.className = 'show';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.className = ''; }, 1300);
}

function animate(events) {
  for (const ev of events) {
    if (ev.type === 'damage') { floater(ev.who, `-${ev.amount}`, ev.who === 'foe' ? '#ffd27a' : '#ff9a7a'); sfx.hit(); }
    if (ev.type === 'blocked') { floater(ev.who, `⛨ ${ev.amount}`, '#a8d8f0'); sfx.blocked(); }
    if (ev.type === 'heal') { floater(ev.who, `+${ev.amount} ♥`, '#b5e3a0'); sfx.heal(); }
    if (ev.type === 'burn') { floater(ev.who, `Burn +${ev.amount}`, '#ffb37a'); sfx.burn(); }
    if (ev.type === 'block') floater(ev.who, `⛨ +${ev.amount}`, '#a8d8f0');
    if (ev.type === 'resonance') { banner(`${SUITS[ev.suit].name} Resonance!`); sfx.resonance(); }
    if (ev.type === 'victory') { banner('Victory!'); sfx.victory(); sfx.bell(); }
    if (ev.type === 'defeat') { banner('Defeat'); sfx.defeat(); }
    if (ev.type === 'draft') { banner('Duel won!'); sfx.victory(); }
    if (ev.type === 'denied') sfx.denied();
  }
}

function tryPlay(uid) {
  if (busy || helpOpen || state.phase !== 'battle' || state.turn !== 'player') return;
  const events = playCard(state, uid);
  if (events.some((e) => e.type === 'play')) sfx.play();
  focusIdx = Math.min(focusIdx, Math.max(0, state.player.hand.length - 1));
  render();
  animate(events);
}

function doEndTurn() {
  if (busy || helpOpen || state.phase !== 'battle' || state.turn !== 'player') return;
  busy = true;
  sfx.click();
  const events = endPlayerTurn(state);
  render();
  animate(events);
  if (state.phase !== 'battle') { busy = false; render(); return; }
  const gen = generation;
  const step = () => {
    if (gen !== generation) return; // a restart superseded this foe turn
    if (state.phase !== 'battle') { busy = false; render(); return; }
    if (state.foe.playsLeft > 0 && state.foe.hand.length > 0) {
      const ev = foeStep(state);
      if (ev.some((e) => e.type === 'play')) sfx.play();
      render();
      animate(ev);
      setTimeout(step, 780);
    } else {
      const ev = beginPlayerTurn(state);
      busy = false;
      focusIdx = 0;
      render();
      animate(ev);
      if (state.phase === 'battle') sfx.draw();
    }
  };
  setTimeout(step, 650);
}

$('endTurn').addEventListener('click', doEndTurn);
$('helpBtn').addEventListener('click', () => { helpOpen = !helpOpen; sfx.click(); render(); });
$('muteBtn').addEventListener('click', toggleMute);
function toggleMute() {
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? 'Sound off (M)' : 'Sound on (M)';
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (k === 'h') { helpOpen = !helpOpen; render(); return; }
  if (k === 'r') { if (!busy) restart(); return; }
  if (helpOpen) return;
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) {
    sfx.bell(); startDuel(state); render(); return;
  }
  if (state.phase === 'draft' && ['1', '2', '3'].includes(k)) {
    const id = state.draftChoices[Number(k) - 1];
    if (id) { sfx.heal(); chooseDraft(state, id); render(); }
    return;
  }
  if (state.phase !== 'battle' || busy) return;
  if (k === 'e') { doEndTurn(); return; }
  if (k === 'arrowleft') { focusIdx = Math.max(0, focusIdx - 1); render(); return; }
  if (k === 'arrowright') {
    focusIdx = Math.min(state.player.hand.length - 1, focusIdx + 1); render(); return;
  }
  if (k === 'enter' || k === ' ') {
    const c = state.player.hand[focusIdx];
    if (c) tryPlay(c.uid);
    return;
  }
  const n = Number(k);
  if (n >= 1 && n <= state.player.hand.length) tryPlay(state.player.hand[n - 1].uid);
});

// ---- screenshot presets: deterministic, real rendered states ----
function applyShot(name) {
  startDuel(state);
  const p = state.player, f = state.foe;
  if (name === 'title') {
    state.phase = 'title';
  } else if (name === 'battle') {
    // Mid-duel vs the Abbess: hands, burn, block, resonance in progress.
    state.opponentIndex = 1;
    startDuel(state);
    state.round = 3;
    state.score = 640;
    state.stats = { damageDealt: 46, damageTaken: 17, cardsPlayed: 11,
                    resonances: 1, duelsWon: 1, roundsPlayed: 5 };
    state.foe.hp = 23; state.foe.burn = 2; state.foe.block = 0;
    p.hp = 27; p.block = 7; p.energy = 2;
    p.hand = ['bell_toll', 'tide_jab', 'ember_dart', 'salt_guard', 'bloom_draught']
      .map((id, i) => ({ uid: 9000 + i, id }));
    state.suitPlayed = { tide: 2, ember: 1, thorn: 0, star: 0 };
    p.discard = Array.from({ length: 6 }, (_, i) => ({ uid: 9300 + i, id: 'tide_jab' }));
    p.drawPile = p.drawPile.slice(0, 5);
    state.log = [
      { text: 'Cinder Abbess bars the way. “Kneel, and the ash will be merciful.”', kind: 'foe' },
      { text: 'You play Cinder Kiss.', kind: 'player' },
      { text: 'Burn sears Cinder Abbess for 2.', kind: 'player' },
      { text: 'Cinder Abbess plays Ember Spit.', kind: 'foe' },
      { text: 'You play Salt Guard.', kind: 'player' },
      { text: 'One more Tide card rings the resonance…', kind: 'resonance' },
    ];
  } else if (name === 'victory') {
    state.opponentIndex = 2;
    startDuel(state);
    state.round = 6;
    state.foe.hp = 0;
    state.foe.hand = state.foe.hand.slice(0, 2);
    p.hp = 24; p.block = 5; p.energy = 1;
    p.hand = ['starfall', 'tide_jab', 'salt_guard'].map((id, i) => ({ uid: 9100 + i, id }));
    state.phase = 'victory';
    state.score = 2140;
    state.stats = { damageDealt: 128, damageTaken: 22, cardsPlayed: 34,
                    resonances: 4, duelsWon: 3, roundsPlayed: 14 };
    p.discard = Array.from({ length: 8 }, (_, i) => ({ uid: 9400 + i, id: 'tide_jab' }));
    p.drawPile = p.drawPile.slice(0, 3);
    state.log = [
      { text: 'You play Bell Toll.', kind: 'player' },
      { text: 'Bellkeeper Voss falls. “Then ring it true… bell-ringer…”', kind: 'win' },
    ];
  } else if (name === 'defeat') {
    state.opponentIndex = 2;
    startDuel(state);
    state.round = 7;
    state.foe.hp = 18; state.foe.charge = 3;
    p.hp = 0; p.energy = 0;
    p.hand = ['ember_dart', 'second_wind'].map((id, i) => ({ uid: 9200 + i, id }));
    state.phase = 'defeat';
    state.score = 1180;
    state.stats = { damageDealt: 96, damageTaken: 38, cardsPlayed: 29,
                    resonances: 2, duelsWon: 2, roundsPlayed: 15 };
    p.discard = Array.from({ length: 9 }, (_, i) => ({ uid: 9500 + i, id: 'tide_jab' }));
    p.drawPile = p.drawPile.slice(0, 2);
    state.log = [
      { text: 'Bellkeeper Voss plays Drowning Grip.', kind: 'foe' },
      { text: 'Burn sears you for 3.', kind: 'foe' },
      { text: 'The bell tolls under the water, and stops.', kind: 'lose' },
    ];
  }
}

if (shot) applyShot(shot);
render();
