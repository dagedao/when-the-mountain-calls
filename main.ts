// When the Mountain Calls — entry program (Node 22, standard library only).
// Hands the game in: copies game/ (static files, offline, no network) and
// screenshots/ (4 renders; the first by name is the cover) to /output and
// writes /output/dossier.json with make.fun's vendored game library.
// It is not a server: it copies, writes, and exits immediately.
// Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate scorer's caps; text_max_bytes shapes the dossier bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}
writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
// Deterministic by construction: the same repository always writes the same
// bytes, which is what the grader's two runs compare.
console.log("When the Mountain Calls: game/, screenshots/ and dossier.json written to " + out);
