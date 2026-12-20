/**
 * Rauchtest fuer das LEC-Cockpit: ruft alle Seiten der laufenden App auf (Demodaten) und schlaegt fehl, wenn
 * eine Seite einen HTTP-Fehler liefert, eine Fehlerseite zeigt oder einen JavaScript-Fehler wirft.
 *
 *   LEC_SQLITE_PATH=/tmp/x npm run db:push && LEC_SQLITE_PATH=/tmp/x npx tsx scripts/seed-demo.ts
 *   LEC_SQLITE_PATH=/tmp/x LEC_PASSWORD=pw LEC_AUTH_SECRET=geheim npm run start   (nach npm run build)
 *   LEC_RAUCH_PASSWORT=pw node scripts/rauchtest.mjs [Basis-URL]
 *
 * LEC_RAUCH_PASSWORT leer = App ohne Login (next dev). LEC_RAUCH_SHOTS=<Ordner> speichert je Seite ein Bild.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASIS = (process.argv[2] || process.env.LEC_RAUCH_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const PASSWORT = process.env.LEC_RAUCH_PASSWORT || "";
const SHOTS = process.env.LEC_RAUCH_SHOTS || "";
const BREITE = Number(process.env.LEC_RAUCH_BREITE || 1920);
const HOEHE = Number(process.env.LEC_RAUCH_HOEHE || 1080);
const MOBIL = process.env.LEC_RAUCH_MOBIL === "1";

// Seitenliste aus dem Dateisystem (src/app/**/page.tsx), damit neue Seiten automatisch mitgeprueft werden.
// Dynamische Routen: [teil] aus lib/einstellungsTeile.ts, [id] aus der Bestellliste (siehe unten).
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../src/app");
function seitenListe(dir = WURZEL, praefix = "") {
  const aus = [];
  for (const eintrag of fs.readdirSync(dir, { withFileTypes: true })) {
    if (eintrag.isDirectory()) {
      if (eintrag.name === "api" || eintrag.name === "login") continue;
      aus.push(...seitenListe(path.join(dir, eintrag.name), `${praefix}/${eintrag.name}`));
    } else if (eintrag.name === "page.tsx") aus.push(praefix || "/");
  }
  return aus;
}
const teile = [...fs.readFileSync(path.resolve(WURZEL, "../lib/einstellungsTeile.ts"), "utf8").matchAll(/^\s{2}(\w+):\s*\{\s*label:/gm)].map((m) => m[1]).filter((t) => t !== "kosten");
const SEITEN = seitenListe().flatMap((r) => (r === "/einstellungen/[teil]" ? teile.map((t) => `/einstellungen/${t}`) : r.includes("[") ? [] : [r])).sort();
if (SEITEN.length < 20) {
  console.error(`Nur ${SEITEN.length} Seiten gefunden, Seitenliste kaputt?`);
  process.exit(1);
}
const FEHLERTEXTE = ["Application error", "This page could not be found", "Internal Server Error", "Unhandled Runtime Error"];

const browser = await chromium.launch(process.env.LEC_RAUCH_CHROMIUM ? { executablePath: process.env.LEC_RAUCH_CHROMIUM, args: ["--no-sandbox"] } : { args: ["--no-sandbox"] });
const kontext = await browser.newContext(
  MOBIL
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: BREITE, height: HOEHE } },
);
const seite = await kontext.newPage();
const meldungen = [];
seite.on("pageerror", (e) => meldungen.push(`JS-Fehler: ${e.message}`));
seite.on("console", (m) => {
  if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) meldungen.push(`Konsole: ${m.text()}`);
});

const probleme = [];
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

async function pruefe(url) {
  meldungen.length = 0;
  const t0 = Date.now();
  let antwort;
  try {
    antwort = await seite.goto(BASIS + url, { waitUntil: "networkidle", timeout: 60000 });
  } catch (e) {
    probleme.push(`${url}: ${e.message.split("\n")[0]}`);
    return;
  }
  const status = antwort?.status() ?? 0;
  const text = await seite.evaluate(() => document.body?.innerText || "");
  const fehler = [];
  if (status >= 400) fehler.push(`HTTP ${status}`);
  for (const t of FEHLERTEXTE) if (text.includes(t)) fehler.push(`Text „${t}“`);
  if (text.trim().length < 20) fehler.push("Seite praktisch leer");
  fehler.push(...meldungen);
  const dauer = Date.now() - t0;
  if (SHOTS) await seite.screenshot({ path: path.join(SHOTS, (url === "/" ? "start" : url.slice(1).replace(/\//g, "_")) + ".png"), fullPage: false });
  console.log(`${fehler.length ? "FEHLER" : "ok    "} ${url} (${dauer} ms)${fehler.length ? " -> " + fehler.join("; ") : ""}`);
  if (fehler.length) probleme.push(`${url}: ${fehler.join("; ")}`);
}

// Login (falls aktiv) und Pruefung der Login-Seite selbst
await pruefe("/login");
if (PASSWORT) {
  const res = await kontext.request.post(BASIS + "/api/auth/login", { data: { password: PASSWORT } });
  if (!res.ok()) {
    console.error(`Login fehlgeschlagen (HTTP ${res.status()}).`);
    await browser.close();
    process.exit(1);
  }
}
for (const url of SEITEN) await pruefe(url);

// Eine Bestellung aus der Liste (dynamische Seite)
await seite.goto(BASIS + "/bestellungen", { waitUntil: "networkidle" });
const bestellLink = await seite.$eval('a[href^="/bestellungen/"]', (a) => a.getAttribute("href")).catch(() => null);
if (bestellLink) await pruefe(bestellLink);
else console.log("Hinweis: keine Bestellung in der Liste, Detailseite nicht geprueft.");

await browser.close();
const gesamt = SEITEN.length + 1 + (bestellLink ? 1 : 0);
if (probleme.length) {
  console.error(`\n${probleme.length} von ${gesamt} Seiten mit Problemen:\n- ${probleme.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nAlle ${gesamt} Seiten ok.`);
