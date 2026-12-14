# When the Mountain Calls — an ASCII roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/dagedao/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/dagedao/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser roguelike drawn in coloured ASCII. One seed builds a
mountain pass of **nine connected regions** and exactly **one quest** — recover
the Sun Relic, break the summit curse, or drive out the Ashen Beast. A true clue
is carved on a cairn in Region 2. Your pack holds 4 of the 8 pieces of gear the
pass offers, and gear gates danger: rope climbs cliffs, crampons hold ice, salt
unmakes curse wards, a lantern makes wraiths solid, a herd bell cracks a beast's
nerve. Finish the quest and a storm rewrites the pass for the way home — fires
drowned, the plank bridge fallen, snowdrifts across the old paths, wraiths on
the wind. Death ends the run, and the run reports its outcome.

## The tactical core: ordinary encounters

Every beast telegraphs its intent in the encounter panel, and the panel lists
the real choices on offer. Wolves flank (+2 damage when a packmate is beside
you), snow leopards crouch and pounce onto the tile you stand on, toll bandits
keep throwing range, stone sentinels are armoured from the front, storm wraiths
drift through rock and drain warmth, and marmots steal a ration and run.
Answers are positional: high ground `^`, scree `:`, sliding ice `~`, a bridge
chokepoint `=`, a shoved boulder `O`, a sheet of oil fire, a braced shield, a
spear's length, a shove into the drop.

## Play

Open `game/index.html` in a desktop browser (offline, no network, no build
step), or serve the folder: `python3 -m http.server -d game`. Add `?seed=7`
for a chosen mountain.

- Move / fight: arrows, WASD or `hjklyubn` (bump a beast to strike)
- `S` brace · `f`+direction shove · `t` throw stone · `O` oil flask · `B` herd bell
- `e` eat · `g` take/read · `>` travel at a path gate · `.` wait · `M` pass map · `?` help

## Layout

- `game/src/rng.js` — seeded randomness; one seed, one mountain, one quest
- `game/src/data.js` — regions, gear, beasts, quests, tile rules
- `game/src/world.js` — generating the nine regions; the storm's rewrite
- `game/src/engine.js` — turns, tactics, beast behaviour, quest and death
- `game/src/render.js` — coloured ASCII rendering and the legible panel
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier, exits)
- `vendor/makefun-game.ts` — make.fun's vendored dossier library

Credits: all ASCII art, text and code are original to this entry; no external
assets, fonts or libraries are used. MIT licensed.
