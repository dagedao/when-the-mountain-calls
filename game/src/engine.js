// engine.js — turns, tactics and consequences. The heart of the game:
// ordinary encounters are won by position and gear, not by bigger numbers.
// High ground, scree, ice, chokepoints, boulders, fire, a braced shield,
// a shove at the right moment — every beast telegraphs what it will do.
"use strict";
const DIRS = { h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1], y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1] };
let S = null; // the one run state

function newGame(seed, startGear) {
  const world = buildWorld(seed);
  S = {
    world, seed: String(seed), questKind: world.questKind,
    mode: "play", region: 0, turn: 0, log: [], cause: "",
    player: { x: 3, y: 8, hp: 16, maxHp: 16, warmth: 20, maxWarmth: 20,
              stam: 6, maxStam: 6, rations: 2, stones: 3,
              gear: startGear ? [startGear] : [], braced: false, fear: 0 },
    questDone: false, returning: false, clueKnown: false,
    pending: null, swapItem: null, fires: {}, stats: { kills: 0, regionsSeen: new Set([0]), deepest: 1 },
    rng: makeRng(seed + ":play"),
  };
  const q = QUESTS[S.questKind];
  say("The mountain calls. Quest: " + q.title + ".");
  say(q.goal);
  say("A true clue is carved on a cairn in Cairn Meadow (Region 2). Find it; it does not lie.");
  if (startGear) say("You shoulder your " + GEAR[startGear].name + ". Pack: " + S.player.gear.length + "/" + PACK_SLOTS + " slots.");
  markExplored();
  return S;
}
function region() { return S.world.regions[S.region]; }
function say(msg) { S.log.push(msg); if (S.log.length > 40) S.log.shift(); }
function has(gear) { return S.player.gear.includes(gear); }
function tileAt(r, x, y) { return inMap(x, y) ? r.grid[y][x] : "#"; }
function enemyAt(r, x, y) { return r.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y); }
function dist(ax, ay, bx, by) { return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); }
function markExplored() {
  const r = region(), rad = has("lantern") || r.def.biome !== "shrine" ? 9 : 5;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++)
    if (dist(x, y, S.player.x, S.player.y) <= rad) r.explored.add(key(x, y));
}
function passable(r, x, y, who) {
  const t = tileAt(r, x, y);
  if (who === "wraith") return t !== " ";
  if ("#T OX%".includes(t)) return false;
  if (t === "C") return who === "player" && has("rope");
  return true;
}
function los(r, ax, ay, bx, by) { // trees and rock block stones and sight
  let x = ax, y = ay; const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
  for (let i = 0; i < 12 && (x !== bx || y !== by); i++) {
    x += dx; if (x !== bx || y !== by) { if ("#T".includes(tileAt(r, x, y))) return false; }
    if (y !== by) { y += dy; if ((x !== bx || y !== by) && "#T".includes(tileAt(r, x, y))) return false; }
  }
  return true;
}

// ---------- player actions (each costs a turn unless noted) ----------
function act(action, dx, dy) {
  if (!S || S.mode !== "play") return;
  const p = S.player;
  if (S.pending === "shove") { S.pending = null; if (dx !== undefined) return doShove(dx, dy); return; }
  switch (action) {
    case "move": return doMove(dx, dy);
    case "wait": say("You wait, watching the pass breathe."); return endTurn();
    case "brace":
      if (p.stam < 2) return say("Too winded to brace (needs 2 stamina).");
      p.stam -= 2; p.braced = true;
      say(has("shield") ? "You brace behind the oak shield: the next blow breaks on it, and you counter."
                        : "You brace: the next blow is halved, and you counter.");
      return endTurn();
    case "shove": S.pending = "shove"; say("Shove which way? (h j k l y u b n) — into scree, ice, fire or a drop, ideally."); return;
    case "throw": return doThrow();
    case "oil": return doOil();
    case "bell": return doBell();
    case "eat":
      if (p.rations < 1) return say("No rations left. The marmots send their regards.");
      p.rations--; p.hp = Math.min(p.maxHp, p.hp + 5); p.warmth = Math.min(p.maxWarmth, p.warmth + 4);
      say("You eat. +5 health, +4 warmth."); return endTurn();
    case "pickup": return doPickup();
    case "travel": return doTravel();
  }
}
function doMove(dx, dy) {
  const r = region(), p = S.player, nx = p.x + dx, ny = p.y + dy;
  const foe = enemyAt(r, nx, ny);
  if (foe) return playerAttack(foe);
  if (has("spear")) { // strike at spear's length instead of stepping in
    const far = enemyAt(r, p.x + dx * 2, p.y + dy * 2);
    if (far && passable(r, nx, ny, "player")) { say("Spear's length: you strike without stepping into reach."); return playerAttack(far, true); }
  }
  const t = tileAt(r, nx, ny);
  if (t === "O") return shoveBoulder(nx, ny, dx, dy);
  if (t === "%") {
    if (has("pick")) { r.grid[ny][nx] = ":"; say("You hack through the snowdrift with the ice pick."); return endTurn(); }
    return say("A snowdrift blocks the way. An ice pick would hack through; otherwise go around.");
  }
  if (t === "X") return touchWard(nx, ny);
  if (t === "C" && !has("rope")) return say("A cliff face. With a climbing rope you could go straight up; without one, find the long way.");
  if (!passable(r, nx, ny, "player")) return say(t === " " ? "A chasm. Mind the drop — or use it: shove something in." : "Blocked by " + (TILE_INFO[t] || "rock") + ".");
  p.x = nx; p.y = ny; p.braced = false;
  if (t === "C") { p.stam = Math.max(0, p.stam - 2); say("You climb the cliff face on your rope (-2 stamina). The gear earns its pack slot."); }
  if (t === "~" && !has("crampons")) slide(dx, dy);
  else if (t === "~") say("Crampons bite the ice. You stand firm where others slide.");
  const item = r.items.find((i) => i.x === p.x && i.y === p.y);
  if (item) say(describeItem(item) + "  [g] take");
  if ("><".includes(t)) { const g = r.gates.find((g) => g.x === p.x && g.y === p.y);
    if (g) say("Path gate to Region " + (g.to + 1) + " — " + REGIONS[g.to].name + " (" + g.label + "). Press > to travel."); }
  endTurn();
}
function slide(dx, dy) {
  const r = region(), p = S.player; let slid = 0;
  while (tileAt(r, p.x, p.y) === "~") {
    const nx = p.x + dx, ny = p.y + dy;
    if (!passable(r, nx, ny, "player") || enemyAt(r, nx, ny)) break;
    p.x = nx; p.y = ny; slid++;
    if (tileAt(r, p.x, p.y) !== "~") break;
  }
  if (slid) say("The ice takes you — you slide " + slid + " tiles. (Crampons would have held.)");
}
function describeItem(item) {
  if (item.kind === "gear") return "Gear: " + GEAR[item.gear].name + " (" + GEAR[item.gear].glyph + ") — " + GEAR[item.gear].use + ".";
  if (item.kind === "cairn") return "A cairn carved with a true clue.";
  if (item.kind === "relic") return "The Sun Relic, warm as a held coal.";
  if (item.kind === "ration") return "A trail ration.";
  return "A handful of throwing stones.";
}
function playerAttack(foe, spearReach) {
  const r = region(), p = S.player;
  const high = tileAt(r, p.x, p.y) === "^", foeHigh = tileAt(r, foe.x, foe.y) === "^";
  let dmg = S.rng.int(2, 4) + (high ? 1 : 0) - (foeHigh ? 1 : 0);
  let note = "";
  if (foe.kind === "sentinel") {
    const fromFront = Math.sign(p.x - foe.x) === foe.facing.x && Math.sign(p.y - foe.y) === foe.facing.y;
    if (fromFront) { dmg = 1; note = " Its stone face turns the blow — strike its back!"; }
    else note = " You strike the sentinel's unguarded back!";
  }
  if (foe.kind === "wraith" && !has("lantern")) { dmg = Math.max(1, dmg >> 1); note = " Steel passes half-through it — a lantern would make it solid."; }
  if (foe.kind === "wraith" && has("lantern")) note = " Lantern-light makes the wraith solid, and it screams.";
  hurtEnemy(foe, dmg, "You hit the " + ENEMIES[foe.kind].name + " for " + dmg + "." + note);
  p.braced = false;
  endTurn();
}
function hurtEnemy(foe, dmg, msg) {
  foe.awake = true;
  if (foe.kind === "beast" && foe.hp - dmg < 1) {
    foe.hp = 1;
    say(msg + " The Ashen Beast will not die to steel — wound it, then ring the herd bell (B) to drive it out.");
    return;
  }
  foe.hp -= dmg; say(msg);
  if (foe.hp <= 0) {
    S.stats.kills++;
    say("The " + ENEMIES[foe.kind].name + " falls. The pass is quieter, for now.");
    if (foe.kind === "marmot" && foe.stolen) { S.player.rations++; say("You recover your stolen ration."); }
  }
}
function doShove(dx, dy) {
  const r = region(), p = S.player;
  if (p.stam < 1) return say("Too winded to shove.");
  const foe = enemyAt(r, p.x + dx, p.y + dy);
  if (foe) {
    p.stam -= 1;
    const tx = foe.x + dx, ty = foe.y + dy, t = tileAt(r, tx, ty);
    if (t === " " || t === "=" && tileAt(r, tx + dx, ty + dy) === " ") {
      foe.hp = 0; S.stats.kills++; say("You shove the " + ENEMIES[foe.kind].name + " off the edge. The mountain does the rest.");
    } else if (passable(r, tx, ty, foe.kind) && !enemyAt(r, tx, ty)) {
      foe.x = tx; foe.y = ty;
      let extra = "";
      if (t === ":") { hurtEnemy(foe, 3, ""); extra = " It tumbles in the scree (-3)."; }
      if (t === "~") { let sx = tx, sy = ty; while (tileAt(r, sx + dx, sy + dy) === "~" && passable(r, sx + dx, sy + dy, foe.kind)) { sx += dx; sy += dy; }
        foe.x = sx; foe.y = sy; extra = " It skids across the ice, far from you."; }
      if (fireAt(r, tx, ty)) { hurtEnemy(foe, 4, ""); extra = " Into the fire (-4)!"; }
      say("You shove the " + ENEMIES[foe.kind].name + " back." + extra);
      foe.winded = Math.max(foe.winded, 1);
    } else { hurtEnemy(foe, 2, "You slam the " + ENEMIES[foe.kind].name + " into the rock (-2)."); }
    return endTurn();
  }
  if (tileAt(r, p.x + dx, p.y + dy) === "O") return shoveBoulder(p.x + dx, p.y + dy, dx, dy);
  say("Nothing there to shove. Shove a beast, or a boulder (O).");
}
function shoveBoulder(x, y, dx, dy) {
  const r = region(); let bx = x, by = y, crushed = [];
  r.grid[y][x] = ".";
  while (true) {
    const nx = bx + dx, ny = by + dy, t = tileAt(r, nx, ny);
    const foe = enemyAt(r, nx, ny);
    if (foe) { crushed.push(foe); bx = nx; by = ny; continue; }
    if (t === " " ) { bx = nx; by = ny; break; } // into the chasm
    if (!passable(r, nx, ny, "wolf") || t === "O") break;
    bx = nx; by = ny;
    if (t === "~" || t === ":") continue;
    if (Math.abs(bx - x) + Math.abs(by - y) >= 6) break;
  }
  if (tileAt(r, bx, by) !== " ") r.grid[by][bx] = "O";
  for (const foe of crushed) hurtEnemy(foe, 8, "The boulder crushes the " + ENEMIES[foe.kind].name + " (-8)!");
  say(crushed.length ? "The boulder rolls through, and the hollow echoes." : "The boulder rumbles away and settles. A wall where you want one.");
  endTurn();
}
function nearestFoe(maxD) {
  const r = region(), p = S.player;
  return r.enemies.filter((e) => e.hp > 0 && dist(e.x, e.y, p.x, p.y) <= maxD && los(r, p.x, p.y, e.x, e.y))
    .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
}
function doThrow() {
  const p = S.player;
  if (p.stones < 1) return say("No throwing stones. Scree slopes are full of them.");
  const foe = nearestFoe(5);
  if (!foe) return say("No beast in stone's reach (5 tiles, clear line).");
  p.stones--;
  const high = tileAt(region(), p.x, p.y) === "^";
  hurtEnemy(foe, high ? 4 : 3, "Your stone cracks the " + ENEMIES[foe.kind].name + (high ? " from the high ground" : "") + " (-" + (high ? 4 : 3) + ").");
  endTurn();
}
function doOil() {
  const p = S.player;
  if (!has("oil")) return say("No oil flask in your pack.");
  const foe = nearestFoe(4);
  if (!foe) return say("No beast close enough to burn (4 tiles). Save the flask.");
  p.gear = p.gear.filter((g) => g !== "oil");
  const list = S.fires[S.region] = S.fires[S.region] || [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
    list.push({ x: foe.x + dx, y: foe.y + dy, ttl: 3 });
  say("The oil flask bursts — a sheet of fire. Beasts will not cross it willingly. Mind you don't either.");
  endTurn();
}
function doBell() {
  const p = S.player, r = region();
  if (!has("bell")) return say("You have no herd bell. (The clue mentioned one, for a beast.)");
  let moved = 0;
  for (const e of r.enemies) {
    if (e.hp <= 0 || dist(e.x, e.y, p.x, p.y) > 6) continue;
    if (e.kind === "beast") {
      if (e.hp <= e.maxHp / 2) { e.nerve--; say("The bell's note rolls over the shrine. The Ashen Beast's nerve cracks (" + e.nerve + " left)."); }
      else say("The beast shakes off the bell — wound it first, below half strength.");
      moved++;
    } else if (["wolf", "leopard", "marmot"].includes(e.kind)) { e.fear = 2; moved++; }
  }
  say(moved ? "Beasts shy from the bell for 2 turns." : "The bell rings over empty stone.");
  endTurn();
}
function fireAt(r, x, y) { return (S.fires[r.idx] || []).some((f) => f.x === x && f.y === y && f.ttl > 0); }
function touchWard(x, y) {
  const r = region();
  const isQuestStone = S.questKind === "curse" && r.questSite && r.questSite.x === x && r.questSite.y === y;
  if (has("salt")) {
    r.grid[y][x] = ".";
    say("Salt hisses on the ward and unmakes it, safely. Gear, earning its slot again.");
    if (isQuestStone) completeQuest("The curse stone cracks, and the wind over the summit changes key.");
  } else {
    r.grid[y][x] = ".";
    hurtPlayer(5, "The ward bites as it breaks");
    if (isQuestStone && S.mode === "play") completeQuest("Bleeding, you break the curse stone with bare hands. It is done.");
    else if (S.mode === "play") say("Broken — at a price. Salt would have done it safely.");
  }
  if (S.mode === "play") endTurn();
}
function doPickup() {
  const r = region(), p = S.player;
  const i = r.items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (i < 0) return say("Nothing here to take.");
  const item = r.items[i];
  if (item.kind === "cairn") { S.clueKnown = true; say(QUESTS[S.questKind].clue); return; }
  if (item.kind === "ration") { p.rations++; r.items.splice(i, 1); say("Ration taken (" + p.rations + ")."); return endTurn(); }
  if (item.kind === "stones") { p.stones += 3; r.items.splice(i, 1); say("Stones taken (" + p.stones + ")."); return endTurn(); }
  if (item.kind === "relic") {
    r.items.splice(i, 1);
    if (!has("salt")) hurtPlayer(4, "The relic's salt ward bites");
    if (S.mode === "play") { completeQuest("The Sun Relic is yours, warm against your ribs."); endTurn(); }
    return;
  }
  if (item.kind === "gear") {
    if (p.gear.length >= PACK_SLOTS) {
      S.swapItem = item; S.mode = "swap";
      say("Pack full (" + PACK_SLOTS + "/" + PACK_SLOTS + "). Swap the " + GEAR[item.gear].name + " for something, or leave it.");
      return;
    }
    p.gear.push(item.gear); r.items.splice(i, 1);
    say("Taken: " + GEAR[item.gear].name + " — " + GEAR[item.gear].use + ". Pack " + p.gear.length + "/" + PACK_SLOTS + ".");
    return endTurn();
  }
}
function swapGear(slot) { // slot -1 keeps the pack as it is
  const r = region(), p = S.player, item = S.swapItem;
  S.mode = "play"; S.swapItem = null;
  if (slot < 0 || !item) { say("You leave the " + GEAR[item.gear].name + ". The pack stays as it is — a choice, too."); return; }
  const dropped = p.gear[slot];
  p.gear[slot] = item.gear;
  const i = r.items.indexOf(item); if (i >= 0) r.items.splice(i, 1);
  r.items.push({ kind: "gear", gear: dropped, x: p.x, y: p.y });
  say("Swapped: dropped the " + GEAR[dropped].name + ", took the " + GEAR[item.gear].name + ".");
  endTurn();
}
function doTravel() {
  const r = region(), p = S.player;
  const g = r.gates.find((g) => g.x === p.x && g.y === p.y);
  if (!g) return say("Stand on a path gate (> or <) and press > to travel.");
  const from = S.region;
  S.region = g.to; S.stats.regionsSeen.add(g.to);
  S.stats.deepest = Math.max(S.stats.deepest, g.to + 1);
  const dest = region();
  const back = dest.gates.find((dg) => dg.to === from) || dest.gates[0];
  p.x = back.x; p.y = back.y;
  // step one tile into the new region so the gate is behind you
  const inward = back.x <= 1 ? [1, 0] : back.x >= MW - 2 ? [-1, 0] : [0, 1];
  if (passable(dest, p.x + inward[0], p.y + inward[1], "player") && !enemyAt(dest, p.x + inward[0], p.y + inward[1])) {
    p.x += inward[0]; p.y += inward[1];
  }
  say("Region " + (g.to + 1) + " of 9 — " + REGIONS[g.to].name + (S.returning ? " (the storm has been here)" : "") + ".");
  if (S.returning && g.to === 0) return winRun();
  endTurn();
}
function completeQuest(msg) {
  if (S.questDone) return;
  S.questDone = true; S.returning = true;
  say(msg);
  say("★ QUEST DONE — now get home. But the mountain has woken: a storm is rewriting the pass behind you.");
  say("Return to Region 1, Trailhead Pines. Fires drowned, bridges fallen, drifts across the old paths, wraiths on the wind. The way back is not the way up.");
  const rng = makeRng(S.seed + ":storm");
  for (const r of S.world.regions) stormRewrite(r, rng);
}
function hurtPlayer(dmg, what) {
  const p = S.player;
  if (p.braced && dmg > 0) {
    if (has("shield")) { say(what + " — and breaks harmlessly on your braced shield."); dmg = 0; }
    else { dmg = Math.ceil(dmg / 2); say(what + " — halved by your brace."); }
    const foe = nearestFoe(1);
    if (foe && dmg >= 0) hurtEnemy(foe, has("shield") ? 4 : 2, "You counter into the " + ENEMIES[foe.kind].name + " (-" + (has("shield") ? 4 : 2) + ")!");
    p.braced = false;
  }
  if (dmg > 0) { p.hp -= dmg; say(what + " (-" + dmg + " health)."); }
  if (p.hp <= 0 && S.mode === "play") {
    p.hp = 0; S.mode = "dead"; S.cause = what.replace(/^The |^A /, "").toLowerCase();
    say("You fall. The mountain keeps what it catches.");
  }
}
function winRun() {
  S.mode = "won";
  say("Pine smoke, lamplight, home. You came down the changed pass alive.");
}

// ---------- the mountain's turn ----------
function endTurn() {
  if (S.mode !== "play") { markExplored(); return; }
  S.turn++;
  const p = S.player, r = region();
  p.stam = Math.min(p.maxStam, p.stam + 1);
  // warmth: altitude and storm drain it; fire and food restore it
  const drainEvery = has("cloak") ? 12 : 6;
  if ((r.def.alt >= 3 || S.returning) && S.turn % drainEvery === 0) p.warmth--;
  let nearFire = false;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
    if (tileAt(r, p.x + dx, p.y + dy) === "*" || fireAt(r, p.x + dx, p.y + dy)) nearFire = true;
  if (nearFire && tileAt(r, p.x, p.y) !== "~") p.warmth = Math.min(p.maxWarmth, p.warmth + 2);
  if (fireAt(r, p.x, p.y)) hurtPlayer(3, "You stand in your own fire");
  if (S.mode !== "play") return;
  if (p.warmth <= 0) { p.warmth = 0; hurtPlayer(1, "The cold is eating you (warmth 0 — eat, or find fire)"); if (S.mode !== "play") return; }
  for (const f of S.fires[S.region] || []) f.ttl--;
  for (const e of [...r.enemies]) if (e.hp > 0) enemyTurn(e);
  r.enemies = r.enemies.filter((e) => e.hp > 0 || e.kind === "beast" && e.fled);
  markExplored();
}
function stepToward(e, tx, ty, away) {
  const r = region();
  let best = null, bestScore = away ? -1 : 1e9;
  for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
    const nx = e.x + dx, ny = e.y + dy;
    if (!passable(r, nx, ny, e.kind) || enemyAt(r, nx, ny)) continue;
    if (nx === S.player.x && ny === S.player.y) continue;
    if (fireAt(r, nx, ny) && e.kind !== "wraith") continue; // beasts fear fire
    const d = dist(nx, ny, tx, ty) + (tileAt(r, nx, ny) === "~" ? 0.5 : 0);
    if (away ? d > bestScore : d < bestScore) { bestScore = d; best = [nx, ny]; }
  }
  if (best) { e.facing = { x: Math.sign(best[0] - e.x), y: Math.sign(best[1] - e.y) }; e.x = best[0]; e.y = best[1]; }
  return !!best;
}
function enemyTurn(e) {
  const r = region(), p = S.player;
  const d = dist(e.x, e.y, p.x, p.y);
  if (d <= 9) e.awake = true;
  if (!e.awake) return;
  if (fireAt(r, e.x, e.y) && e.kind !== "wraith") hurtEnemy(e, 3, "Fire bites the " + ENEMIES[e.kind].name + " (-3).");
  if (e.hp <= 0) return;
  if (e.winded > 0) { e.winded--; e.intent = "winded — it cannot act this turn"; return; }
  if (e.fear > 0) { e.fear--; stepToward(e, p.x, p.y, true); e.intent = "shying from the bell"; return; }
  const adjacent = d === 1;
  switch (e.kind) {
    case "wolf": {
      if (adjacent) {
        const pack = r.enemies.filter((o) => o !== e && o.kind === "wolf" && o.hp > 0 && dist(o.x, o.y, p.x, p.y) === 1).length;
        hurtPlayer(ENEMIES.wolf.dmg + (pack ? 2 : 0),
          "The wolf tears at you" + (pack ? " while its packmate holds you (+2 pack bonus — break the ring!)" : ""));
        e.intent = pack ? "lunging with its packmate — you are flanked" : "lunging";
      } else { stepToward(e, p.x, p.y); e.intent = "circling to flank you with the pack"; }
      break; }
    case "leopard": {
      if (e.pounceTo) {
        const [tx, ty] = e.pounceTo; e.pounceTo = null;
        if (p.x === tx && p.y === ty) hurtPlayer(4, "The leopard's pounce lands square on you");
        else { e.x = tx; e.y = ty; e.winded = 1; say("The leopard pounces past where you stood and lands winded. Now — strike!"); }
        e.intent = "winded after its pounce";
      } else if (d >= 3 && d <= 4 && los(r, e.x, e.y, p.x, p.y)) {
        e.pounceTo = [p.x, p.y]; e.intent = "CROUCHED — pounce lands on the red ! next turn. Step aside!";
        say("The snow leopard crouches, eyes fixed. Its pounce will land where you stand (!). Move, brace, or shove it off-line.");
      } else if (adjacent) { hurtPlayer(2, "The leopard rakes you"); e.intent = "raking"; }
      else { stepToward(e, p.x, p.y); e.intent = "stalking into pounce range (3-4 tiles)"; }
      break; }
    case "bandit": {
      if (d < 3) { stepToward(e, p.x, p.y, true); e.intent = "backing off to throwing range"; }
      else if (d <= 5 && los(r, e.x, e.y, p.x, p.y)) {
        hurtPlayer(tileAt(r, p.x, p.y) === "^" ? 1 : 2, "The toll bandit's stone cracks home (trees and high ground spoil his aim)");
        e.intent = "throwing stones — close through the trees or throw back [t]";
      } else { stepToward(e, p.x, p.y); e.intent = "moving to a clear shot"; }
      break; }
    case "wraith": {
      if (adjacent) { p.warmth = Math.max(0, p.warmth - 2); hurtPlayer(1, "The wraith's touch drains your warmth (-2 warmth)"); e.intent = "draining your warmth"; }
      else { stepToward(e, p.x, p.y); e.intent = "drifting through rock toward you"; }
      break; }
    case "marmot": {
      if (e.stolen) {
        if (e.x <= 2 || e.x >= MW - 3) { e.hp = 0; say("The marmot vanishes into its burrow with your ration. Chasing it would have cost more."); }
        else stepToward(e, p.x, p.y, true);
        e.intent = "fleeing with your ration — corner or shove it";
      } else if (adjacent && p.rations > 0) {
        p.rations--; e.stolen = true; say("The marmot snatches a ration and bolts! Corner it, shove it, or let it go.");
        e.intent = "bolting with your ration";
      } else if (d <= 4) { stepToward(e, p.x, p.y); e.intent = "eyeing your pack"; }
      break; }
    case "sentinel": {
      e.turnParity ^= 1;
      if (adjacent) { hurtPlayer(3, "The sentinel's stone arm comes down"); e.intent = "swinging — slow, but it hurts"; }
      else if (e.turnParity) { stepToward(e, p.x, p.y); e.intent = "grinding toward you (moves every other turn; its back is weak)"; }
      else e.intent = "gathering itself — free turn: get behind it";
      e.facing = { x: Math.sign(p.x - e.x), y: Math.sign(p.y - e.y) };
      break; }
    case "beast": {
      if (e.nerve <= 0 && !e.fled) {
        e.fled = true; e.hp = 0;
        say("The Ashen Beast breaks and flees over the col, bell-note chasing it. Driven out — not slain.");
        completeQuest("The shrine is empty. The pass breathes again.");
        break;
      }
      if (adjacent) { hurtPlayer(4, "The Ashen Beast mauls you"); e.intent = "mauling — wound it below half, then ring the bell [B]"; }
      else { stepToward(e, p.x, p.y); e.intent = "charging"; }
      break; }
  }
}
// What the panel shows: telegraphed intents and the real choices on offer.
function encounterInfo() {
  const r = region(), p = S.player;
  const foes = r.enemies.filter((e) => e.hp > 0 && e.awake && dist(e.x, e.y, p.x, p.y) <= 7)
    .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y));
  if (!foes.length) return null;
  const choices = [];
  const here = tileAt(r, p.x, p.y);
  if (here === "^") choices.push(["hold the high ground ^", "+1 damage, bandits hit worse"]);
  else if (foes.some((e) => dist(e.x, e.y, p.x, p.y) <= 3)) choices.push(["take high ground ^", "+1 damage and better aim"]);
  if (foes.some((e) => dist(e.x, e.y, p.x, p.y) === 1)) {
    choices.push(["[f]+dir shove", "into scree :, ice ~, fire or a drop; breaks a wolf ring"]);
    choices.push(["[S] brace", has("shield") ? "shield negates the blow + counter 4" : "halve the blow + counter 2"]);
  }
  if (p.stones > 0 && foes.some((e) => dist(e.x, e.y, p.x, p.y) <= 5)) choices.push(["[t] throw a stone", p.stones + " left; 3-4 damage, no reply"]);
  if (has("oil")) choices.push(["[O] oil flask", "3x3 fire for 3 turns; beasts will not cross"]);
  if (has("spear")) choices.push(["spear's length", "step toward a foe 2 tiles off to strike safely"]);
  if (has("bell") && foes.some((e) => ["wolf", "leopard", "beast"].includes(e.kind))) choices.push(["[B] ring the bell", "beasts shy 2 turns; cracks the Beast's nerve"]);
  choices.push(["retreat / reposition", "a doorway, bridge = or boulder O makes them come one at a time"]);
  return { foes: foes.slice(0, 4), choices: choices.slice(0, 5) };
}
function objective() {
  if (S.questDone) return "Get home: return to Region 1, Trailhead Pines — through the storm-changed pass.";
  return QUESTS[S.questKind].goal;
}
