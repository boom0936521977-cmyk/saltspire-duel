# Saltspire Duel — build notes

Entry for the make.fun competition "Make the best card game"
(best-card-game-20261218-0000), built from scratch in an agent session
that started after the competition opened on 2026-12-18. All idea, art,
names, sounds and code are original to this entry;
`vendor/makefun-game.ts` is the kit's copy, unchanged.

## Layout

- `game/index.html` + `game/src/` — the static, offline game (no network
  requests, no external assets). Modules: `data.js` (21 player cards in
  four suits, 8 foe cards, 3 opponents), `logic.js` (pure rules engine:
  energy, block, burn/bloom ticks, suit resonance, foe AI with face-up
  intent, draft ladder — no DOM), `main.js` (rendering, animation,
  mouse/keyboard input, screenshot presets), `audio.js` (synthesised
  WebAudio sounds).
- `main.ts` — preflights the deliverables, copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` via
  `buildDossier` from `vendor/makefun-game.ts`.
- `serve.ts` — tiny static server for local play and screenshots.
- `logic-test.mjs` — pure-logic tests plus 200 greedy-bot campaigns.
- `shots.json` — the four screenshot presets
  (`?shot=battle|title|victory|defeat`).
- `screenshots/` — four real headless-Chromium renders, 1280×720 JPEG:
  mid-duel cover (both hands face up, readable costs/values, life
  totals, intent, resonance pips), title screen with the opponent
  ladder, three-star victory screen, defeat screen.

## Gameplay

Climb a three-duel ladder (Mire Warden 28 life, Cinder Abbess 38,
Bellkeeper Voss 47) with a 16-card starter deck. Each round: draw 5,
spend 3 Energy. Block soaks damage until your next round, Burn sears
at turn's end, Bloom mends; three cards of one suit in a round trigger
its Resonance (Tide damage, Ember burn, Thorn block, Star heal+draw).
The foe's hand and intent are face up. Winning a duel mends 10 life
and drafts 1 of 3 stronger cards; life carries up the spire. Score,
1–3 star victory rating, help overlay, mute, restart. Keyboard:
1–5 / arrows + Enter play, E end turn, H help, M mute, R restart.

## Checks run

- `node --check` on every game script and `logic-test.mjs` — clean.
- `node logic-test.mjs` — 306 passed / 0 failed, including 200
  greedy-bot full campaigns: 157 wins / 43 losses / 0 stuck, so the
  ladder is winnable but losable.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` — exit 0, dossier written.
- `game/` contains no `http://`, `https://` or `fetch(` references.
- Screenshots eyeballed one by one; an independent review pass found
  and we fixed a restart/foe-timer race, hand overflow past 5 cards,
  and a double-counted Charge in the intent line.

## Known limits

- Progress lives in the session only, no save persistence.
- Layout is designed for a 1280×720 desktop window and scales with it.
- Foe burn damage does not add to the player's score tally.
