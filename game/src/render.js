// render.js — drawing the pass in coloured ASCII and the panel that makes
// the quest, the clue, the gear and the tactical choice legible at a glance.
"use strict";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const params = new URLSearchParams(location.search);
let titleSeed = params.get("seed") || String(Math.floor(Math.random() * 90000) + 10000);

const TILE_CLS = { "#": "c-wall", "T": "c-tree", "^": "c-high", ":": "c-scree", "~": "c-ice",
  "=": "c-bridge", "*": "c-fire", "O": "c-rock", "C": "c-rock", "X": "c-quest",
  "%": "c-snow", ">": "c-gate", "<": "c-gate", ".": "c-floor", " ": "c-floor" };
function cellHtml(r, x, y) {
  const p = S.player;
  if (x === p.x && y === p.y) {
    const danger = r.enemies.some((e) => e.hp > 0 && e.pounceTo && e.pounceTo[0] === x && e.pounceTo[1] === y);
    return '<span class="' + (danger ? "c-player-danger" : "c-player") + '">@</span>';
  }
  const foe = enemyAt(r, x, y);
  const dark = r.def.biome === "shrine" && !has("lantern") && dist(x, y, p.x, p.y) > 5;
  if (dark && !r.explored.has(key(x, y))) return '<span class="c-dim"> </span>';
  if (foe && !dark) return '<span class="' + ENEMIES[foe.kind].cls + '">' + ENEMIES[foe.kind].glyph + "</span>";
  if (r.enemies.some((e) => e.hp > 0 && e.pounceTo && e.pounceTo[0] === x && e.pounceTo[1] === y))
    return '<span class="c-danger">!</span>';
  if (fireAt(r, x, y)) return '<span class="c-fire">F</span>';
  const item = r.items.find((i) => i.x === x && i.y === y);
  if (item && !dark) {
    if (item.kind === "gear") return '<span class="c-gear">' + GEAR[item.gear].glyph + "</span>";
    if (item.kind === "cairn") return '<span class="c-gate">?</span>';
    if (item.kind === "relic") return '<span class="c-quest">*</span>';
    return '<span class="c-gear">' + (item.kind === "ration" ? "!" : "o") + "</span>";
  }
  const t = tileAt(r, x, y);
  const dim = dark ? " c-dim" : "";
  return '<span class="' + (TILE_CLS[t] || "c-floor") + dim + '">' + esc(t === " " ? " " : t) + "</span>";
}
function bar(v, max, cls) {
  const n = Math.max(0, Math.round(10 * v / max));
  return '<span class="bar ' + cls + '">' + "█".repeat(n) + "░".repeat(10 - n) + "</span> " + v + "/" + max;
}
function render() {
  const overlay = $("overlay");
  if (!S) { renderTitle(); return; }
  const r = region(), p = S.player, q = QUESTS[S.questKind];
  let map = "";
  for (let y = 0; y < MH; y++) { for (let x = 0; x < MW; x++) map += cellHtml(r, x, y); map += "\n"; }
  $("map").innerHTML = map;
  const gearLine = p.gear.length
    ? p.gear.map((g) => GEAR[g].glyph + " " + GEAR[g].name).join(" · ")
    : "(empty)";
  $("status").innerHTML =
    "<b>Seed " + esc(S.seed) + "</b> · Turn " + S.turn +
    "<br><b>Region " + (S.region + 1) + " of 9 — " + esc(r.def.name) + "</b> (altitude " + r.def.alt + ")" +
    (S.returning ? '<br><span class="storm">⛈ THE STORM: the pass is changed — get home to Region 1</span>' : "") +
    '<br><span class="quest">Quest: ' + esc(q.title) + "</span> — " + esc(objective()) +
    '<br><span class="clue">' + (S.clueKnown ? esc(q.clue) : "True clue: carved on the cairn (?) in Cairn Meadow, Region 2.") + "</span>" +
    "<br>Health " + bar(p.hp, p.maxHp, "hp") + " Warmth " + bar(p.warmth, p.maxWarmth, "warm") +
    "<br>Stamina " + bar(p.stam, p.maxStam, "stam") + " · Rations " + p.rations + " · Stones " + p.stones +
    '<br><span class="gear">Pack ' + p.gear.length + "/" + PACK_SLOTS + ": " + esc(gearLine) + "</span>";
  const enc = encounterInfo();
  $("encounter").innerHTML = enc
    ? "<h3>⚔ ENCOUNTER — read the intent, choose the ground</h3>" +
      enc.foes.map((e) => '<div><span class="' + ENEMIES[e.kind].cls + '">' + ENEMIES[e.kind].glyph + "</span> " +
        esc(ENEMIES[e.kind].name) + " " + e.hp + "/" + e.maxHp + 'hp — <span class="intent">' +
        esc(e.intent || ENEMIES[e.kind].behaviour) + "</span></div>").join("") +
      enc.choices.map((c) => '<div class="choice">▸ <b>' + esc(c[0]) + "</b> — " + esc(c[1]) + "</div>").join("")
    : "<h3>The pass is quiet here</h3><div class=\"choice\">Legend: <b>@</b> you · <b>^</b> high ground (+1 dmg) · <b>:</b> scree · <b>~</b> ice (slides) · <b>=</b> bridge chokepoint · <b>O</b> boulder (shove it) · <b>*</b> fire · <b>C</b> cliff (rope) · <b>%</b> snowdrift (pick) · <b>X</b> curse ward (salt) · <b>&gt;&lt;</b> path gate</div>";
  $("log").innerHTML = S.log.slice(-7).map((l) => "<div>" + esc(l) + "</div>").join("");
  $("keys").innerHTML = "<b>Move</b> arrows/WASD/hjklyubn (bump to fight) · <b>S</b> brace · <b>f</b>+dir shove · <b>t</b> throw stone · <b>O</b> oil · <b>B</b> bell · <b>e</b> eat · <b>g</b> take/read · <b>&gt;</b> travel at gate · <b>.</b> wait · <b>M</b> pass map · <b>?</b> help";
  if (S.mode === "play") { overlay.hidden = true; overlay.innerHTML = ""; }
  else renderOverlay();
}
function passMap() {
  const site = QUESTS[S.questKind].site;
  const cell = (i) => {
    const mark = i === S.region ? " @YOU" : i === site && !S.questDone ? " ★QUEST" : "";
    return (i + 1) + " " + REGIONS[i].name + mark;
  };
  return "<pre>" +
    "  " + cell(0) + "\n" +
    "    |\n" +
    "  " + cell(1) + "  (true clue ?)\n" +
    "    |\n" +
    "  " + cell(2) + "\n" +
    "   / \\\n" +
    "  " + cell(3) + "   " + cell(4) + "\n" +
    "   \\ /\n" +
    "  " + cell(5) + "  (herd bell)\n" +
    "    |\n" +
    "  " + cell(6) + "\n" +
    "   / \\\n" +
    "  " + cell(7) + " — " + cell(8) + "\n" +
    "</pre><p>Two forks: Wolf Hollow (4, pack tactics, boar spear) or the Frozen Tarn (5, sliding ice, crampons) — both rejoin at Cliff Gallery (6), where the herd bell waits. Gear is scattered so each fork is worth it, and your pack holds only " + PACK_SLOTS + ".</p>";
}
function renderOverlay() {
  const overlay = $("overlay"); overlay.hidden = false;
  const q = QUESTS[S.questKind], p = S.player;
  if (S.mode === "map") {
    overlay.innerHTML = "<h2>THE PASS — nine connected regions</h2>" + passMap() +
      '<p class="big">Quest: ' + esc(q.title) + "</p><p>" + esc(objective()) + "</p>" +
      '<p class="clue">' + esc(S.clueKnown ? q.clue : "True clue: the cairn (?) in Region 2. It does not lie.") + "</p>" +
      "<p>Seed " + esc(S.seed) + " · Pack " + p.gear.length + "/" + PACK_SLOTS + ": " +
      esc(p.gear.map((g) => GEAR[g].name).join(", ") || "empty") + "</p><p>Press M or Esc to return.</p>";
  } else if (S.mode === "help") {
    overlay.innerHTML = "<h2>HOW TO CLIMB</h2><table>" +
      [["Move / fight", "arrows, WASD or hjklyubn — bump a beast to strike it"],
       ["S — brace", "negate (shield) or halve the next blow, and counter"],
       ["f + direction — shove", "push a beast into scree, ice, fire or off a bridge; or roll a boulder O"],
       ["t — throw stone", "3-4 damage at 5 tiles; trees block the line"],
       ["O — oil flask", "3x3 fire for 3 turns; beasts will not cross it"],
       ["B — herd bell", "beasts shy; cracks the Ashen Beast's nerve once wounded"],
       ["e / g / > / .", "eat a ration · take or read · travel at a gate · wait"],
       ["M / ?", "pass map · this help"],
      ].map((r) => "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>").join("") + "</table>" +
      "<p>Ordinary encounters are the game: wolves flank (+2 when a packmate is beside you), leopards telegraph a pounce (!), bandits keep throwing range, sentinels are armoured from the front, wraiths drain warmth through rock, marmots steal rations and run. Answer with ground (^ : ~ =), gear, and timing.</p>" +
      "<p>Warmth drains at altitude and in the storm; fires (*) and food restore it. Finish the quest and the storm rewrites the pass for the way home. Death ends the run.</p><p>Press ? or Esc to return.</p>";
  } else if (S.mode === "swap") {
    overlay.innerHTML = "<h2>PACK FULL — " + PACK_SLOTS + "/" + PACK_SLOTS + "</h2>" +
      '<p class="big">Take the ' + esc(GEAR[S.swapItem.gear].name) + " — " + esc(GEAR[S.swapItem.gear].use) + "?</p>" +
      p.gear.map((g, i) => "<p>[" + (i + 1) + "] drop the " + esc(GEAR[g].name) + " (" + esc(GEAR[g].use) + ")</p>").join("") +
      "<p>[Esc] leave it and keep your pack. What you carry shapes what you can survive.</p>";
  } else if (S.mode === "dead" || S.mode === "won") {
    const won = S.mode === "won";
    overlay.innerHTML = "<h2>" + (won ? "🏔 YOU CAME DOWN ALIVE" : "† THE MOUNTAIN KEEPS YOU") + "</h2>" +
      '<p class="big">' + (won
        ? "Quest complete, storm crossed, home. The pass changed behind you and you read it anyway."
        : "Death ends the run. Cause: " + esc(S.cause || "the mountain") + ".") + "</p>" +
      "<table>" +
      [["Seed", S.seed], ["Quest", q.title + (S.questDone ? " — DONE" : " — unfinished")],
       ["Outcome", won ? "returned home alive" : "died in Region " + (S.region + 1) + ", " + REGIONS[S.region].name],
       ["Turns", S.turn], ["Regions seen", S.stats.regionsSeen.size + " of 9 (deepest: Region " + S.stats.deepest + ")"],
       ["Beasts felled", S.stats.kills],
       ["Pack at the end", p.gear.map((g) => GEAR[g].name).join(", ") || "empty"],
      ].map((r) => "<tr><td>" + r[0] + "</td><td>" + esc(r[1]) + "</td></tr>").join("") + "</table>" +
      "<p>Same seed, same mountain, same one quest — try the other fork, carry different gear.</p>" +
      "<p><b>[R]</b> new run, new seed · <b>[Enter]</b> title</p>" +
      "<p>Credits: all ASCII art, text and code original to this entry; no external assets or libraries.</p>";
  }
}
function renderTitle() {
  const overlay = $("overlay"); overlay.hidden = false;
  $("map").innerHTML = '<span class="c-wall">' + "        /\\          /\\      /\\\n       /  \\   /\\   /  \\    /  \\\n      /    \\ /  \\ /    \\  /    \\\n  ___/______/____\\/______\\/______\\___\n        @  the trailhead pines\n" + "</span>";
  $("status").innerHTML = "<b>Seed " + esc(titleSeed) + "</b> — one seed, one quest: recover a relic, break a curse, or drive out a beast. A true clue waits in Region 2.";
  $("encounter").innerHTML = "<h3>Choose your starting gear (pack holds " + PACK_SLOTS + " of 8 in the pass)</h3>" +
    '<div class="choice">▸ <b>[1] climbing rope</b> — climb cliff faces C, skip the long way</div>' +
    '<div class="choice">▸ <b>[2] crampons</b> — stand firm on the Frozen Tarn ice</div>' +
    '<div class="choice">▸ <b>[3] storm lantern</b> — wraiths turn solid; see in the shrine dark</div>';
  $("log").innerHTML = "<div>Nine connected regions. Gear gates danger. Finish the quest and the storm rewrites the pass for the way home.</div><div>Death ends the run, and the run reports its outcome.</div>";
  $("keys").innerHTML = "<b>1/2/3</b> start with that gear · <b>R</b> new seed · <b>?</b> help after starting";
  overlay.innerHTML = "<h2>WHEN THE MOUNTAIN CALLS</h2>" +
    '<p class="big">An original ASCII roguelike. You are @. The pass has nine regions and one quest.</p>' +
    "<p>Ordinary encounters are won by ground and gear: break the wolf ring, step off the leopard's !, shove beasts into scree, ice and fire, brace behind a shield, hold the bridge.</p>" +
    "<p>Seed <b>" + esc(titleSeed) + "</b> · Press <b>1</b>, <b>2</b> or <b>3</b> to choose starting gear and climb. <b>R</b> for a new seed.</p>" +
    "<p>Credits: all ASCII art, text and code original to this entry; no external assets or libraries.</p>";
}
// ---------- input ----------
document.addEventListener("keydown", (ev) => {
  const k = ev.key;
  if (!S) {
    if (k === "1") newGame(titleSeed, "rope");
    else if (k === "2") newGame(titleSeed, "crampons");
    else if (k === "3") newGame(titleSeed, "lantern");
    else if (k.toLowerCase() === "r") titleSeed = String(Math.floor(Math.random() * 90000) + 10000);
    else return;
    render(); return;
  }
  if (S.mode === "dead" || S.mode === "won") {
    if (k.toLowerCase() === "r") { titleSeed = String(Math.floor(Math.random() * 90000) + 10000); newGame(titleSeed, "rope"); }
    else if (k === "Enter") S = null;
    else return;
    render(); return;
  }
  if (S.mode === "swap") {
    if (k === "Escape") swapGear(-1);
    else if (["1", "2", "3", "4"].includes(k)) swapGear(Number(k) - 1);
    else return;
    render(); return;
  }
  if (k === "Escape" || (k.toLowerCase() === "m" && S.mode === "map") || (k === "?" && S.mode === "help")) {
    S.mode = "play"; render(); return;
  }
  if (S.mode !== "play") return;
  const lk = k.toLowerCase();
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
                   a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  if (k === "?") S.mode = "help";
  else if (lk === "m") S.mode = "map";
  else if (DIRS[lk] && !(lk === "b" && ev.shiftKey)) act("move", ...DIRS[lk]);
  else if (arrows[k]) act("move", ...arrows[k]);
  else if (k === "S") act("brace");
  else if (lk === "f") act("shove");
  else if (lk === "t") act("throw");
  else if (k === "O") act("oil");
  else if (k === "B") act("bell");
  else if (lk === "e") act("eat");
  else if (lk === "g") act("pickup");
  else if (k === ">" || k === "Enter") act("travel");
  else if (k === ".") act("wait");
  else return;
  ev.preventDefault(); render();
});
// ---------- staged screenshots (real game states, ?shot=...) ----------
function stage(shot) {
  const seed = params.get("seed") || "7";
  if (shot === "cover") { // an ordinary encounter, mid-choice, in Wolf Hollow
    newGame(seed, "shield");
    S.region = 3; S.stats.regionsSeen = new Set([0, 1, 2, 3]); S.stats.deepest = 4;
    S.clueKnown = true; S.turn = 87;
    const r = region(); r.enemies = []; r.items = [];
    const p = S.player; p.x = 16; p.y = 8; p.hp = 13; p.warmth = 14; p.stam = 5;
    p.rations = 2; p.stones = 3; p.gear = ["shield", "spear", "oil", "cloak"];
    for (let y = 5; y <= 11; y++) for (let x = 11; x <= 23; x++) r.grid[y][x] = ".";
    r.grid[8][16] = "^"; r.grid[9][17] = ":"; r.grid[9][18] = ":"; r.grid[7][15] = "T";
    r.grid[6][19] = "O"; r.grid[10][13] = "*"; r.grid[5][21] = "^"; r.grid[11][20] = ":";
    const w1 = spawnEnemy("wolf", 17, 8), w2 = spawnEnemy("wolf", 15, 9), leo = spawnEnemy("leopard", 20, 6);
    w1.awake = w2.awake = leo.awake = true;
    w1.intent = "lunging — its packmate beside you means +2 damage: break the ring!";
    w2.intent = "holding you for the pack (+2 flank bonus)";
    leo.pounceTo = [16, 8]; leo.intent = "CROUCHED — pounce lands on you (red @) next turn. Step aside!";
    r.enemies = [w1, w2, leo];
    S.log = ["Region 4 of 9 — Wolf Hollow. The pack found you first.",
      "You hold the high ground ^. The leopard crouches east — its pounce lands where you stand (!).",
      "Shove the east wolf into the scree :, brace behind the shield, burn the oil, or step off the red @ — choose."];
  } else if (shot === "quest") { // the nine regions, quest, true clue, gear
    newGame(seed, "rope");
    S.region = 1; S.clueKnown = true; S.turn = 31;
    S.player.gear = ["rope", "salt", "cloak"]; S.player.x = 10; S.player.y = 8;
    S.stats.regionsSeen = new Set([0, 1]); S.mode = "map";
    S.log = ["You read the cairn. The clue is true; it always is."];
  } else if (shot === "return") { // the storm-changed pass on the way home
    newGame(seed, "rope");
    S.region = 5; S.turn = 214; S.clueKnown = true;
    S.stats.regionsSeen = new Set([0, 1, 2, 3, 5, 6, 7]); S.stats.deepest = 8;
    const p = S.player; p.x = 14; p.y = 11; p.hp = 9; p.warmth = 8; p.rations = 1; p.stones = 2;
    p.gear = ["rope", "pick", "cloak", "bell"];
    completeQuest("Quest done. Now get home.");
    const r = region();
    const wr = spawnEnemy("wraith", 20, 6); wr.awake = true; wr.intent = "drifting through rock toward you — it drains warmth";
    const wf = spawnEnemy("wolf", 11, 12); wf.awake = true; wf.intent = "hunting the path itself now";
    r.enemies.push(wr, wf);
    S.log = ["★ QUEST DONE — the storm wakes. Fires drowned, drifts across the old paths.",
      "Region 6, Cliff Gallery: the plank bridge has fallen. A frozen ford (~) crosses far south — slippery, and the wolf knows it.",
      "Snowdrifts (%) block the old line; your ice pick hacks through. Wraiths ride the wind. Get home to Region 1."];
  } else if (shot === "end") { // death ends the run, outcome reported
    newGame(seed, "lantern");
    S.region = 6; S.turn = 176; S.clueKnown = true;
    S.stats.regionsSeen = new Set([0, 1, 2, 4, 5, 6]); S.stats.deepest = 7; S.stats.kills = 6;
    S.player.gear = ["lantern", "crampons", "salt", "shield"];
    S.player.hp = 0; S.mode = "dead"; S.cause = "the leopard's pounce, taken standing still on the Wind Col";
    S.log = ["The leopard's pounce lands square on you.", "You fall. The mountain keeps what it catches."];
  }
}
const shot = params.get("shot");
if (shot && shot !== "start") stage(shot);
render();
window.MOUNTAIN = { get state() { return S; }, act, newGame, render, stage };
