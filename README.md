# Tidebound Lanterns

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/imusic-487/tidebound-lanterns-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/imusic-487/tidebound-lanterns-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete, original card duel that runs offline in a desktop browser from
its own static files — an entry for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

![Mid-duel table](screenshots/1-table.jpg)

## The game

You are the lantern-bearer of the ninth tide, duelling the Keeper of the
harbour light. Both heroes start at 30 life. Each round you gain a lantern
(energy, up to 8), refill, and draw a card. Play creatures and spells from
your hand by paying their cost, then attack with ready creatures — Guard
creatures must be fought first, Swift creatures strike the round they
arrive, Drain heals you, and freeze stops a creature for a round.

Three factions, told apart by colour and shape:

- **▲ Ember** (red) — fast and burning: spark damage straight to the hero.
- **● Tide** (teal) — patient and freezing: card draw and solid Guards.
- **❦ Grove** (green) — slow and healing: bloom life back and grow huge.

**Kindle combos** are the heart of the duel: the second card of a faction
you play in one turn is Kindled, gaining +1/+1 as a creature or +1 effect
as a spell. Holding a cheap Ember card until after a bigger one, or
sequencing a Grove heal before a Grove creature, turns ordinary hands into
decisions. Each hero may also **Relight** once per duel: spend 2 lanterns
to heal 2 and draw a card, a second wind that rewards holding lanterns
back. The Keeper AI plays visibly, one step at a time — it spends on
its best card (preferring its own Kindles), aims removal at your scariest
creature, trades only when favourable, and takes lethal when it sees it.
Three difficulties (Casual crossing, Keeper's duel, Storm watch) tune how
carefully it counts.

## How to run

Play it: serve the `game/` folder with any static server, or from this
repository root:

```sh
node serve.ts
# then open http://localhost:8080
```

Mouse: click a hand card, click a glowing target, click ready creatures to
attack, End turn when done. Keyboard: `1`–`7` select a card, `Space` ends
the turn, `H` help, `M` mute, `N` new duel, `Esc` cancels. Sound is
synthesized with WebAudio — there are no audio files and no network
requests; every script, style and image the game loads is under `game/`.

Hand it in (what the grader runs, Node 22, standard library only):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` with the vendored `vendor/makefun-game.ts` library.

## Determinism

Every duel is seeded (`?seed=20261218` by default; a new duel increments
the seed), and the seeded RNG shuffles both decks, so the same seed always
deals the same game. `main.ts` copies files and builds the dossier from
those files alone — no clock, no randomness — so two runs write identical
bytes. Screenshot setups (`?shot=table|title|win|loss`) reach their moment
by playing real moves through the engine, then render it.

## Layout

- `game/index.html`, `game/styles.css` — the lantern-lit table.
- `game/src/cards.js` — the 21-card pool and deck list.
- `game/src/engine.js` — pure duel rules (turns, Kindle, combat, fatigue).
- `game/src/ai.js` — the Keeper's readable, step-by-step decisions.
- `game/src/render.js` — DOM rendering of cards, heroes, score and overlays.
- `game/src/audio.js` — synthesized WebAudio sound.
- `game/src/main.js` — input wiring and screenshot setups.
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the kit's
  dossier library, unchanged. `screenshots/` holds four real renders of the
  game (table, title, win, loss).

MIT licensed; see `LICENSE`.
