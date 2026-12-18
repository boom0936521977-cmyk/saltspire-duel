// Saltspire Duel — card catalogue and opponent ladder.
// Four suits, each with its own resonance payoff when three cards of the
// suit are played in a single turn:
//   tide  -> a crashing wave of bonus damage
//   ember -> the foe catches fire (burn stacks)
//   thorn -> a thicket of bonus block
//   star  -> starlight mends you and draws a card
// Every card is described by plain effect fields so the rules engine in
// logic.js stays data-driven and testable without a DOM.

export const SUITS = {
  tide:  { name: 'Tide',  color: '#2e9db8', deep: '#14586e', glyph: 'wave',
           resonance: 'Crashing Wave: deal 5 bonus damage' },
  ember: { name: 'Ember', color: '#e06a2c', deep: '#8a3a12', glyph: 'flame',
           resonance: 'Wildfire: apply 3 Burn' },
  thorn: { name: 'Thorn', color: '#5da653', deep: '#2f6128', glyph: 'leaf',
           resonance: 'Thicket: gain 8 Block' },
  star:  { name: 'Star',  color: '#c9a13b', deep: '#7d5f16', glyph: 'star',
           resonance: 'Starlight: heal 4 and draw 1' },
};

// Effect fields (all optional): dmg, hits, pierce, block, heal, draw,
// energy (gain), burn (on foe), bloom (heal-over-time on self),
// selfBurn (risky power), exhaust (removed for the rest of the duel).
export const CARDS = {
  // ---- starter deck ----
  tide_jab:     { name: 'Tide Jab',      suit: 'tide',  cost: 1, rarity: 'common',
                  dmg: 7, text: 'Deal 7 damage.' },
  undertow:     { name: 'Undertow',      suit: 'tide',  cost: 1, rarity: 'common',
                  dmg: 4, draw: 1, text: 'Deal 4 damage. Draw 1 card.' },
  salt_guard:   { name: 'Salt Guard',    suit: 'thorn', cost: 1, rarity: 'common',
                  block: 8, text: 'Gain 8 Block.' },
  bramble_wall: { name: 'Bramble Wall',  suit: 'thorn', cost: 2, rarity: 'common',
                  block: 14, text: 'Gain 14 Block.' },
  ember_dart:   { name: 'Ember Dart',    suit: 'ember', cost: 0, rarity: 'common',
                  dmg: 3, burn: 1, text: 'Deal 3 damage. Apply 1 Burn.' },
  cinder_kiss:  { name: 'Cinder Kiss',   suit: 'ember', cost: 1, rarity: 'common',
                  dmg: 5, burn: 2, text: 'Deal 5 damage. Apply 2 Burn.' },
  bell_toll:    { name: 'Bell Toll',     suit: 'star',  cost: 2, rarity: 'rare',
                  dmg: 12, text: 'Deal 12 damage. The drowned bell answers.' },
  bloom_draught:{ name: 'Bloom Draught', suit: 'star',  cost: 1, rarity: 'common',
                  heal: 6, bloom: 2, text: 'Heal 6. Gain 2 Bloom.' },
  second_wind:  { name: 'Second Wind',   suit: 'star',  cost: 1, rarity: 'common',
                  draw: 2, text: 'Draw 2 cards.' },
  // ---- draft rewards (offered after each won duel) ----
  riptide:      { name: 'Riptide',       suit: 'tide',  cost: 2, rarity: 'rare',
                  dmg: 8, draw: 1, text: 'Deal 8 damage. Draw 1 card.' },
  twin_surge:   { name: 'Twin Surge',    suit: 'tide',  cost: 2, rarity: 'rare',
                  dmg: 5, hits: 2, text: 'Deal 5 damage twice.' },
  maelstrom:    { name: 'Maelstrom',     suit: 'tide',  cost: 3, rarity: 'epic',
                  dmg: 16, pierce: true, text: 'Deal 16 damage. Pierces Block.' },
  pyre_oath:    { name: 'Pyre Oath',     suit: 'ember', cost: 1, rarity: 'rare',
                  dmg: 9, selfBurn: 2, text: 'Deal 9 damage. Take 2 Burn yourself.' },
  ash_storm:    { name: 'Ash Storm',     suit: 'ember', cost: 2, rarity: 'rare',
                  dmg: 7, burn: 3, text: 'Deal 7 damage. Apply 3 Burn.' },
  heart_of_coals:{ name: 'Heart of Coals', suit: 'ember', cost: 1, rarity: 'epic',
                  energy: 2, exhaust: true, text: 'Gain 2 Energy. Exhaust.' },
  ironwood:     { name: 'Ironwood Aegis', suit: 'thorn', cost: 2, rarity: 'rare',
                  block: 10, heal: 4, text: 'Gain 10 Block. Heal 4.' },
  thorn_reprisal:{ name: 'Thorn Reprisal', suit: 'thorn', cost: 1, rarity: 'rare',
                  block: 6, dmg: 5, text: 'Gain 6 Block. Deal 5 damage.' },
  grove_mother: { name: 'Grove Mother',  suit: 'thorn', cost: 2, rarity: 'epic',
                  heal: 8, bloom: 4, text: 'Heal 8. Gain 4 Bloom.' },
  starfall:     { name: 'Starfall',      suit: 'star',  cost: 3, rarity: 'epic',
                  dmg: 14, draw: 1, text: 'Deal 14 damage. Draw 1 card.' },
  cartographer: { name: 'Star Cartographer', suit: 'star', cost: 0, rarity: 'rare',
                  draw: 1, energy: 1, exhaust: true,
                  text: 'Draw 1 card. Gain 1 Energy. Exhaust.' },
  dawn_chorus:  { name: 'Dawn Chorus',   suit: 'star',  cost: 2, rarity: 'rare',
                  heal: 7, draw: 1, text: 'Heal 7. Draw 1 card.' },
};

export const STARTER_DECK = [
  'tide_jab', 'tide_jab', 'tide_jab', 'tide_jab',
  'undertow', 'undertow',
  'salt_guard', 'salt_guard', 'salt_guard',
  'bramble_wall',
  'ember_dart', 'ember_dart',
  'cinder_kiss',
  'bell_toll',
  'bloom_draught',
  'second_wind',
];

export const DRAFT_POOL = [
  'riptide', 'twin_surge', 'maelstrom', 'pyre_oath', 'ash_storm',
  'heart_of_coals', 'ironwood', 'thorn_reprisal', 'grove_mother',
  'starfall', 'cartographer', 'dawn_chorus',
];

// Enemy cards use the same effect fields, read from the foe's point of
// view: dmg/burn hit the player, block/heal/charge help the foe.
export const FOE_CARDS = {
  claw:      { name: 'Mire Claw',     suit: 'thorn', cost: 1, dmg: 5,
               text: 'Deal 5 damage.' },
  lunge:     { name: 'Salt Lunge',    suit: 'tide',  cost: 1, dmg: 7,
               text: 'Deal 7 damage.' },
  spit:      { name: 'Ember Spit',    suit: 'ember', cost: 1, dmg: 3, burn: 1,
               text: 'Deal 3 damage. Apply 1 Burn.' },
  carapace:  { name: 'Carapace',      suit: 'thorn', cost: 1, block: 9,
               text: 'Gain 9 Block.' },
  chant:     { name: 'Charging Chant', suit: 'star', cost: 1, charge: 3,
               text: 'Charge: next attack +3.' },
  hex_bell:  { name: 'Hex Bell',      suit: 'star',  cost: 2, dmg: 8, burn: 1,
               text: 'Deal 8 damage. Apply 1 Burn.' },
  drown:     { name: 'Drowning Grip', suit: 'tide',  cost: 2, dmg: 10,
               text: 'Deal 10 damage.' },
  mend:      { name: 'Tide Mend',     suit: 'tide',  cost: 1, heal: 7,
               text: 'Heal 7.' },
};

export const OPPONENTS = [
  {
    name: 'Mire Warden', title: 'Keeper of the Low Gate',
    hp: 28, playsPerTurn: 2, hue: '#4d7a52', cloak: '#24402c', accent: '#9fd08a',
    deck: ['claw', 'claw', 'claw', 'lunge', 'lunge', 'carapace', 'carapace',
           'chant', 'spit', 'spit'],
    taunt: 'The low gate stays shut, bell-ringer.',
    defeatLine: 'The mire… lets go of my boots…',
  },
  {
    name: 'Cinder Abbess', title: 'Voice of the Ash Chapel',
    hp: 38, playsPerTurn: 2, hue: '#b3552e', cloak: '#4a2113', accent: '#ffb37a',
    deck: ['spit', 'spit', 'lunge', 'lunge', 'hex_bell', 'chant', 'chant',
           'carapace', 'claw', 'claw', 'mend'],
    taunt: 'Kneel, and the ash will be merciful.',
    defeatLine: 'My chapel… goes dark…',
  },
  {
    name: 'Bellkeeper Voss', title: 'Warden of the Drowned Bell',
    hp: 47, playsPerTurn: 3, hue: '#7a6fc0', cloak: '#2c2650', accent: '#cfc4ff',
    deck: ['drown', 'hex_bell', 'hex_bell', 'lunge', 'lunge', 'chant',
           'carapace', 'carapace', 'spit', 'mend', 'claw', 'claw'],
    taunt: 'Ring it, and the sea rings back.',
    defeatLine: 'Then ring it true… bell-ringer…',
  },
];

export const PLAYER = { name: 'You, the Bell-Ringer', maxHp: 40, energy: 3, handSize: 5 };
