#!/usr/bin/env node
/*
 * FAHRER: klickt sich wie ein Mensch, der „nichts tut“, durch Saison 1 und in Saison 2 (nur localhost, Produktionsbau).
 *   node scripts/tempo/durchspiel/fahrer.mjs [--neu] [--ab <block>] [--bis <block>] [--stand <sqlite>]
 *        [--arbeit /tmp/oly-durchspiel] [--port 3100] [--stand-port 3198] [--zeiten <csv>]
 * Blöcke:  draft preseason spieltag5 hinrunde winterpause spieltag15 rueckrunde saisonende preseasonS2 spieltag1S2
 * --neu    frische DB (neues Spiel). --ab X: startet von <arbeit>/staende/X.sqlite (Stand NACH Block X).
 * Zeiten je Klick („bis bedienbar“) landen in <arbeit>/zeiten.csv (`docs/regeln/tempo-messen.md`).
 * Exit 0 = fertig, 2 = falscher Aufruf, 3 = SACKGASSE (bilder/sackgasse-*.png, log/sackgasse-*.json).
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { serverUmgebung } from "../schalter.mjs";
import { schreibeRechenprobe, schreibeZeit } from "../zeiten-tabelle.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const BLOECKE = ["draft", "preseason", "spieltag5", "hinrunde", "winterpause", "spieltag15", "rueckrunde", "saisonende", "preseasonS2", "spieltag1S2"];
const argv = process.argv.slice(2);
const arg = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null);
function abbruch(text) {
  console.error(`${text}\nAufruf: fahrer.mjs [--neu] [--ab <block>] [--bis <block>] [--stand <sqlite>] [--arbeit <ordner unter /tmp>] [--port n] [--stand-port n] [--zeiten <csv>]`);
  process.exit(2);
}
const MIT_WERT = ["--ab", "--bis", "--stand", "--arbeit", "--port", "--stand-port", "--zeiten"];
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === "--neu") continue;
  if (!MIT_WERT.includes(argv[i])) abbruch(`Unbekanntes Argument: ${argv[i]}`);
  if (!argv[i + 1] || argv[i + 1].startsWith("--")) abbruch(`Wert fehlt bei ${argv[i]}`);
  i += 1;
}
const AB = arg("--ab");
const BIS = arg("--bis");
for (const b of [AB, BIS]) if (b && !BLOECKE.includes(b)) abbruch(`Unbekannter Block: ${b} (${BLOECKE.join(" ")})`);
const D = path.resolve(arg("--arbeit") ?? process.env.OLY_DURCHSPIEL_DIR ?? "/tmp/oly-durchspiel");
if (!D.startsWith("/tmp/")) abbruch("--arbeit muss unter /tmp liegen (nur Kopien)");
const PORT = Number(arg("--port") ?? 3100);
const STAND_PORT = Number(arg("--stand-port") ?? 3198);
if (![PORT, STAND_PORT].every((p) => Number.isInteger(p) && p > 0 && p < 65536)) abbruch("--port/--stand-port müssen Zahlen sein");
const DB = `${D}/a.sqlite`;
// Immer localhost: eine fremde Adresse lässt sich nicht angeben.
const BASE = `http://localhost:${PORT}`;
const STAND = `http://localhost:${STAND_PORT}`;
const ZEITEN = path.resolve(arg("--zeiten") ?? `${D}/zeiten.csv`);
if (AB && !fs.existsSync(arg("--stand") ?? `${D}/staende/${AB}.sqlite`)) abbruch(`Stand für --ab ${AB} fehlt`);
if (!argv.includes("--neu") && !AB && !fs.existsSync(DB)) abbruch(`Keine Datenbank unter ${DB}: --neu oder --ab angeben`);
if (!fs.existsSync(path.join(WURZEL, ".next/BUILD_ID"))) abbruch("Produktionsbau fehlt (npm run build)");
const { chromium } = createRequire(import.meta.url)("playwright");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const getJson = (url) =>
  new Promise((res, rej) => {
    http.get(url, (r) => { let s = ""; r.on("data", (d) => (s += d)); r.on("end", () => { try { res(r.statusCode === 200 ? JSON.parse(s) : s); } catch { res(s); } }); }).on("error", rej);
  });
const stand = () => getJson(`${STAND}/stand`);

/** Menüpunkte liegen im aufgeklappten Bereich der Leiste (2.1.): Bereich überfahren, dann die Seite klicken. */
const menueKlick = async (page, id) => {
  await page.locator(`[data-menue-bereich]:has([data-testid="foundation-nav-${id}"]) .oly-menue-knopf`).first().hover({ timeout: 30000 });
  await klick(page.locator(`[data-testid="foundation-nav-${id}"]`));
};

let standProc;
const PID_DATEI = `${D}/server.pid`;
/** Start wie auf dem echten Server (Schalter aus der compose-Datei). */
async function starteServer() {
  // Sonst würde unbemerkt ein fremder Server auf dem Port vermessen.
  if (await getJson(`${BASE}/api/health`).then(() => true, () => false)) throw new Error(`Auf Port ${PORT} läuft schon ein Server`);
  const env = { ...process.env };
  if (fs.existsSync("/opt/pw-browsers/chromium")) env.OLY_ARENA_CHROMIUM_EXECUTABLE ||= "/opt/pw-browsers/chromium";
  const pid = execFileSync(process.execPath, ["scripts/tempo/start-server.mjs", "--db", DB, "--port", String(PORT), "--log", `${D}/log/server.log`], { cwd: WURZEL, env, encoding: "utf8" }).trim();
  fs.writeFileSync(PID_DATEI, pid);
  for (let i = 0; i < 90; i++) {
    if (await getJson(`${BASE}/api/health`).then(() => true, () => false)) return console.log(`Server da (pid ${pid})`);
    await sleep(1000);
  }
  throw new Error(`Server startet nicht (${D}/log/server.log)`);
}
async function stoppeServer() {
  if (!fs.existsSync(PID_DATEI)) return;
  const pid = Number(fs.readFileSync(PID_DATEI, "utf8"));
  const da = () => { try { process.kill(-pid, 0); return true; } catch { return false; } };
  try { process.kill(-pid, "SIGTERM"); } catch {}
  for (let i = 0; i < 30 && da(); i++) await sleep(1000);
  try { process.kill(-pid, "SIGKILL"); } catch {}
  fs.rmSync(PID_DATEI, { force: true });
}
async function starteStand() {
  const log = fs.openSync(`${D}/log/stand.log`, "a");
  standProc = spawn("npx", ["tsx", "scripts/tempo/durchspiel/stand-server.ts"], { cwd: WURZEL, env: { ...serverUmgebung(), OLY_APP_SQLITE_PATH: DB, STAND_PORT: String(STAND_PORT) }, detached: true, stdio: ["ignore", log, log] });
  for (let i = 0; i < 60; i++) { try { await getJson(`${STAND}/x`); return; } catch { await sleep(1000); } }
  throw new Error("stand-server startet nicht");
}
function stoppeStand() { try { process.kill(-standProc.pid); } catch {} }

function kopiere(von, nach) {
  for (const e of ["", "-wal", "-shm"]) { fs.rmSync(nach + e, { force: true }); if (fs.existsSync(von + e)) fs.copyFileSync(von + e, nach + e); }
}

const protokoll = (o) => fs.appendFileSync(`${D}/protokoll.jsonl`, JSON.stringify({ t: new Date().toISOString(), ...o }) + "\n");
const fehlerPuffer = [];
let page;
/** Letzter Schreibaufruf an den Draft (Spielstand, Team, Stand): für den Auto-Draft ohne eigenen Knopf. */
let draftKoerper = null;

async function sichtbar(sel) { return (await page.locator(sel).filter({ visible: true }).count()) > 0; }
async function klick(loc, timeout = 8000) { await loc.filter({ visible: true }).first().click({ timeout }); }

/** Alles, was der Fahrer über die Seite wissen muss. */
async function lage() {
  return page.evaluate(() => {
    const vis = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
    const q = (s) => Array.from(document.querySelectorAll(s)).filter(vis);
    const t = (s) => (q(s)[0]?.innerText ?? "").replace(/\s+/g, " ").trim();
    const takt = q('[data-testid="foundation-takt"]')[0];
    const btn = q('[data-testid="foundation-global-next-button"]')[0];
    return {
      url: location.search,
      takt: btn ? btn.innerText.replace(/\s+/g, " ").replace(/ Leertaste$/i, "") : "",
      taktState: takt?.dataset.taktState ?? "",
      woche: q('[data-testid="wochen-seite"]')[0]?.dataset.woche ?? null,
      knopf: q('[data-testid="wochen-knopf"]')[0] ? { art: q('[data-testid="wochen-knopf"]')[0].dataset.art, text: t('[data-testid="wochen-knopf"]'), aus: q('[data-testid="wochen-knopf"]')[0].disabled } : null,
      dialoge: q('[role="dialog"],[role="alertdialog"]').map((e) => (e.getAttribute("aria-label") ? e.getAttribute("aria-label") + ": " : "") + e.innerText.replace(/\s+/g, " ").slice(0, 160)),
      kopf: t('[data-testid="foundation-breadcrumb"]'),
      fehler: t(".dwo-fehler"),
      tids: q("[data-testid]").map((e) => e.dataset.testid),
      arbeitet: /Die Klubs handeln|Aktion läuft/.test(document.body.innerText),
    };
  });
}
const signatur = (l, s) => [l.url, l.takt, l.taktState, l.woche, l.knopf?.text, l.dialoge.join("|").slice(0, 120), l.tids.length, s?.nr, s?.season].join("§");

let zaehler = 0;
let letzterFortschritt = Date.now();
let letzteMarke = "";
const erledigt = { verhandelt: {}, fotos: new Set(), auffaellig: new Set() };
const merke = (text) => { if (!erledigt.auffaellig.has(text)) { erledigt.auffaellig.add(text); protokoll({ auffaellig: text }); console.log("AUFFÄLLIG:", text); } };

/* ───── Zeitmessung „vom Klick bis bedienbar“ (nur lesen, keine Klicks) ───── */
const offen = new Map(); // laufende API-Anfragen → Beginn
const STABIL_MS = 1000; // so lange unverändert: bedienbar (zählt nicht zur Zeit)
const UNRUHIG_MS = 8000; // Seite ändert sich dauernd: dann zählt der erste freie Moment
const HOECHSTENS_MS = 900_000;

/** Millisekunden bis zum Beginn der ruhigen Strecke; null, wenn der Klick nichts bewirkt hat. */
async function messeBedienbar(t0, l0, warte, fertig) {
  const bild = (l) => [l.url, l.takt, l.taktState, l.woche, l.knopf?.text, l.knopf?.aus, l.tids.length, l.dialoge.join("|")].join("§");
  const vorher = bild(l0);
  let vor = vorher, ruhigAb = null, freiAb = null, gewirkt = false;
  while (Date.now() - t0 < HOECHSTENS_MS) {
    await sleep(150);
    const l = await lage().catch(() => null);
    const jetzt = Date.now();
    const laeuft = !l || l.taktState === "laeuft" || l.arbeitet || l.tids.includes("arena-lade-hinweis") || l.tids.includes("season-briefing-loading")
      || [...offen.values()].some((seit) => jetzt - seit < 120_000) || (fertig ? !fertig(l) : false);
    const sig = l ? bild(l) : vor;
    if (laeuft || sig !== vorher) gewirkt = true;
    if (laeuft) { ruhigAb = null; freiAb = null; }
    else {
      freiAb ??= jetzt;
      if (sig !== vor || ruhigAb === null) ruhigAb = jetzt;
      if (gewirkt && jetzt - ruhigAb >= STABIL_MS) return ruhigAb - t0;
      if (gewirkt && jetzt - freiAb >= UNRUHIG_MS) return freiAb - t0;
      if (!gewirkt && jetzt - t0 >= warte) return null;
    }
    vor = sig;
  }
  return HOECHSTENS_MS;
}

const station = (s, name) => `S${String(s.season).replace(/\D+/g, "")} ${s.art}: ${name}`;
const zeit = (name, ms) => schreibeZeit({ station: name, sekunden: ms / 1000, datei: ZEITEN, hinweis: ms >= HOECHSTENS_MS ? "Zeitüberschreitung" : "" });

/** Aktion ausführen, auf Änderung warten, protokollieren. */
// `messen: false` für Handgriffe mit festen Pausen; `fertig`: zusätzliche Bedingung für „bedienbar“.
async function tue(name, fn, warte = 20000, { messen = true, fertig } = {}) {
  const s0 = await stand();
  const l0 = await lage();
  const sig0 = signatur(l0, s0);
  const t0 = Date.now();
  let err = null;
  try { await fn(); } catch (e) { err = e.message.split("\n")[0].slice(0, 200); }
  const bedienbar = messen && !err ? await messeBedienbar(t0, l0, warte, fertig) : null;
  if (bedienbar !== null) zeit(station(s0, name), bedienbar);
  let l1 = l0, s1 = s0, geaendert = false;
  // Mindestens eine Prüfung, auch wenn die Messung schon länger als `warte` gedauert hat.
  for (let erste = true; erste || Date.now() - t0 < warte; erste = false) {
    await sleep(350);
    l1 = await lage().catch(() => l0);
    s1 = await stand();
    if (signatur(l1, s1) !== sig0) { geaendert = true; break; }
    if (err) break;
  }
  const dauer = (bedienbar ?? Date.now() - t0) / 1000;
  protokoll({ n: ++zaehler, woche: s0.nr, art: s0.art, season: s0.season, ansicht: l0.url, knopf: l0.knopf?.text ?? l0.takt, aktion: name, dauerBisAenderung: geaendert ? dauer : null, bedienbar: bedienbar === null ? undefined : bedienbar / 1000, err, fehler: fehlerPuffer.splice(0), seitenfehler: l1.fehler || undefined });
  if (l1.fehler) merke(`Fehlertext auf Seite (${s1.art} ${s1.im}): ${l1.fehler}`);
  if (geaendert && dauer > 20) merke(`Wartezeit ${Math.round(dauer)} s bei ${name} (${s0.art} ${s0.im})`);
  return geaendert;
}

/** Warten, bis die Seite ruhig ist (kein „Aktion läuft“, Takt und Tids stabil). */
async function ruhe(max = 240000) {
  const t0 = Date.now();
  let vor = "", gleich = 0;
  while (Date.now() - t0 < max) {
    const l = await lage().catch(() => null);
    if (l) {
      const sig = [l.url, l.takt, l.woche, l.tids.length, l.knopf?.text].join("|");
      const laeuft = l.taktState === "laeuft" || l.tids.includes("arena-lade-hinweis") || l.tids.includes("season-briefing-loading");
      gleich = sig === vor && !laeuft ? gleich + 1 : 0;
      vor = sig;
      if (gleich >= 3) break;
    }
    await sleep(700);
  }
  const s = (Date.now() - t0) / 1000;
  if (s > 30) merke(`Seite erst nach ${Math.round(s)} s ruhig (${vor.slice(0, 100)})`);
}

async function foto(name, scale2 = false) {
  if (scale2) {
    // Wochenseiten in doppelter Auflösung: eigener Kontext mit denselben Speicherwerten (Tutorial bleibt aus).
    try {
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, storageState: await context.storageState() });
      const p = await ctx.newPage();
      await p.goto(page.url());
      await p.waitForSelector('[data-testid="wochen-seite"], [data-testid="start-kalender"]', { timeout: 60000 });
      await sleep(3500);
      await p.screenshot({ path: `${D}/bilder/${name}.png` });
      await ctx.close();
      return;
    } catch (e) { protokoll({ fotoFehler: name, e: e.message.slice(0, 100) }); }
  }
  await page.screenshot({ path: `${D}/bilder/${name}.png` }).catch(() => {});
}

async function sichere(block) {
  await ruhe(60000);
  await sleep(3000);
  const ziel = `${D}/staende/${block}.sqlite`;
  fs.rmSync(ziel, { force: true });
  await getJson(`${STAND}/backup?ziel=${encodeURIComponent(ziel)}`);
  fs.writeFileSync(`${D}/staende/${block}.storage.json`, JSON.stringify(await context.storageState()));
  const k = await getJson(`${STAND}/kennzahlen`);
  const datei = `${D}/kennzahlen.json`;
  const alle = fs.existsSync(datei) ? JSON.parse(fs.readFileSync(datei)) : {};
  alle[block] = { zeit: new Date().toISOString(), stand: await stand(), teams: k.liste, historie: k.hist, angebote: k.extra.angebote };
  fs.writeFileSync(datei, JSON.stringify(alle));
  console.log("BLOCK OK:", block, JSON.stringify(await stand()).slice(0, 200));
  protokoll({ block, ok: true });
  letzterFortschritt = Date.now();
}

/** Welcher Block ist mit diesem Stand abgeschlossen? */
function blockFertig(block, s, l) {
  const s2 = s.season !== "season-1";
  switch (block) {
    case "draft": return !s2 && (l.woche === "preseason-1" || (s.nr ?? 0) > 1);
    case "preseason": return s2 || s.art !== "preseason";
    case "spieltag5": return s2 || s.art === "winterpause" || s.art === "postseason" || (s.spieltag ?? 0) > 5;
    case "hinrunde": return s2 || s.art === "winterpause" || s.art === "postseason" || (s.spieltag ?? 0) > 10;
    case "winterpause": return s2 || s.art === "postseason" || (s.art === "spieltag" && s.spieltag > 10);
    case "spieltag15": return s2 || s.art === "postseason" || (s.spieltag ?? 0) > 15;
    case "rueckrunde": return s2 || s.art === "postseason" || s.fertig === true;
    case "saisonende": return s2;
    case "preseasonS2": return s2 && s.art !== "preseason";
    case "spieltag1S2": return s2 && (s.spieltag ?? 0) >= 2;
  }
  return false;
}

/* ───── Handgriffe je Lage ───── */

async function wochenFoto(s, l) {
  const key = `${s.season}-${l.woche}`;
  if (l.woche && !erledigt.fotos.has(key)) {
    erledigt.fotos.add(key);
    await ruhe(60000);
    await foto(`woche-${s.season}-${l.woche}`, true);
    const knopf = (await lage()).knopf;
    protokoll({ wochenseite: key, knopf, takt: l.takt, kopf: l.kopf, wechselBisher: (await getJson(`${STAND}/kennzahlen`)).hist.length });
  }
}

async function verhandeln(wo) {
  const tisch = page.locator('[data-testid="angebots-tisch"]');
  await tisch.first().waitFor({ timeout: 60000 }).catch(() => {});
  if (!(await tisch.count())) { merke(`Verhandeln (${wo}): kein Verhandlungstisch erschienen`); return; }
  await sleep(2500);
  await foto(`tisch-${wo}`);
  const verlauf = [];
  for (let i = 0; i < 8; i++) {
    if (await sichtbar('[data-testid="tisch-ende"]')) break;
    const einschlagen = page.locator('[data-testid="angebots-tisch"] button', { hasText: /^Einschlagen|Annehmen/i });
    const legen = page.locator('[data-testid="tisch-legen"]');
    let was = null;
    if (i >= 2 && (await einschlagen.filter({ visible: true }).count()) && (await einschlagen.first().isEnabled())) { was = "einschlagen"; await klick(einschlagen); }
    else if ((await legen.count()) && (await legen.first().isEnabled())) { was = "legen"; await klick(legen); }
    else if ((await einschlagen.filter({ visible: true }).count()) && (await einschlagen.first().isEnabled())) { was = "einschlagen"; await klick(einschlagen); }
    else break;
    verlauf.push(was);
    await sleep(3500);
  }
  await foto(`tisch-${wo}-ende`);
  const text = (await tisch.first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400);
  protokoll({ verhandlung: wo, verlauf, text });
  console.log("VERHANDELT", wo, verlauf.join(","));
  const zu = page.locator('[data-testid="angebots-tisch"] button', { hasText: /^(Zurück|Fertig|Schließen|Weiter)$/ });
  const ende = page.locator('[data-testid="tisch-ende"] button');
  if (await ende.filter({ visible: true }).count()) await klick(ende.last()).catch(() => {});
  await sleep(2000);
  if (await tisch.count()) await klick(page.locator('[data-testid="tisch-zurueck"]')).catch(() => klick(zu).catch(() => page.keyboard.press("Escape")));
  await sleep(2000);
  if (await tisch.count()) merke(`Verhandlungstisch (${wo}) ließ sich nicht schließen`);
}

async function kiZaehlung(key, hv) {
  await sleep(60000);
  const h = (await getJson(`${STAND}/kennzahlen`)).hist;
  protokoll({ kiWechsel: key, vorFertig: hv, nachFertig: h.length, neu: h.length - hv });
  console.log("WECHSEL", key, hv, "->", h.length);
}

async function wochenSeite(s, l) {
  const k = l.knopf;
  if (!k) return false;
  await wochenFoto(s, l);
  const art = l.woche;
  const key = `${s.season}-${art}`;

  if (art === "preseason-1") {
    const v = page.locator('[data-testid="preseason-vorstand"] [data-testid^="vorstand-"]');
    if ((await v.count()) && (await v.first().isEnabled())) return tue("Vorstand: erste Karte", () => klick(v), 30000);
    const sp = page.locator(".dpre-unterschrift");
    if ((await sp.count()) && (await sp.first().isEnabled())) return tue("Sponsor: erste Unterschrift", () => klick(sp), 30000);
  }
  if (art === "preseason-2") {
    const box = page.locator('[data-testid="preseason-angebot"]');
    const verh = box.getByRole("button", { name: "Verhandeln" });
    const ab = box.getByRole("button", { name: "Absagen" });
    if ((await verh.count()) && !erledigt.verhandelt[key]) {
      erledigt.verhandelt[key] = true;
      return tue("Preseason 2: Verhandeln", async () => { await klick(verh); await verhandeln(`${key}`); }, 8000, { messen: false });
    }
    if ((await ab.count()) && (await ab.first().isEnabled())) return tue("Preseason 2: Absagen", () => klick(ab), 20000);
    if (!(await verh.count()) && !erledigt.verhandelt[key + "-leer"]) { erledigt.verhandelt[key + "-leer"] = true; protokoll({ keinAngebot: key }); }
  }
  if (art === "preseason-3") {
    const verh = page.locator(".dpre-letzte").getByRole("button", { name: "Absagen" });
    if (await verh.count()) return tue("Preseason 3: letzte Gelegenheit absagen", () => klick(verh), 20000);
    const alle = page.getByRole("button", { name: "Alle Vorschläge übernehmen" });
    if (k.art === "weiter" && (await alle.count()) && (await alle.first().isEnabled()) && !erledigt.verhandelt[key + "-alle"]) {
      erledigt.verhandelt[key + "-alle"] = true;
      return tue("Preseason 3: alle Vorschläge übernehmen", () => klick(alle), 30000);
    }
  }
  if (art && art.startsWith("winterpause")) {
    const brett = page.locator('[data-testid="winterpause-brett"]');
    await ruhe(60000);
    const knoepfe = await brett.locator(".wp-karte__unten").allInnerTexts().catch(() => []);
    protokoll({ winterbrett: key, karten: knoepfe.map((x) => x.replace(/\s+/g, " ")) });
    const verh = brett.getByRole("button", { name: "Verhandeln", exact: true });
    if (art === "winterpause-2" && !erledigt.verhandelt[key] && (await verh.count())) {
      erledigt.verhandelt[key] = true;
      return tue("Winterpause 2: Verhandeln", async () => { await klick(verh); await verhandeln(key); }, 8000, { messen: false });
    }
    if (art === "winterpause-2" && !erledigt.verhandelt[key]) {
      // Kein fremdes Angebot: ein eigener Vertrag („Mit ihm verhandeln“) zählt nicht als Angebot; nur vermerken.
      erledigt.verhandelt[key] = true;
      protokoll({ keinAngebot: key });
      console.log("Winterpause 2: kein Angebot zum Verhandeln");
    }
    // „Nichts tun“: je Karte den leisen Knopf (Behalten, Absagen, Lieber nicht, Abwarten, Doch nicht).
    const leise = brett.locator(".wp-karte:not(.is-liegt) .wp-karte__unten button.wp-knopf.is-leise").filter({ hasNotText: /Zurückziehen|Doch noch|Zurück$/ });
    const n = erledigt.verhandelt[key + "-leise"] ?? 0;
    if (k.art === "weiter" && n < 6 && (await leise.count()) && (await leise.first().isEnabled())) {
      erledigt.verhandelt[key + "-leise"] = n + 1;
      const name = await leise.first().innerText();
      return tue(`Winterpause: ${name}`, () => klick(leise), 20000);
    }
  }

  if (k.aus) return false;
  if (k.art === "warten") { merke(`Wochenknopf „${k.text}“ (warten) als Einzelspieler in ${art}`); return false; }
  if (k.art === "weiter") {
    // Offene Aufgabe: erst der Knopf der Seite; bleibt die Aufgabe offen, der KI-Knopf.
    const n = (erledigt.verhandelt[key + "-weiter"] = (erledigt.verhandelt[key + "-weiter"] ?? 0) + 1);
    if (n <= 2) return tue("Wochenknopf (weiter)", () => klick(page.locator('[data-testid="wochen-knopf"]')), 8000);
    merke(`${art}: offene Aufgabe nicht von Hand lösbar, nehme „Die KI soll das machen“`);
    const ki = page.getByRole("button", { name: "Die KI soll das machen" });
    if (await ki.count()) return tue("KI-Knopf", () => klick(ki), 60000);
    return false;
  }
  // „Fertig“: wie ein Mensch zuerst die Leertaste.
  const vorher = s.nr;
  const hv = (await getJson(`${STAND}/kennzahlen`)).hist.length;
  await tue("Leertaste (Wochen-Fertig)", async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Space"); }, 30000);
  await sleep(1500);
  if ((await stand()).nr !== vorher) { await kiZaehlung(key, hv); return true; }
  await ruhe(90000);
  if ((await stand()).nr !== vorher) { await kiZaehlung(key, hv); return true; }
  merke(`${art}: Leertaste allein schließt die Woche nicht, Knopf nötig`);
  await tue("Wochenknopf (Fertig)", () => klick(page.locator('[data-testid="wochen-knopf"]')), 60000);
  await ruhe(120000);
  if ((await stand()).nr === vorher) merke(`${art}: „${k.text}“ geklickt, Woche blieb ${vorher} (erster Versuch)`);
  else await kiZaehlung(key, hv);
  return true;
}

async function handgriff(s, l) {
  const has = (id) => l.tids.includes(id);
  if (has("tutorial-start-nie")) return tue("Tutorial nie", () => klick(page.locator('[data-testid="tutorial-start-nie"]')));
  if (has("season-briefing-page")) {
    merke(`Saisonbriefing-Überlagerung bei Takt „${l.takt}“: Leertaste ohne Wirkung, erst „Erledigt“/„Später“`);
    const b = page.getByRole("button", { name: /^(Erledigt|Später)$/ });
    return tue("Briefing Erledigt", () => klick(b));
  }
  if (has("start-schritte-weiter")) return tue("Start-Schritt-Dialog: Hauptknopf", () => klick(page.locator('[data-testid="start-schritte-weiter"]')), 20000);
  // Abfragen
  for (const name of [/^Abgeben und festlegen$/i, /^Alle abgeben und festlegen$/i]) {
    const b = page.getByRole("button", { name });
    if (await b.filter({ visible: true }).count()) return tue("Abgabe bestätigen", () => klick(b), 60000);
  }
  if (has("tisch-zurueck")) { await verhandeln(`${s.season}-zufall`); return true; }
  if (has("draft-start-spielen")) return tue("Draft spielen", () => klick(page.locator('[data-testid="draft-start-spielen"]')), 30000);
  const auto = page.getByRole("button", { name: /Auto-Draft starten/i });
  if (await auto.filter({ visible: true }).count()) return tue("Auto-Draft starten", () => klick(auto), 30000, { fertig: (l) => ["draft-ergebnis", "draft-zum-markt"].some((x) => l.tids.includes(x)) || l.dialoge.length > 0 });
  // Die Seite hat keinen Überspringen-Knopf mehr (02.01.): der Fahrer schaltet den Auto-Draft über dieselbe Schnittstelle.
  if (draftKoerper && has("liga-draft-seite") && !has("draft-ergebnis") && !has("draft-zum-markt")) {
    const koerper = { ...draftKoerper, aktion: "ueberspringen", variante: "B" };
    draftKoerper = null;
    return tue("Auto-Draft einschalten", () => page.evaluate((k) => fetch("/api/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(k) }).then(() => location.reload()), koerper), 30000);
  }
  if (has("liga-draft-seite") && !has("draft-ergebnis") && !has("draft-zum-markt")) { await sleep(5000); return null; }
  if (has("arena-vorstellung-quicksim")) {
    const b = page.locator('[data-testid="arena-vorstellung-quicksim"]');
    const t0 = Date.now();
    while (!(await b.first().isEnabled()) && Date.now() - t0 < 400000) await sleep(1000);
    if (Date.now() - t0 > 1500) zeit(station(s, "Quick-Sim: Knopf bereit"), Date.now() - t0);
    if ((Date.now() - t0) / 1000 > 20) merke(`Quick-Sim erst nach ${Math.round((Date.now() - t0) / 1000)} s bedienbar (${s.spieltag})`);
    return tue("Quick-Sim", () => klick(b), 120000);
  }
  const d2 = page.getByRole("button", { name: /Weiter: Disziplin 2/ }).filter({ visible: true });
  if ((await d2.count()) && (await d2.first().isEnabled())) return tue("Weiter: Disziplin 2", () => klick(d2), 120000);
  for (const id of ["arena-wechsel-weiter", "arena-zf-tafel-weiter", "oly-arena-buehne-weiter", "arena-finish-matchday", "arena-weiter-zu-zweit"]) {
    if (has(id)) {
      const b = page.locator(`[data-testid="${id}"]`).filter({ visible: true });
      if ((await b.count()) && (await b.first().isEnabled())) return tue(id, () => klick(b), 180000);
    }
  }
  const werten = page.getByRole("button", { name: /^(Disziplin|Ohne Spiel) werten$/ }).filter({ visible: true });
  if (l.url.includes("view=matchdayArena") && (await werten.count()) && (await werten.first().isEnabled())) return tue("Disziplin werten", () => klick(werten), 180000);
  if (/ERSTE TRANSFERS$/.test(l.takt) && !s.season.endsWith("-1") && !l.url.includes("view=lineup")) {
    merke(`SACKGASSE-Stelle: „Erste Transfers“ hält auf, Umweg über die Leiste (Spieltag ${s.spieltag})`);
    if (l.url.includes("view=matchdayArena")) {
      if (!has("arena-prematch-lineup-cta")) return false;
      return tue("Leiste: Taktik", () => menueKlick(page, "lineup"), 30000);
    }
    return tue("Leiste: Arena", () => menueKlick(page, "matchdayArena"), 120000);
  }
  if (has("lineup-modern") && !/ABGEBEN$/.test(l.takt) && !/ARENA|SPIELTAG|AUSWERT|ZUR |ZUM /.test(l.takt)) {
    const beste = page.getByRole("button", { name: "Beste Aufstellung" });
    if ((await beste.count()) && (await beste.first().isEnabled())) return tue("Beste Aufstellung", () => klick(beste), 20000);
  }
  if (has("lineup-modern") && /ABGEBEN$/.test(l.takt)) {
    // Auf der Taktikseite gehört die Leertaste der Einsatzliste (nächster Slot), abgegeben wird über den Kopfknopf.
    await tue("Leertaste (Taktik)", async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Space"); }, 3000);
    return tue("Weiter: Abgeben", () => klick(page.locator('[data-testid="foundation-global-next-button"]')), 20000);
  }
  if (has("oly-arena-buehne-quicksim")) {
    const q = page.locator('[data-testid="oly-arena-buehne-quicksim"]').filter({ visible: true });
    if ((await q.count()) && (await q.first().isEnabled())) {
      merke(`Quick-Sim rechnet nur eine Etappe: zweiter Klick auf den Bühnen-Quick-Sim nötig (Spieltag ${s.spieltag})`);
      return tue("Bühnen-Quick-Sim", () => klick(q), 120000);
    }
  }
  if (has("lineup-modern") && /ABGEGEBEN$/.test(l.takt)) {
    merke(`SACKGASSE-Stelle: Taktik „Abgegeben“, Leertaste/Weiter ohne Wirkung, gehe über die Leiste zur Arena (Spieltag ${s.spieltag})`);
    return tue("Leiste: Arena", () => menueKlick(page, "matchdayArena"), 60000);
  }
  if (has("tm-abschliessen")) {
    const v = page.locator('[data-testid="tm-verhandeln"]'), a = page.locator('[data-testid="tm-abschliessen"]');
    if (await a.first().isEnabled().catch(() => false)) return tue("Verlängerung unterschreiben", () => klick(a), 30000);
    if (await v.first().isEnabled().catch(() => false)) return tue("Verlängerung: Verhandeln", () => klick(v), 30000);
    const zu = page.locator('[role="dialog"] button').filter({ hasText: /^(×|Schließen|Fertig|Abbrechen)$/ });
    if (await zu.filter({ visible: true }).count()) return tue("Verlängerungsdialog schließen", () => klick(zu), 10000);
  }
  if (s.phase === "next_season_ready" && !l.url.includes("view=seasonV2") && !l.woche && !l.dialoge.length) {
    merke(`SACKGASSE-Stelle: next_season_ready, „Weiter“ führt nicht zu „Neue Saison starten“; gehe über die Leiste zur Saison (von ${l.url.replace(/&team=.*/, "")})`);
    return tue("Leiste: Saison", () => menueKlick(page, "seasonV2"), 30000);
  }
  if (l.url.includes("view=seasonV2") && !l.woche) {
    if (!erledigt.verhandelt[s.season + "-kopf"]) {
      erledigt.verhandelt[s.season + "-kopf"] = true;
      const a = await tue("Postseason: Leertaste", async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Space"); }, 8000);
      const b = await tue("Postseason: Kopfknopf", () => klick(page.locator('[data-testid="foundation-global-next-button"]')), 15000);
      protokoll({ postseasonKopf: { leertaste: a, knopf: b, takt: l.takt } });
      return true;
    }
    const bestaetigen = page.locator('[role="dialog"],[role="alertdialog"]').getByRole("button", { name: "Neue Saison starten" }).filter({ visible: true });
    if (await bestaetigen.count()) {
      await foto(`neue-saison-rueckfrage-${s.season}`);
      await tue("Neue Saison: Rückfrage bestätigen", () => klick(bestaetigen), 120000);
      await ruhe(900000); letzterFortschritt = Date.now();
      return true;
    }
    for (const name of [/^Abrechnung buchen$/i, /^Verträge öffnen$/i, /^Verlängern$/i, /^Transferfenster öffnen$/i, /^Neue Saison starten$/i]) {
      const b = page.getByRole("button", { name }).filter({ visible: true });
      if ((await b.count()) && (await b.first().isEnabled())) {
        const n = String(name).replace(/[\/^$i]/g, "");
        await tue(`Saisonende: ${n}`, () => klick(b), 60000);
        const t0 = Date.now();
        while (/Die Klubs handeln|Aktion läuft/.test(await page.locator("body").innerText()) && Date.now() - t0 < 900000) await sleep(5000);
        const sek = Math.round((Date.now() - t0) / 1000);
        if (sek > 20) merke(`Saisonende „${String(name)}“: ${sek} s zusätzliche Wartezeit`);
        letzterFortschritt = Date.now();
        return true;
      }
    }
    const text = await page.locator("body").innerText();
    if (/Die Klubs handeln|Aktion läuft/.test(text)) { await sleep(10000); return null; }
  }
  // Training im Saisonstart (01.01.): die Trainingsseite hat keine Wochenseite, ihre Leiste führt zurück in den Ablauf.
  if (has("training-saisonstart-leiste")) return tue("Training steht, weiter", () => klick(page.locator('[data-testid="training-saisonstart-leiste"] button')), 20000);
  if (l.woche) return wochenSeite(s, l);
  if (has("vt-ohne-aenderung")) return tue("Vorstand ohne Änderung", () => klick(page.locator('[data-testid="vt-ohne-aenderung"]')), 30000);
  if (has("postfach-pflicht-gelesen")) return tue("Pflicht gelesen", () => klick(page.locator('[data-testid="postfach-pflicht-gelesen"]')));
  if (l.url.includes("inbox") && l.tids.some((x) => x.startsWith("ereignis-option-"))) {
    const o = page.locator('[data-testid^="ereignis-option-"]').filter({ visible: true });
    if (await o.first().isEnabled()) return tue("Ereignis: erste Antwort", () => klick(o), 20000);
  }
  if (has("kapitaen-wahl-ernennen")) return tue("Kapitän ernennen", () => klick(page.locator('[data-testid="kapitaen-wahl-ernennen"]')));
  return false;
}

let browser, context;
(async () => {
  for (const o of ["staende", "bilder", "log"]) fs.mkdirSync(`${D}/${o}`, { recursive: true });
  if (argv.includes("--neu")) {
    await stoppeServer();
    fs.rmSync(ZEITEN, { force: true });
    for (const e of ["", "-wal", "-shm"]) fs.rmSync(DB + e, { force: true });
    fs.rmSync(`${D}/kennzahlen.json`, { force: true });
  }
  if (AB) { await stoppeServer(); kopiere(arg("--stand") ?? `${D}/staende/${AB}.sqlite`, DB); }
  // Vor dem Serverstart, damit nichts mitrechnet.
  schreibeRechenprobe(ZEITEN);
  await starteServer();
  if (argv.includes("--neu")) {
    const post = async (body) => (await fetch(`${BASE}/api/new-game`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
    const basis = { presetId: "solo_1", gameMode: "battle", saveName: "Fahrerlauf" };
    const v = await post(basis);
    const r = await post({ ...basis, dryRun: false, confirmToken: v.preview.confirmToken });
    if (!r.result) throw new Error("new-game: " + JSON.stringify(r).slice(0, 300));
  }
  await starteStand();
  browser = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
  const sp = AB && fs.existsSync(`${D}/staende/${AB}.storage.json`) ? `${D}/staende/${AB}.storage.json` : undefined;
  context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: sp });
  page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && fehlerPuffer.push("KONSOLE " + m.text().slice(0, 250)));
  page.on("pageerror", (e) => { fehlerPuffer.push("PAGEERROR " + e.message.slice(0, 250)); merke("Seitenfehler: " + e.message.slice(0, 200)); });
  page.on("response", async (r) => {
    if (r.status() >= 400) {
      const body = await r.text().catch(() => "");
      const z = `${r.status()} ${r.request().method()} ${r.url().replace(BASE, "").slice(0, 120)} ${String(r.request().postData() ?? "").slice(0, 150)} -> ${body.slice(0, 200)}`;
      fehlerPuffer.push(z);
      protokoll({ http: z });
    }
  });
  page.on("request", (r) => r.url().includes("/api/") && offen.set(r, Date.now()));
  page.on("request", (r) => {
    if (r.method() !== "POST" || !r.url().endsWith("/api/draft")) return;
    try { const k = r.postDataJSON(); if (k?.aktion === "startwahl") draftKoerper = k; } catch {}
  });
  for (const ende of ["requestfinished", "requestfailed"]) page.on(ende, (r) => offen.delete(r));
  page.on("dialog", (d) => { protokoll({ browserDialog: d.message().slice(0, 200) }); d.accept().catch(() => {}); });
  await page.goto(`${BASE}/foundation`);
  await ruhe(180000);

  const offene = BLOECKE.slice(AB ? BLOECKE.indexOf(AB) + 1 : 0);
  let ohneWirkung = 0;
  let neuGeladen = false;
  let wochenSchritte = { nr: null, n: 0 };
  while (offene.length) {
    await ruhe(400000);
    let s = await stand();
    let l = await lage();
    while (offene.length && blockFertig(offene[0], s, l)) {
      const b = offene.shift();
      await sichere(b);
      if (b === BIS) offene.length = 0;
    }
    if (!offene.length) break;
    // Startseite der ersten Woche der Rückrunde
    if (s.art === "spieltag" && s.spieltag === 11 && !erledigt.fotos.has("rueckrunde-start" + s.season)) {
      erledigt.fotos.add("rueckrunde-start" + s.season);
      await page.goto(`${BASE}/foundation`);
      await ruhe(120000);
      await foto("start-rueckrunde-woche1", true);
      l = await lage();
    }
    const marke = `${s.season}/${s.nr}/${l.url}/${l.takt}/${l.woche}/${l.dialoge.length}`;
    if (marke !== letzteMarke) { letzteMarke = marke; letzterFortschritt = Date.now(); neuGeladen = false; console.log(new Date().toISOString().slice(11, 19), s.season, "W" + s.nr, s.art, s.spieltag ?? s.im, "|", l.takt, "|", l.url, l.woche ?? ""); }

    const wk = `${s.season}/${s.nr}`;
    wochenSchritte = wochenSchritte.nr === wk ? { nr: wk, n: wochenSchritte.n + 1 } : { nr: wk, n: 0 };
    if (Date.now() - letzterFortschritt > 180000 || ohneWirkung > 14 || wochenSchritte.n > 60) {
      const name = `sackgasse-${s.season}-W${s.nr}-${Date.now()}`;
      await foto(name);
      fs.writeFileSync(`${D}/log/${name}.json`, JSON.stringify({ stand: s, lage: l, ablauf: await page.locator('[data-testid="foundation-takt-ablauf"]').innerText().catch(() => ""), text: (await page.locator("body").innerText()).slice(0, 4000), knoepfe: await page.locator("button:visible").allInnerTexts() }, null, 1));
      await getJson(`${STAND}/backup?ziel=${D}/staende/${name}.sqlite`);
      protokoll({ SACKGASSE: name, stand: s, takt: l.takt });
      console.log("SACKGASSE", name, JSON.stringify(s), l.takt, l.url);
      process.exitCode = 3;
      break;
    }

    const h = await handgriff(s, l);
    if (h === null) { letzterFortschritt = Date.now(); continue; }
    if (h) { ohneWirkung = 0; continue; }

    // Nichts Besonderes: Leertaste, sonst der sichtbare Weiter-Knopf.
    let ok = await tue("Leertaste", async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Space"); }, 8000);
    if (ok) {
      await ruhe(400000);
      const s1 = await stand(), l1 = await lage();
      // Nur „Ablauf auf/zu“ oder Fokus ist keine Wirkung.
      ok = signatur(l1, s1) !== signatur(l, s) || l1.url.includes("matchdayArena");
    }
    if (!ok) {
      protokoll({ leertasteOhneWirkung: l.takt, ansicht: l.url });
      merke(`Leertaste ohne Wirkung bei „${l.takt}“ (${l.url.replace(/&team=.*/, "")})`);
      ok = await tue("Weiter-Knopf", () => klick(page.locator('[data-testid="foundation-global-next-button"]')), 30000);
      if (ok) { await ruhe(400000); const l1 = await lage(); ok = `${l1.url}/${l1.takt}/${l1.dialoge.length}` !== `${l.url}/${l.takt}/${l.dialoge.length}` || (await stand()).nr !== s.nr; }
      if (!ok) {
        const sprung = page.locator('[data-testid="foundation-takt-ablauf"] .foundation-takt-sprung').filter({ visible: true });
        if (await sprung.count()) { merke(`Nur über Ablauf-Sprung weiter bei „${l.takt}“`); ok = await tue("Ablauf-Sprung", () => klick(sprung), 15000); }
      }
      if (!ok && !neuGeladen && ohneWirkung >= 3) {
        neuGeladen = true;
        merke(`Seite neu laden nötig bei „${l.takt}“ (${l.url}) W${s.nr}`);
        await foto(`neuladen-W${s.nr}-${Date.now()}`);
        await page.goto(`${BASE}/foundation`);
        ok = false;
      }
    }
    ohneWirkung = ok ? 0 : ohneWirkung + 1;
    if (!ok) await sleep(5000);
  }

  await browser.close();
  stoppeStand();
  await stoppeServer();
  console.log("ENDE", process.exitCode ?? 0);
  process.exit(process.exitCode ?? 0);
})().catch(async (e) => {
  console.error("ABBRUCH", e.stack);
  protokoll({ abbruch: e.message });
  try { await foto("abbruch"); } catch {}
  stoppeStand();
  await stoppeServer().catch(() => {});
  process.exit(1);
});
