// Baut den Kader fuer die Sichtpruefung von Bluschel (07.12.): nimmt den Standardkader der Arena
// (window.__arena.kader()), setzt Bluschel und Kanon-Figuren zum Vergleich als Heimteam ein (Name
// steuert die Figur, Klasse/Rasse aus data/generated/oly-player-stats.json) und schreibt kader.json
// fuer scripts/screenshot-kader-figuren.mjs. Bluschel steht in keinem Team (freier Spieler), deshalb
// laeuft die Aufnahme ueber die Arena-Seite statt ueber einen Spieltag.
//   node docs/design/figur-bluschel-07-12/baue-kader.mjs <kader.json>
import { chromium } from "playwright";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const NAMEN = ["Bluschel", "Mushu", "Brightpaw", "Barkwing", "Fyrn", "Zyra"];
const stats = JSON.parse(readFileSync(path.join(W, "data/generated/oly-player-stats.json"), "utf8"));
const liste = Array.isArray(stats) ? stats : stats.players || Object.values(stats);
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--allow-file-access-from-files"] });
const seite = await browser.newPage();
await seite.goto(pathToFileURL(path.join(W, "public/mockups/battle-mode.html")).href, { waitUntil: "load" });
await seite.waitForFunction(() => window.__arena && window.__arena.kader, null, { timeout: 30000 });
const { heim, gast } = await seite.evaluate(() => ({ heim: window.__arena.kader(), gast: window.__arena.opp() }));
await browser.close();
const ohneKit = (p) => { const { skills, ...rest } = p; return rest; };
const neu = NAMEN.map((n, i) => {
  const vorlage = ohneKit(heim[i % heim.length]);
  const s = liste.find((p) => p && p.name === n) || {};
  return { ...vorlage, n, c: s.className || vorlage.c, r: s.race || vorlage.r };
});
writeFileSync(process.argv[2], JSON.stringify({ heim: neu, gast: gast.map(ohneKit) }, null, 1));
console.log("heim:", neu.map((p) => `${p.n} (${p.c}/${p.r})`).join(", "), "| gast:", gast.length);
