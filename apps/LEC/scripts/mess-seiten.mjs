/**
 * Misst Seiten und Such-API der laufenden LEC-App (Produktions-Build mit Lastdaten, siehe seed-gross.ts):
 *   LEC_RAUCH_PASSWORT=pw node scripts/mess-seiten.mjs [Basis-URL] [/heute /einstellungen/protokoll ...]
 * Je Seite: 1x kalt, 4x warm; Zeit bis `load` und bis die Seite fertig gestreamt ist (Netzwerk ruhig), dazu Konsolenfehler.
 * Standardseiten: /heute /sortiment /bestellungen /einkauf /anzeigen /steuer /einstellungen/protokoll. Handy: LEC_RAUCH_MOBIL=1.
 */
import { chromium } from "playwright";

const BASIS = (process.argv[2]?.startsWith("http") ? process.argv[2] : process.env.LEC_RAUCH_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const SEITEN = process.argv.slice(2).filter((a) => a.startsWith("/"));
const LISTE = SEITEN.length ? SEITEN : ["/heute", "/sortiment", "/bestellungen", "/einkauf", "/anzeigen", "/steuer", "/einstellungen/protokoll"];
const PASSWORT = process.env.LEC_RAUCH_PASSWORT || "";
const MOBIL = process.env.LEC_RAUCH_MOBIL === "1";

const b = await chromium.launch(process.env.LEC_RAUCH_CHROMIUM ? { executablePath: process.env.LEC_RAUCH_CHROMIUM, args: ["--no-sandbox"] } : { args: ["--no-sandbox"] });
const c = await b.newContext(MOBIL ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1920, height: 1080 } });
const p = await c.newPage();
const fehler = [];
p.on("pageerror", (e) => fehler.push(e.message));
p.on("console", (m) => m.type() === "error" && !/favicon|Failed to load resource/.test(m.text()) && fehler.push(m.text()));
if (PASSWORT) {
  await p.goto(`${BASIS}/login`);
  await p.fill("input[type=password]", PASSWORT);
  await p.keyboard.press("Enter");
  await p.waitForTimeout(1500);
}
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const u of LISTE) {
  const load = [], fertig = [];
  for (let i = 0; i < 5; i++) {
    const t = Date.now();
    await p.goto(BASIS + u, { waitUntil: "load" });
    load.push(Date.now() - t);
    await p.waitForLoadState("networkidle");
    fertig.push(Date.now() - t);
  }
  const g = await p.evaluate(() => ({ h: document.documentElement.scrollHeight, bytes: performance.getEntriesByType("navigation")[0]?.transferSize ?? 0 }));
  console.log(`${u.padEnd(26)} kalt ${String(fertig[0]).padStart(5)} ms · warm fertig ${String(med(fertig.slice(1))).padStart(5)} ms (load ${med(load.slice(1))}) · Höhe ${g.h}px · HTML ${Math.round(g.bytes / 1024)} KB`);
}
const suche = [];
for (const q of ["dra", "Kristall", "RA02-DE0", "best"]) {
  const t = Date.now();
  const r = await p.evaluate(async (x) => (await fetch(`/api/suche?q=${encodeURIComponent(x)}`)).status, q);
  suche.push(`${q}: ${Date.now() - t} ms (${r})`);
}
console.log("Suche API:", suche.join(" · "));
console.log(fehler.length ? `FEHLER: ${[...new Set(fehler)].slice(0, 5).join(" | ")}` : "Keine Konsolenfehler.");
await b.close();
