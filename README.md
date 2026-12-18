# Saltspire Duel

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=saltspire-duel)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/boom0936521977-cmyk/saltspire-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=saltspire-duel)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/boom0936521977-cmyk/saltspire-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=saltspire-duel)

A complete, original card game that plays offline in a desktop browser
from its own static files. You are the Bell-Ringer, climbing the
Saltspire to ring the drowned bell — but its three keepers, the Mire
Warden, the Cinder Abbess and Bellkeeper Voss, duel you for every step.

## The duel

- **Three-duel ladder** — each keeper has their own deck, portrait,
  taunts and plays-per-turn. Your life carries up the spire; win a duel
  to mend 10 life and **draft 1 of 3 new cards** into your deck.
- **Face-up foe** — the opponent's hand and intent ("Attack 15 · 1
  Burn") are always visible, so every round is a planning puzzle: race,
  block, or set up a resonance?
- **Four suits, four resonances** — play three Tide, Ember, Thorn or
  Star cards in one round to trigger a crashing wave, a wildfire, a
  thicket of Block, or healing starlight. The resonance pips above the
  table track your progress.
- **Real card-game systems** — 3 Energy a round, 5-card hands, draw and
  discard piles with reshuffles, Block that soaks damage, Burn that
  sears at turn's end, Bloom that mends, charged foe attacks, exhaust
  cards, 21 player cards across common/rare/epic, score and a 1–3 star
  victory rating.
- **Keyboard and mouse** — click a card or press 1–5, arrow keys +
  Enter to choose, E ends the turn, H help, M mute, R restart.
  Synthesised WebAudio sounds (card snaps, hits, the drowned bell),
  no network requests, no external assets — all art is CSS and inline
  SVG drawn by the game's own code.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts        # then visit the printed local address
```

## Hand it in (competition entry)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` preflights the deliverables (offline game, 3–4 screenshots),
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
(the make.fun kit's copy, unchanged).

## Checks

```sh
node logic-test.mjs  # rules tests + 200 greedy-bot campaigns (balance)
```

Built for the make.fun competition
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=saltspire-duel).
MIT licensed; idea, art, names and sounds are original to this entry.
