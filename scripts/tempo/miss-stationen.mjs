#!/usr/bin/env node
/**
 * Wartezeit je Klick im Saisonablauf, gemessen im Browser gegen einen laufenden Server (Produktionsbau, KOPIE).
 *
 *   node scripts/tempo/miss-stationen.mjs --base http://localhost:3311 --save <id> --stationen laden,postseason,preseason,spieltag \
 *        --db /tmp/kopie.sqlite --pid <Server-PID> --out /tmp/messung.json [--md /tmp/tempo-messung.md] [--bilder /tmp/tempo-bilder]
 *
 * Stationen: laden, preseason, spieltag, winter, postseason, seiten. Es drückt nur „Fertig/Weiter/KI soll das machen“.
 * `--db`: nach jeder Station Sicherung nach /tmp/tempo-staende/<station>.sqlite. `--pid`: für „Hintergrund fertig“ (Server rechnet nicht mehr).
 */
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { beobachte, teile } from "./stoppuhr.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const args = Object.fromEntries(process.argv.slice(2).reduce((l, w, i, a) => (w.startsWith("--") ? [...l, [w.slice(2), a[i + 1] ?? "1"]] : l), []));
const BASIS = args.base ?? "http://localhost:3311";
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASIS)) throw new Error("nur gegen localhost");
const serverPid = Number(args.pid ?? 0);
const MD = args.md ?? "/tmp/tempo-messung.md";
const BILDER = args.bilder ?? "/tmp/tempo-bilder";
const RTT = 25;
const RUHE_MS = 1500;
const HOECHSTENS_MS = 900_000;
mkdirSync(BILDER, { recursive: true });
mkdirSync("/tmp/tempo-staende", { recursive: true });
if (!existsSync(MD)) writeFileSync(MD, "| Station | Schritt | bedienbar s | gesamt s | Server | Übertr. | Anzeige | Hintergrund fertig s | Anfr. | MB | langsamste |\n|---|---|---|---|---|---|---|---|---|---|---|\n");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const sek = (ms) => (ms / 1000).toFixed(1);

// ---- Rechnet der Server noch? CPU-Zeit des Prozessbaums, je Probe in Kernen ----
const ticks = new Map();
function cpuKerne(dtMs) {
  if (!serverPid) return 0;
  const eltern = new Map();
  const zeit = new Map();
  for (const e of readdirSync("/proc")) {
    if (!/^\d+$/.test(e)) continue;
    try {
      const s = readFileSync(`/proc/${e}/stat`, "utf8");
      const f = s.slice(s.lastIndexOf(")") + 2).split(" ");
      eltern.set(+e, +f[1]);
      zeit.set(+e, +f[11] + +f[12]);
    } catch {
      /* Prozess gerade beendet */
    }
  }
  const baum = [serverPid];
  for (let i = 0; i < baum.length; i += 1) for (const [kind, el] of eltern) if (el === baum[i]) baum.push(kind);
  let summe = 0;
  for (const p of baum) {
    const neu = zeit.get(p) ?? 0;
    summe += Math.max(0, neu - (ticks.get(p) ?? (ticks.size ? 0 : neu)));
    ticks.set(p, neu);
  }
  return (summe * 10) / Math.max(1, dtMs);
}
const rechnet = []; // [von, bis]: Server rechnete (Prozessbaum über 0,2 Kerne; gebremst schafft ein Faden höchstens 0,37)
let cpuBeschaeftigtBis = 0;
let cpuZuletzt = Date.now();
let stille = 0;
setInterval(() => {
  const jetzt = Date.now();
  const kerne = cpuKerne(jetzt - cpuZuletzt);
  if (kerne > 0.2) cpuBeschaeftigtBis = jetzt;
  if (kerne > 0.2) rechnet.push([cpuZuletzt, jetzt]);
  cpuZuletzt = jetzt;
}, 500).unref();
void (async () => {
  for (;;) {
    const t = performance.now();
    await fetch(`${BASIS}/api/health`).then((r) => r.arrayBuffer()).catch(() => null);
    stille = Math.max(stille, performance.now() - t);
    await pause(250);
  }
})();

// In der Cloud liegt ein Chromium unter /opt/pw-browsers, auch wenn die Projektversion von Playwright eine andere erwartet.
const browser = await chromium.launch(existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
const messungen = [];
const roh = [];
const mitschnitt = [];
const fehler = [];
let kontext, seite, uhr, station = "";

async function neuerBrowser() {
  await kontext?.close();
  kontext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  uhr = await beobachte(kontext);
  // `--anfragen <datei>`: die API-Aufrufe je Schritt mit Abfrage und Inhalt, als Vorlage für die Klickfolge des Tempo-Wächters.
  if (args.anfragen)
    kontext.on("request", (r) => {
      const u = new URL(r.url());
      if (u.pathname.startsWith("/api/") && u.pathname !== "/api/health") roh.push({ m: r.method(), u: u.pathname + u.search, b: r.postData() });
    });
  seite = await kontext.newPage();
  seite.on("pageerror", (e) => fehler.push({ station, art: "pageerror", text: e.message.slice(0, 300) }));
  seite.on("console", (m) => m.type() === "error" && fehler.push({ station, art: "console", text: m.text().slice(0, 200) }));
  seite.on("response", (r) => r.status() >= 400 && r.url().includes("/api/") && fehler.push({ station, art: "api", text: `${r.status()} ${new URL(r.url()).pathname}` }));
  const cdp = await kontext.newCDPSession(seite);
  await cdp.send("Network.enable");
  // Leitung zu Hause: 50 Mbit/s herunter, 10 hinauf, 25 ms Laufzeit.
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: RTT, downloadThroughput: 50e6 / 8, uploadThroughput: 10e6 / 8 });
}

const sichtbar = (sel) => seite.locator(sel).first().isVisible().catch(() => false);
const tid = (id) => `[data-testid="${id}"]`;
const woche = (w) => () => sichtbar(`[data-woche="${w}"]`);

/** Ein gemessener Schritt: `tun` löst aus, `bereit` sagt, wann der nächste Klick möglich ist. */
async function schritt(name, tun, bereit) {
  uhr.fertig.length = 0;
  rechnet.length = 0;
  roh.length = 0;
  stille = 0;
  await seite.evaluate(() => (window.__olyLang = { summe: 0, max: 0 })).catch(() => {});
  const start = Date.now();
  let bedienbarAb = null;
  let ende = null;
  await tun();
  const verlauf = [];
  let letzteProbe = 0;
  for (;;) {
    await pause(150);
    const jetzt = Date.now();
    const ok = await bereit().catch(() => false);
    if (args.verlauf && jetzt - letzteProbe > 5000) {
      letzteProbe = jetzt;
      const p0 = performance.now();
      const antwortet = await Promise.race([seite.evaluate(() => 1).then(() => Math.round(performance.now() - p0)), pause(3000).then(() => "hängt")]).catch(() => "weg");
      const zeile = { t: Math.round((jetzt - start) / 1000), seiteMs: antwortet, offen: uhr.offen.size, fertig: uhr.fertig.length, serverRechnetVor: Math.round((Date.now() - cpuBeschaeftigtBis) / 1000), ok };
      verlauf.push(zeile);
      console.log("  ", JSON.stringify(zeile));
    }
    if (ok) bedienbarAb ??= jetzt;
    else bedienbarAb = null;
    const bild = await seite.evaluate(() => window.__olyBild).catch(() => jetzt);
    const zuletzt = Math.max(bild ?? 0, uhr.letzteAntwort, start);
    const laeuft = [...uhr.offen.values()].some((seit) => jetzt - seit < 120_000);
    if (ok && !laeuft && jetzt - zuletzt > RUHE_MS) { ende = zuletzt; break; }
    // Bild bewegt sich dauernd (Animation): dann zählt die letzte Antwort bzw. der Moment, ab dem man klicken kann.
    if (ok && !laeuft && jetzt - Math.max(bedienbarAb, uhr.letzteAntwort) > 8000) { ende = Math.max(bedienbarAb, uhr.letzteAntwort); break; }
    if (jetzt - start > HOECHSTENS_MS) throw new Error(`Zeitüberschreitung: ${name}`);
  }
  // Hintergrund: warten, bis der Server 3 s lang nicht mehr rechnet.
  while (serverPid && (Date.now() - cpuBeschaeftigtBis < 3000 || uhr.offen.size > 0) && Date.now() - start < HOECHSTENS_MS) await pause(300);
  const hintergrund = Math.max(ende, serverPid ? cpuBeschaeftigtBis : ende);
  const vorEnde = uhr.fertig.filter((a) => a.von < ende);
  const nurAnfragen = teile({ start, ende, anfragen: vorEnde, rtt: RTT });
  const t = teile({ start, ende, anfragen: [...vorEnde, ...rechnet.filter(([v, b]) => b > start && v < ende).map(([v, b]) => ({ von: v, bis: b, gesendet: v, antwort: b + RTT, rechnet: true }))], rtt: RTT });
  const lang = await seite.evaluate(() => window.__olyLang).catch(() => null);
  const langsam = [...uhr.fertig].sort((a, b) => b.bis - b.von - (a.bis - a.von)).slice(0, 3).map((a) => ({ methode: a.methode, pfad: a.pfad, ms: Math.round(a.bis - a.von), bytes: a.bytes, status: a.status }));
  const m = {
    station, name, start, ...(verlauf.length ? { verlauf } : {}),
    bedienbar: Math.round((bedienbarAb ?? ende) - start),
    gesamt: Math.round(t.gesamt), server: Math.round(t.server), uebertragung: Math.round(t.uebertragung), anzeige: Math.round(t.anzeige),
    hintergrundFertig: Math.round(hintergrund - start),
    anfragen: uhr.fertig.length,
    bytes: uhr.fertig.reduce((s, a) => s + Math.max(0, a.bytes), 0),
    serverStillMs: Math.round(stille),
    serverNurAnfragenMs: Math.round(nurAnfragen.server),
    browserLangeAufgaben: lang,
    langsam,
    alle: uhr.fertig.map((a) => ({ m: a.methode, p: a.pfad, ab: Math.round(a.von - start), ms: Math.round(a.bis - a.von), b: a.bytes, s: a.status })).filter((a) => a.p.startsWith("/api/") || a.ms > 500),
  };
  messungen.push(m);
  if (args.anfragen) {
    mitschnitt.push({ station, name, anfragen: [...roh] });
    writeFileSync(args.anfragen, JSON.stringify(mitschnitt, null, 1));
  }
  const kurz = langsam.map((l) => `${l.methode} ${l.pfad.split("?")[0]} ${sek(l.ms)} s/${(l.bytes / 1e6).toFixed(1)} MB`).join("; ");
  appendFileSync(MD, `| ${station} | ${name} | ${sek(m.bedienbar)} | ${sek(m.gesamt)} | ${sek(m.server)} | ${sek(m.uebertragung)} | ${sek(m.anzeige)} | ${sek(m.hintergrundFertig)} | ${m.anfragen} | ${(m.bytes / 1e6).toFixed(1)} | ${kurz} |\n`);
  console.log(`${station} · ${name}: ${sek(m.gesamt)} s (S ${sek(m.server)} Ü ${sek(m.uebertragung)} A ${sek(m.anzeige)}), Hintergrund ${sek(m.hintergrundFertig)} s, Browser blockiert ${sek(lang?.summe ?? 0)} s (längstens ${sek(lang?.max ?? 0)})`);
  writeFileSync(args.out ?? "/tmp/tempo.json", JSON.stringify({ messungen, fehler }, null, 1));
  await seite.screenshot({ path: `${BILDER}/${String(messungen.length).padStart(2, "0")}-${station}-${name.replace(/[^a-z0-9]+/gi, "_")}.png` });
}

const klick = (sel) => async () => {
  // Menüpunkte liegen im aufgeklappten Bereich der Leiste (2.1.): erst den Bereich überfahren.
  const nav = /foundation-nav-[\w]+/.exec(sel)?.[0];
  if (nav) await seite.locator(`[data-menue-bereich]:has([data-testid="${nav}"]) .oly-menue-knopf`).first().hover({ timeout: 60_000 });
  await seite.locator(sel).first().click({ timeout: 60_000 });
};
const knopf = (name) => () => seite.getByRole("button", { name }).first().click({ timeout: 60_000 });
const laden = () => sichtbar(tid("foundation-global-next-button"));
const oeffne = () => seite.goto(`${BASIS}/foundation`, { timeout: 300_000 });

/** Saison-Einstieg und Kalenderlauf wegklicken, wie ein Mensch, der weiter will. */
async function sichern(name) {
  if (!args.db) return;
  const Database = require("better-sqlite3");
  const db = new Database(args.db, { readonly: true });
  await db.backup(`/tmp/tempo-staende/${name}.sqlite`);
  db.close();
}

async function raeume() {
  const spaeter = seite.getByRole("button", { name: "Später" });
  if (await spaeter.first().isVisible().catch(() => false)) await schritt("Saison-Einstieg schließen", () => spaeter.first().click(), async () => !(await spaeter.first().isVisible()));
}

/** Eine Woche ohne Spiel beenden: „Fertig“, sonst „Die KI soll das machen“. */
async function wocheBeenden(name, bereit) {
  await raeume();
  const haupt = seite.locator(tid("wochen-knopf"));
  await haupt.waitFor({ timeout: 300_000 });
  const text = await haupt.innerText();
  const ki = seite.getByRole("button", { name: "Die KI soll das machen" });
  if (/fertig mit/i.test(text)) await schritt(`${name}: „Fertig“`, () => haupt.click(), bereit);
  else if (await ki.isEnabled().catch(() => false)) await schritt(`${name}: „KI soll das machen“`, () => ki.click(), bereit);
  else throw new Error(`Weder Fertig noch KI möglich (${text})`);
  await sichern(`nach-${name.replace(/ \(.*/, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`);
}

const STATIONEN = {
  async laden() {
    await neuerBrowser();
    await schritt("/foundation kalt laden", oeffne, laden);
    await schritt("/foundation neu laden", () => seite.reload({ timeout: 300_000 }), laden);
  },
  async preseason() {
    await seite.locator(tid("wochen-seite")).waitFor({ timeout: 300_000 }).catch(() => {});
    await wocheBeenden("Preseason Woche 1", woche("preseason-2"));
    await wocheBeenden("Preseason Woche 2 (KI-Käufe)", woche("preseason-3"));
    await wocheBeenden("Preseason Woche 3", () => sichtbar(".skal-woche"));
  },
  async winter() {
    await wocheBeenden("Winterpause Woche 1", woche("winterpause-2"));
    await wocheBeenden("Winterpause Woche 2", woche("winterpause-3"));
    await wocheBeenden("Winterpause Woche 3", () => sichtbar(".skal-woche"));
  },
  async postseason() {
    if (await sichtbar(tid("neue-saison-knopf"))) return schritt("„Saison 2 beginnen“", klick(tid("neue-saison-knopf")), woche("preseason-1"));
    if (await woche("postseason-1")()) await wocheBeenden("Postseason Woche 1 (Aufstiegsspiele)", woche("postseason-2"));
    // Der Abend geht beim Betreten der Woche von selbst auf; sonst per Knopf.
    await pause(3000);
    if (!(await sichtbar(tid("grosser-abend")))) await schritt("Woche 2: Abend öffnen", klick(tid("postseason-abend-oeffnen")), () => sichtbar(tid("abend-weiter")));
    for (const akt of [1, 2]) await schritt(`Woche 2: Abend Akt ${akt + 1}`, klick(tid("abend-weiter")), () => sichtbar(`${tid("grosser-abend")}[data-akt="${akt}"]`));
    await schritt("Woche 2: Abend beenden (Saisonwechsel)", klick(tid("abend-weiter")), woche("postseason-3"));
    await sichern("nach-postseason-woche-2");
    const ki = seite.getByRole("button", { name: "Die KI soll das machen" });
    if (await ki.isEnabled().catch(() => false)) {
      await schritt("Woche 3: „KI soll das machen“ (Nachfrage)", () => ki.click(), () => sichtbar(tid("postseason-ki-frage")));
      await schritt("Woche 3: KI entscheidet Verträge", klick(`${tid("postseason-ki-frage")} .dwo-haupt`), async () => !(await sichtbar(tid("postseason-ki-frage"))) && !(await sichtbar(tid("wochen-warten"))));
    }
    if (await sichtbar(tid("wochen-knopf"))) await wocheBeenden("Woche 3", () => sichtbar(tid("neue-saison-knopf")));
    await schritt("„Saison 2 beginnen“", klick(tid("neue-saison-knopf")), woche("preseason-1"));
  },
  async spieltag() {
    await raeume();
    await schritt("Startseite (Menü)", klick(tid("foundation-nav-homeV2")), () => sichtbar(".skal-woche"));
    await seite.mouse.move(900, 500);
    if (await sichtbar(tid("start-ansage-machen"))) {
      await schritt("Ansage öffnen", klick(tid("start-ansage-machen")), async () => !(await sichtbar(tid("start-ansage-machen"))));
      await schritt("Ansage → zum Kalender", knopf(/zum Kalender/), () => sichtbar(".skal-woche"));
      await seite.mouse.move(900, 500);
    }
    await schritt("Einsatzliste öffnen", knopf("Einsatzliste ansehen"), () => seite.getByRole("button", { name: "Beste Aufstellung" }).isEnabled({ timeout: 100 }));
    await schritt("Beste Aufstellung", knopf("Beste Aufstellung"), async () => /abgeben/i.test(await seite.locator(tid("foundation-global-next-button")).innerText()));
    await schritt("„Abgeben“ (Nachfrage)", klick(tid("foundation-global-next-button")), () => sichtbar('button:has-text("Abgeben und festlegen")'));
    await schritt("Abgeben und festlegen → Arena", klick('button:has-text("Abgeben und festlegen")'), () => sichtbar(tid("arena-vorstellung-quicksim")));
    const weiter = seite.locator(tid("oly-arena-buehne-weiter"));
    await schritt("Disziplin 1 Quick-Sim", klick(tid("arena-vorstellung-quicksim")), () => weiter.isVisible());
    await schritt("Weiter zu Disziplin 2", () => weiter.click(), () => sichtbar(tid("arena-vorstellung-quicksim")));
    await schritt("Disziplin 2 Quick-Sim", klick(tid("arena-vorstellung-quicksim")), () => weiter.isVisible());
    await schritt("Spieltagswertung", () => weiter.click(), () => sichtbar(tid("arena-finish-matchday")));
    const vorher = await seite.locator(tid("foundation-band-saison")).first().innerText().catch(() => "");
    await schritt("„Spieltag abschließen“", klick(tid("arena-finish-matchday")), async () => !(await sichtbar(tid("arena-finish-matchday"))));
    await raeume();
    await schritt("wieder Startseite", klick(tid("foundation-nav-homeV2")), () => sichtbar(".skal-woche"));
    console.log("Saisonanzeige vorher:", vorher.replace(/\n/g, " "));
  },
  async seiten() {
    await raeume();
    const nav = async (name, id, bereit = laden) => {
      await seite.mouse.move(900, 500);
      await schritt(name, klick(tid(`foundation-nav-${id}`)), async () => seite.url().includes(`view=${id}`) && (await bereit()));
    };
    await nav("Transfermarkt", "marketV2", () => sichtbar(tid("tm-verhandeln-oeffnen")));
    if (await sichtbar(tid("tm-verhandeln-oeffnen"))) await schritt("Verhandlungstisch öffnen", klick(tid("tm-verhandeln-oeffnen")), laden);
    await seite.keyboard.press("Escape");
    await oeffne();
    await seite.locator(tid("foundation-global-next-button")).waitFor({ timeout: 300_000 });
    await pause(5000);
    await raeume();
    await nav("Saisonstand", "seasonV2");
    await nav("Team/Kader", "teams");
    await nav("Training", "trainingCompact");
    await nav("Finanzen", "finances");
    await nav("Postfach", "inboxV2");
    await nav("Spielplan", "diszis");
  },
};

await neuerBrowser();
const wunsch = (args.stationen ?? "laden").split(",");
if (wunsch[0] !== "laden") {
  await oeffne();
  await seite.locator(tid("foundation-global-next-button")).waitFor({ timeout: 300_000 });
  await pause(8000);
}
for (const s of wunsch) {
  station = s;
  try {
    await STATIONEN[s]();
  } catch (e) {
    fehler.push({ station, art: "abbruch", text: e.message.slice(0, 600) });
    console.log(`ABBRUCH ${s}: ${e.message.slice(0, 600)}`);
    appendFileSync(MD, `| ${s} | ABBRUCH: ${e.message.split("\n")[0].slice(0, 200)} |\n`);
    await seite.screenshot({ path: `${BILDER}/abbruch-${s}.png` }).catch(() => {});
    break;
  } finally {
    await sichern(`nach-${s}`);
  }
}
writeFileSync(args.out ?? "/tmp/tempo.json", JSON.stringify({ messungen, fehler }, null, 1));
await browser.close();
process.exit(0);
