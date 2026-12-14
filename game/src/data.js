// data.js — the pass, its gear, its beasts and its three possible quests.
// Every number the tactics turn on lives here so the rules read at a glance.
"use strict";

// Nine connected regions. links: [regionIndex, direction label]. Two forks
// (Wolf Hollow / Frozen Tarn, then Wind Col) make route choice a real decision.
const REGIONS = [
  { name: "Trailhead Pines",   biome: "pines",  alt: 0, links: [[1, "east"]] },
  { name: "Cairn Meadow",      biome: "meadow", alt: 1, links: [[0, "west"], [2, "east"]] },
  { name: "The Scree Slope",   biome: "scree",  alt: 2, links: [[1, "west"], [3, "north-east"], [4, "south-east"]] },
  { name: "Wolf Hollow",       biome: "hollow", alt: 3, links: [[2, "south-west"], [5, "east"]] },
  { name: "The Frozen Tarn",   biome: "tarn",   alt: 3, links: [[2, "north-west"], [5, "east"]] },
  { name: "Cliff Gallery",     biome: "cliff",  alt: 4, links: [[3, "west"], [4, "west"], [6, "east"]] },
  { name: "The Wind Col",      biome: "col",    alt: 5, links: [[5, "west"], [7, "east"], [8, "north-east"]] },
  { name: "Hollow Shrine",     biome: "shrine", alt: 6, links: [[6, "west"], [8, "east"]] },
  { name: "The Summit Cairn",  biome: "summit", alt: 7, links: [[6, "south-west"], [7, "west"]] },
];

// Gear gates danger: each piece opens one kind of trouble and costs pack room.
// The pack holds 4; the pass offers 8. What you leave behind is a decision.
const PACK_SLOTS = 4;
const GEAR = {
  rope:     { glyph: "r", name: "climbing rope",  use: "climb cliff faces (C) instead of the long way round" },
  crampons: { glyph: "k", name: "crampons",       use: "stand firm on ice; no sliding, +1 to hit from ice" },
  lantern:  { glyph: "L", name: "storm lantern",  use: "wraiths are solid in its light; see farther in the shrine dark" },
  salt:     { glyph: "s", name: "pouch of salt",  use: "break curse wards (X) without taking their bite" },
  bell:     { glyph: "b", name: "herd bell",      use: "ring (B) to drive beasts back and break a beast's nerve" },
  cloak:    { glyph: "c", name: "fur cloak",      use: "warmth drains half as fast; the storm bites less" },
  spear:    { glyph: "p", name: "boar spear",     use: "strike from 2 tiles away; keep wolves at spear's length" },
  shield:   { glyph: "d", name: "oak shield",     use: "brace (S) blocks all damage and counters hard" },
  pick:     { glyph: "i", name: "ice pick",       use: "hack through snowdrifts and cracked rock (bump them)" },
  oil:      { glyph: "o", name: "oil flask",      use: "throw (O): a 3x3 sheet of fire for 3 turns — mind the wind" },
};

// Enemies are defined by behaviour, not hit points. intent is what the panel
// telegraphs, so an ordinary encounter is a choice, not a dice roll.
const ENEMIES = {
  wolf:     { glyph: "w", cls: "c-wolf",     name: "pass wolf",      hp: 6,  dmg: 2, speed: 1,
              behaviour: "hunts in a pack: +2 damage when a packmate is also beside you. Break the ring, use a doorway, a boulder, fire." },
  leopard:  { glyph: "L", cls: "c-leopard",  name: "snow leopard",   hp: 8,  dmg: 3, speed: 1,
              behaviour: "crouches and telegraphs a 2-tile pounce (red !). Step aside and it lands past you, winded." },
  bandit:   { glyph: "B", cls: "c-bandit",   name: "toll bandit",    hp: 9,  dmg: 2, speed: 1,
              behaviour: "keeps 3 tiles off and throws stones. Close through trees, or throw back, or shove him off his perch." },
  wraith:   { glyph: "W", cls: "c-wraith",   name: "storm wraith",   hp: 7,  dmg: 2, speed: 1,
              behaviour: "drifts through rock and drains warmth, not blood. Half-harm from steel unless a lantern makes it solid." },
  marmot:   { glyph: "m", cls: "c-marmot",   name: "thieving marmot",hp: 4,  dmg: 0, speed: 2,
              behaviour: "steals a ration and runs for its burrow. Corner it, shove it, or let the ration go — chasing costs warmth." },
  sentinel: { glyph: "S", cls: "c-sentinel", name: "stone sentinel", hp: 14, dmg: 3, speed: 0.5,
              behaviour: "slow and armoured from the front (1 damage). Strike its back for full harm, or drop a boulder on it." },
  beast:    { glyph: "A", cls: "c-beast",    name: "the Ashen Beast",hp: 22, dmg: 4, speed: 1,
              behaviour: "the quest beast. It will not die to steel alone: wound it, ring the herd bell, and drive it from the pass." },
};

// Exactly one quest per seed. The clue is always true and always names the place.
const QUESTS = {
  relic: { title: "Recover the relic", site: 7, glyph: "*",
           goal: "Take the Sun Relic from the Hollow Shrine (Region 8), then return to the Trailhead Pines (Region 1).",
           clue: "True clue (cairn, Region 2): “The Sun Relic sleeps in the Hollow Shrine, Region 8, east of the Wind Col. A salt ward guards it — or take its bite.”" },
  curse: { title: "Break the curse", site: 8, glyph: "X",
           goal: "Break the curse stone at the Summit Cairn (Region 9), then return to the Trailhead Pines (Region 1).",
           clue: "True clue (cairn, Region 2): “The curse is knotted in the stone at the Summit Cairn, Region 9. Salt unmakes it safely; bare hands pay in blood.”" },
  beast: { title: "Drive out the beast", site: 7, glyph: "A",
           goal: "Drive the Ashen Beast from the Hollow Shrine (Region 8) — wound it and ring the herd bell — then return to Region 1.",
           clue: "True clue (cairn, Region 2): “The Ashen Beast dens in the Hollow Shrine, Region 8. Steel alone will not move it: wound it, then ring a herd bell.”" },
};

const TILE_INFO = {
  "#": "mountain rock — impassable (wraiths drift through)",
  "T": "pine — blocks stones and sight lines; bandits cannot throw through",
  "^": "high ground — +2 to hit and +1 damage fighting from here; enemies below you hit worse",
  ":": "scree — loose stone: shoved creatures slide and fall; you may slip when hit",
  "~": "ice — you slide until you hit something, unless you wear crampons",
  "=": "bridge / plank — narrow: only one creature can hold it; a shove here is murder",
  "*": "campfire — stand beside it to regain warmth; beasts keep their distance",
  "O": "loose boulder — shove it (walk into it) to roll it; it crushes what it lands on",
  "C": "cliff face — climbable only with a climbing rope",
  "X": "curse ward — salt breaks it safely; otherwise it bites",
  "%": "snowdrift — blocks the old path; an ice pick hacks through",
  ">": "path gate — step on it and press > to travel",
  "<": "path gate — step on it and press > to travel",
  "!": "telegraphed danger — a pounce lands here next turn. Move.",
};
