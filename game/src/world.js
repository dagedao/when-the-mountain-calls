// world.js — generating the seeded pass: nine connected regions, their gates,
// gear, beasts and the one quest site; and how the storm rewrites them for the
// journey back. Generation is pure: same seed, same mountain.
"use strict";
const MW = 36, MH = 17;
const key = (x, y) => x + "," + y;
const inMap = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;

// Where each region's gates sit on its edges, by compass-ish label.
function gateSpot(label, rng) {
  const midY = 5 + rng.int(0, 6), midX = 12 + rng.int(0, 11);
  if (label.includes("north-east")) return { x: MW - 2, y: 2 };
  if (label.includes("south-east")) return { x: MW - 2, y: MH - 3 };
  if (label.includes("north-west")) return { x: 1, y: 2 };
  if (label.includes("south-west")) return { x: 1, y: MH - 3 };
  if (label === "east") return { x: MW - 2, y: midY };
  if (label === "west") return { x: 1, y: midY };
  return { x: midX, y: 1 };
}

const BIOME_FILL = {
  pines:  [["T", 44], ["^", 6], [":", 5]],
  meadow: [["T", 14], ["^", 9], [":", 7], ["*", 1]],
  scree:  [[":", 64], ["^", 14], ["O", 3]],
  hollow: [["T", 38], ["^", 8], [":", 9], ["O", 1]],
  tarn:   [["~", 70], [":", 10], ["^", 4]],
  cliff:  [["^", 16], [":", 20], ["C", 14], ["O", 2]],
  col:    [[":", 28], ["^", 16], ["~", 14], ["O", 2]],
  shrine: [["#", 20], ["^", 6], ["X", 3], [":", 9]],
  summit: [["^", 22], [":", 22], ["~", 10], ["O", 1]],
};
const BIOME_BEASTS = {
  pines: [], meadow: ["marmot"], scree: ["bandit", "marmot"],
  hollow: ["wolf", "wolf", "wolf"], tarn: ["leopard", "marmot"],
  cliff: ["bandit", "sentinel"], col: ["leopard", "wolf", "wolf"],
  shrine: ["sentinel", "wraith"], summit: ["wraith", "leopard"],
};
// Gear is placed so both forks of the pass hold something worth the detour,
// and the piece a quest needs is always reachable before the quest site.
const GEAR_SPOTS = { 0: "cloak", 1: "salt", 2: "pick", 3: "spear", 4: "crampons",
                     5: "rope", 6: "shield", 7: "oil" }; // bell: see buildWorld

function scatter(rng, grid, ch, n, keepClear) {
  let placed = 0, guard = 0;
  while (placed < n && guard++ < 400) {
    const x = rng.int(2, MW - 3), y = rng.int(2, MH - 3);
    if (grid[y][x] !== "." || keepClear.has(key(x, y))) continue;
    grid[y][x] = ch; placed++;
  }
}
function freeTile(rng, grid, taken) {
  for (let i = 0; i < 500; i++) {
    const x = rng.int(3, MW - 4), y = rng.int(2, MH - 3);
    if (".:^~".includes(grid[y][x]) && !taken.has(key(x, y))) return { x, y };
  }
  return { x: MW >> 1, y: MH >> 1 };
}

function buildRegion(seed, idx, questKind) {
  const rng = makeRng(seed + ":region:" + idx);
  const def = REGIONS[idx];
  const grid = [];
  for (let y = 0; y < MH; y++) {
    const row = [];
    for (let x = 0; x < MW; x++)
      row.push(x === 0 || y === 0 || x === MW - 1 || y === MH - 1 ? "#" : ".");
    grid.push(row);
  }
  // Gates first; keep a clearing around each so arrivals are never boxed in.
  const gates = def.links.map(([to, label]) => ({ to, label, ...gateSpot(label, rng) }));
  const clear = new Set();
  for (const g of gates) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
    if (inMap(g.x + dx, g.y + dy)) clear.add(key(g.x + dx, g.y + dy));
  for (const [ch, n] of BIOME_FILL[def.biome]) scatter(rng, grid, ch, n, clear);
  if (def.biome === "cliff") { // a chasm crossed by one plank bridge: a chokepoint
    const bx = 17 + rng.int(-2, 2), gapY = 4 + rng.int(0, 3);
    for (let y = 1; y < MH - 1; y++) if (!clear.has(key(bx, y))) grid[y][bx] = " ";
    grid[gapY][bx] = "="; grid[gapY][bx - 1] = "."; grid[gapY][bx + 1] = ".";
    var bridge = { x: bx, y: gapY };
  }
  if (def.biome === "tarn") { // open water under thin ice at the middle
    for (let i = 0; i < 14; i++) { const x = rng.int(13, 22), y = rng.int(5, 11); if (!clear.has(key(x, y))) grid[y][x] = "~"; }
  }
  for (const g of gates) grid[g.y][g.x] = g.label.includes("west") ? "<" : ">";
  const taken = new Set(gates.map((g) => key(g.x, g.y)));
  const items = [];
  const gearHere = idx === 5 ? "bell" : GEAR_SPOTS[idx]; // bell at the convergence
  if (gearHere) { const p = freeTile(rng, grid, taken); taken.add(key(p.x, p.y));
    items.push({ kind: "gear", gear: gearHere, ...p }); }
  if (idx === 1) { const p = freeTile(rng, grid, taken); taken.add(key(p.x, p.y));
    items.push({ kind: "cairn", ...p }); } // the true clue, carved in stone
  for (let i = 0, n = rng.int(1, 3); i < n; i++) {
    const p = freeTile(rng, grid, taken); taken.add(key(p.x, p.y));
    items.push({ kind: rng.chance(0.5) ? "ration" : "stones", ...p });
  }
  const enemies = [];
  for (const kind of BIOME_BEASTS[def.biome]) {
    const p = freeTile(rng, grid, taken); taken.add(key(p.x, p.y));
    enemies.push(spawnEnemy(kind, p.x, p.y));
  }
  let questSite = null;
  if (QUESTS[questKind].site === idx && questKind !== "beast") {
    const p = { x: MW - 6, y: MH >> 1 };
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) grid[p.y + dy][p.x + dx] = ".";
    grid[p.y][p.x] = QUESTS[questKind].glyph === "X" ? "X" : ".";
    questSite = { ...p, kind: questKind };
    if (questKind === "relic") items.push({ kind: "relic", ...p });
  }
  if (questKind === "beast" && idx === QUESTS.beast.site) {
    enemies.push(spawnEnemy("beast", MW - 7, MH >> 1));
    questSite = { x: MW - 7, y: MH >> 1, kind: "beast" };
  }
  return { idx, def, grid, gates, items, enemies, questSite,
           bridge: typeof bridge !== "undefined" ? bridge : null,
           explored: new Set(), visited: false, stormChanged: false };
}

function spawnEnemy(kind, x, y) {
  const d = ENEMIES[kind];
  return { kind, x, y, hp: d.hp, maxHp: d.hp, awake: false, intent: null,
           pounceTo: null, winded: 0, stolen: false, nerve: kind === "beast" ? 3 : 0,
           facing: { x: -1, y: 0 }, turnParity: 0 };
}

function buildWorld(seed) {
  const rng = makeRng(seed + ":quest");
  const questKind = rng.pick(["relic", "curse", "beast"]);
  const regions = REGIONS.map((_, i) => buildRegion(seed, i, questKind));
  return { seed: String(seed), questKind, regions };
}

// The return journey: finishing the quest wakes the storm, and every region
// is rewritten in a way the player can see and must route around.
function stormRewrite(region, rng) {
  if (region.stormChanged) return null;
  region.stormChanged = true;
  const g = region.grid, notes = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (g[y][x] === "*") { g[y][x] = "."; notes.push("the campfire is drowned in snow"); }
    if (g[y][x] === "~" && rng.chance(0.4)) g[y][x] = ":"; // ice cracks to scree
    if (g[y][x] === "." && region.def.alt >= 3 && rng.chance(0.10)) g[y][x] = "%";
  }
  if (region.bridge) { // the plank bridge is gone; a frozen ford opens south
    g[region.bridge.y][region.bridge.x] = " ";
    const fy = MH - 4;
    g[fy][region.bridge.x] = "~"; g[fy][region.bridge.x - 1] = "~"; g[fy][region.bridge.x + 1] = "~";
    notes.push("the plank bridge has fallen — a frozen ford (~) crosses far south, and it is slippery");
  }
  if (region.def.biome === "scree") notes.push("an avalanche has buried the old line in fresh scree and snowdrifts (%)");
  if (region.def.biome === "hollow") notes.push("the pack is hungry now and hunts the path itself");
  if (region.def.alt >= 4) notes.push("storm wraiths ride the wind here");
  const taken = new Set(region.enemies.map((e) => key(e.x, e.y)));
  const extra = region.def.alt >= 4 ? ["wraith"] : region.def.biome === "hollow" ? ["wolf", "wolf"] : [];
  for (const kind of extra) { const p = freeTile(rng, g, taken); region.enemies.push(spawnEnemy(kind, p.x, p.y)); }
  return notes.length ? [...new Set(notes)] : ["snow has redrawn every path"];
}
