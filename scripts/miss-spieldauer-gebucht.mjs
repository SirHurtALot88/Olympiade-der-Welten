// ===================================================================================
// SPIELDAUER IM GEBUCHTEN FORMAT (30.11., docs/design/spieldauer-alle-formate-30-11.md). Nur Messwerkzeug, kein Motor-Eingriff.
//
// `miss-spieldauer.mjs` misst je Disziplin das Duell-Chassis der Motor-Seite. Die Arena der Liga zeigt aber teils etwas anderes:
//   - Mini-DM als Vierer-FFA mit Rundenshow (setTimeout, laeuft NICHT ueber Sim-Ticks; `done` wird nie gesetzt),
//   - Battlefield / Staffel / Takeshi als Vierer-Pod mit den vier echten Team-Kadern,
//   - die Kadergroesse k = 2..6 je Spiel (Spielplan-Slot), nicht fest 6,
//   - dazu die Format-Varianten (Hockey-Shootout, Basketball-Dreier, Gewichtheben-Schicht, Football-Goal-Line, Breaking-Gauntlet,
//     Spurt Hatz/HYROX, Climbing Standard), die ueber Messhebel der Motor-Seite zugeschaltet werden.
//
// Dieses Skript misst deshalb je FALL (Disziplin + Format + Pod-Art) und je Kadergroesse k:
//   * Wand   = Playwright-Uhr (page.clock): 60 Bilder/s virtuell, inklusive setTimeout-Shows, Pausen, Raffer, Bremse.
//              Vom Anpfiff (erster Tick bzw. Klick auf "Start" der Mini-DM-Show) bis `anpfiffStatus().done` bzw. Endstand-Tafel.
//   * 60stel = Sechzigstel bis vorbei() / 60 x ANZEIGE_BREMSE (Sonde `sondenLauf`), nur wo die Disziplin ueber Sim-Ticks laeuft.
//   Nicht enthalten: Anpfiff-Countdown, Vorstellung/Einlauf, Endstand-Nachlauf (fuer alle gleich).
//
// Aufruf:  node scripts/miss-spieldauer-gebucht.mjs [fall ...] [--k=2,4,6] [--saaten=1,7,42] [--engine=datei] [--json=datei]
//          [--ohne-60stel] [--liste]
//   --engine=datei  : andere Fassung der Engine (Variantenzweige: format-varianten-fundament-29-11, football-goalline-30-11).
//   Immer unter `flock /tmp/oly-aufnahme.lock` starten (Browser).
// ===================================================================================
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const SAATEN = flag("saaten", "1,7,42").split(",").map(Number);
const KS = flag("k", "2,4,6").split(",").map(Number);
const JSON_AUS = flag("json", null);
const ENGINE = flag("engine", null);
const OHNE_60 = args.includes("--ohne-60stel");
// Wanduhr ist langsam (ein Lauf ~20-60 s Rechenzeit): Standard nur fuer die ersten --uhr-n Saaten und die Kadergroessen --uhr-k
// (Mini-DM-FFA hat nur die Wanduhr und laeuft immer fuer alle k/Saaten). Die Sechzigstel-Sonde laeuft ueberall.
const UHR_N = Number(flag("uhr-n", "1"));
const UHR_K = flag("uhr-k", "6").split(",").map(Number);
const MAXTICKS = 60 * 1800;

// Die Faelle. `vor`: Quelltext einer Funktion (A, k) -> void, laeuft nach dem Laden (vor setDisc). `art`: duell | pod-bahn | pod-bf | mdffa.
// Die Format-Messhebel gibt es nur in den Variantenzweigen; fehlt einer, bricht der Fall mit klarer Meldung ab.
const FAELLE = {
  // ---- gebuchte Formate (Standard der Disziplin) ----
  "tdm":              { d: "tdm", art: "duell", beschr: "Gefecht bis zum Ende (tdmGefecht)" },
  "mini-dm":          { d: "mini-dm", art: "mdffa", beschr: "Vierer-FFA, Rundenshow" },
  "battlefield-pod":  { d: "battlefield", art: "pod-bf", beschr: "Vierer-Pod, Fuenf Punkte frei" },
  "battlefield-duell":{ d: "battlefield", art: "duell", beschr: "Duell (Referenz, in der Liga nicht gebucht)" },
  "basketball":       { d: "basketball", art: "duell", beschr: "Mannschaftsspiel" },
  "football":         { d: "football", art: "duell", beschr: "Mannschaftsspiel" },
  "hockey":           { d: "hockey", art: "duell", beschr: "Feldspiel (Rollen, Torwart)" },
  "gewichtheben":     { d: "gewichtheben", art: "duell", beschr: "Hantel-Duell" },
  "showcase":         { d: "showcase", art: "duell", beschr: "Auftritt, drei Runden" },
  "eiskunstlauf":     { d: "eiskunstlauf", art: "duell", beschr: "Auftritt" },
  "breaking":         { d: "breaking", art: "duell", beschr: "Tag-Team" },
  "wettessen":        { d: "wettessen", art: "duell", beschr: "Auftritt, drei Gaenge" },
  "speed-schach":     { d: "speed-schach", art: "duell", beschr: "Duell, drei Partien" },
  "i-spy":            { d: "i-spy", art: "duell", beschr: "Schatzsuche" },
  "tennis":           { d: "tennis", art: "duell", beschr: "Duell" },
  "fechten":          { d: "fechten", art: "duell", beschr: "Duell nach Bahnen" },
  // Ohne den Hebel waehlt der Motor das Spurt-Format aus der Saat (Hash): Saat 1 ergibt dann Hatz. Der Host setzt es ausdruecklich.
  "spurt":            { d: "spurt", art: "duell", beschr: "Huerdenlauf (klassisch)", vor: "(A,k)=>A.bahnFlags({spurtFormat:'klassisch'})" },
  "time-trial":       { d: "time-trial", art: "duell", beschr: "Zeitfahren, lange Strecke" },
  "climbing":         { d: "climbing", art: "duell", beschr: "Canyon, lange Route (Stempel climbingRoute)" },
  "staffel-pod":      { d: "staffel", art: "pod-bahn", beschr: "Vierer-Pod" },
  "takeshi-pod":      { d: "takeshis-castle", art: "pod-bahn", beschr: "Vierer-Pod, langer Kurs" },
  "staffel-duell":    { d: "staffel", art: "duell", beschr: "Duell (Referenz)" },
  "takeshi-duell":    { d: "takeshis-castle", art: "duell", beschr: "Duell (Referenz)" },
  // ---- Format-Varianten ----
  "hockey-shootout":  { d: "hockey", art: "duell", beschr: "Shootout", vor: "(A,k)=>A.hockeyModus({jeSeite:k})" },
  "basketball-dreier":{ d: "basketball", art: "duell", beschr: "Dreier-Shootout", vor: "(A,k)=>A.basketballFormat('dreier')" },
  "gewichtheben-schicht": { d: "gewichtheben", art: "duell", beschr: "Die Schicht", vor: "(A,k)=>A.gewichthebenFormat('schicht')" },
  "football-goalline":{ d: "football", art: "duell", beschr: "Goal-Line-Stand", vor: "(A,k)=>A.footballFormat('goalline')" },
  "breaking-gauntlet":{ d: "breaking", art: "duell", beschr: "Gauntlet", vor: "(A,k)=>A.breakingFormat('gauntlet')" },
  "spurt-hatz":       { d: "spurt", art: "duell", beschr: "Hatz", vor: "(A,k)=>A.bahnFlags({spurtFormat:'hatz'})" },
  "spurt-hyrox":      { d: "spurt", art: "duell", beschr: "HYROX", vor: "(A,k)=>A.bahnFlags({spurtFormat:'hyrox'})" },
  "climbing-kurz":    { d: "climbing", art: "duell", beschr: "Canyon, kurze Route (Rueckweg, 30.11.)", vor: "(A,k)=>A.climbingRoute('kurz')" },
  "climbing-standard":{ d: "climbing", art: "duell", beschr: "Standard (alte Wand, Bremse 1)", vor: "(A,k)=>A.bahnFlags({climbingFormat:'standard'})", bremse: 1 },
};
if (args.includes("--liste")) { for (const [n, f] of Object.entries(FAELLE)) console.log(n.padEnd(22), f.d.padEnd(16), f.art.padEnd(9), f.beschr); process.exit(0); }
const liste = args.filter((a) => !a.startsWith("--"));
const ziele = liste.length ? liste : Object.keys(FAELLE);
for (const z of ziele) if (!FAELLE[z]) { console.error("Unbekannter Fall:", z); process.exit(2); }

const ENGINE_QUELLE = readFileSync(ENGINE || path.join(PUBLIC, "mockups/battle-mode.engine.js"), "utf8");
function lies(name) {
  const start = ENGINE_QUELLE.indexOf(`const ${name}={`);
  if (start < 0) return {};
  const koerper = ENGINE_QUELLE.slice(start, ENGINE_QUELLE.indexOf("};", start)).split("\n").map((z) => z.replace(/\/\/.*$/, "")).join("\n");
  const aus = {};
  for (const m of koerper.matchAll(/(?:"([a-z-]+)"|([a-z]+))\s*:\s*([0-9]+(?:\.[0-9]+)?)/g)) aus[m[1] ?? m[2]] = Number(m[3]);
  return aus;
}
const BREMSE = lies("ANZEIGE_BREMSE");

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try {
      if (statSync(p).isDirectory()) p = path.join(p, "index.html");
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      if (p.endsWith("battle-mode.engine.js")) res.end(ENGINE_QUELLE); else createReadStream(p).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});

// Die vier echten Kader (Live-Abbild) fuer Pods und Mini-DM; Heim/Gast = Team 1 und 2, auf k Spieler gekuerzt (nach Eignung sortiert der Motor selbst).
function ladeFamilie() {
  const p = path.join(WURZEL, "data/generated/kaderfamilie-live-save.json");
  const v = JSON.parse(readFileSync(p, "utf8")).varianten;
  return [{ name: v[0].heimName, kader: v[0].heim }, { name: v[0].gastName, kader: v[0].gast },
    { name: v[1].heimName, kader: v[1].heim }, { name: v[1].gastName, kader: v[1].gast }];
}
const FAMILIE = ladeFamilie();
const median = (a) => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });

/** Init-Skript: der Kader-Umschlag, den der Host setzt (nur die Felder, die die Messung braucht). */
function umschlag(fall, k, saat) {
  const u = { seedByDisciplineId: {} };
  if (fall.art === "duell" && k) { u.heim = FAMILIE[0].kader.slice(0, k); u.gast = FAMILIE[1].kader.slice(0, k); }
  if (fall.art === "mdffa") { u.miniDmFfaTeams = FAMILIE.map((t) => ({ name: t.name, kader: t.kader })); u.miniDmFfaK = k; u.miniDmFfaSaat = saat; }
  return u;
}

async function oeffne(fall, k, saat, mitUhr) {
  const seite = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  if (mitUhr) await seite.clock.install({ time: new Date("2026-11-30T12:00:00Z") });
  await seite.addInitScript(({ u, saat, d }) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    window.__olyArenaKader = u; window.__olyArenaKader.seedByDisciplineId[d] = saat;
  }, { u: umschlag(fall, k, saat), saat, d: fall.d });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  if (mitUhr) { for (let i = 0; i < 600 && !(await seite.evaluate(() => !!(window.__arena && window.__arena.setDisc))); i++) await seite.clock.runFor(100); }
  else await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.sondenLauf, null, { timeout: 90000 });
  return seite;
}

/** Vorbereitung im Seitenkontext: Zuschlaege aus, Format-Hebel, Pod-Anzeige. Gibt "" oder eine Fehlermeldung zurueck. */
const VORBEREITEN = ({ fall, k, saat, familie }) => {
  const A = window.__arena;
  A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
  if (fall.vor) {
    try { const f = new Function("return " + fall.vor)(); f(A, k); } catch (e) { return "Hebel fehlt/Fehler: " + String(e).slice(0, 100); }
  }
  A.bahnPodAnzeigen && A.bahnPodAnzeigen(fall.d, null);
  if (fall.d === "battlefield" && A.battlefieldPodAnzeigen) A.battlefieldPodAnzeigen(null);
  if (fall.art === "pod-bahn") A.bahnPodAnzeigen(fall.d, { teams: familie, saat, k });
  if (fall.art === "pod-bf") A.battlefieldPodAnzeigen({ teams: familie, saat, k });
  window.__olyArenaKader.seedByDisciplineId[fall.d] = saat;
  A.setDisc(fall.d);
  return "";
};

async function uhrLauf(name, fall, k, saat) {
  const seite = await oeffne(fall, k, saat, true);
  try {
    const fehler = await seite.evaluate(VORBEREITEN, { fall, k, saat, familie: FAMILIE });
    if (fehler) return { fehler };
    await seite.evaluate((art) => {
      if (art === "mdffa") document.getElementById("mdffaStart").click();
      else { document.getElementById("t2").click(); document.getElementById("play").click(); }
    }, fall.art);
    let t = 0, anpfiff = null, schritt = 100;
    while (t < 1800 * 1000) {
      await seite.clock.runFor(anpfiff == null && fall.art !== "mdffa" ? 100 : 1000); t += anpfiff == null && fall.art !== "mdffa" ? 100 : 1000;
      const st = await seite.evaluate(() => ({ a: window.__arena.anpfiffStatus(), md: !!(document.getElementById("mdffaEndstand") && document.getElementById("mdffaEndstand").childElementCount > 0) }));
      if (anpfiff == null && (fall.art === "mdffa" || st.a.done || (st.a.laeuft && st.a.ticks > 0))) anpfiff = fall.art === "mdffa" ? 0 : t;
      if (fall.art === "mdffa" ? st.md : st.a.done) return { s: +((t - anpfiff) / 1000).toFixed(1) };
    }
    return { s: null };
  } finally { await seite.close().catch(() => {}); }
}

async function sechzigLauf(name, fall, k, saat) {
  const seite = await oeffne(fall, k, saat, false);
  try {
    const fehler = await seite.evaluate(VORBEREITEN, { fall, k, saat, familie: FAMILIE });
    if (fehler) return { fehler };
    const r = await seite.evaluate((MAXTICKS) => {
      const A = window.__arena; let ticks = 0;
      while (ticks < MAXTICKS) { A.sondenLauf(120); ticks += 120; if (A.vorbei()) break; }
      return { ticks, vorbei: A.vorbei() };
    }, MAXTICKS);
    if (!r.vorbei) return { s: null };
    return { s: +(r.ticks / 60 * (fall.bremse ?? (BREMSE[fall.d] || 1))).toFixed(1) };
  } finally { await seite.close().catch(() => {}); }
}

const ergebnis = { stand: new Date().toISOString().slice(0, 10), engine: ENGINE || "public/mockups/battle-mode.engine.js", saaten: SAATEN, ks: KS, faelle: {} };
try {
  for (const name of ziele) {
    const fall = FAELLE[name];
    const ks = fall.art === "pod-bahn" || fall.art === "pod-bf" || fall.art === "mdffa" || fall.art === "duell" ? KS : [null];
    const zeile = { disziplin: fall.d, art: fall.art, beschr: fall.beschr, bremse: fall.bremse ?? (BREMSE[fall.d] || 1), je_k: {} };
    for (const k of ks) {
      const wand = [], s60 = []; let fehler = null;
      for (const saat of SAATEN) {
        try {
          const uhrJa = fall.art === "mdffa" || (SAATEN.indexOf(saat) < UHR_N && (UHR_K.includes(k) || k == null));
          if (uhrJa) {
            const r = await uhrLauf(name, fall, k, saat);
            if (r.fehler) { fehler = r.fehler; break; }
            if (r.s != null) wand.push(r.s);
          }
          if (!OHNE_60 && fall.art !== "mdffa") { const q = await sechzigLauf(name, fall, k, saat); if (q.fehler) { fehler = q.fehler; break; } if (q.s != null) s60.push(q.s); }
        } catch (e) { fehler = String(e).slice(0, 120); break; }
      }
      zeile.je_k[k] = fehler ? { fehler } : { wandS: wand.length ? +median(wand).toFixed(0) : null, wandMin: wand.length ? Math.round(Math.min(...wand)) : null, wandMax: wand.length ? Math.round(Math.max(...wand)) : null,
        s60S: s60.length ? +median(s60).toFixed(0) : null, wand, s60 };
      const z = zeile.je_k[k];
      console.log(name.padEnd(22), ("k=" + k).padEnd(5), fehler ? "!! " + fehler : `Wand ${z.wandS ?? "-"} s (${z.wandMin ?? "-"}-${z.wandMax ?? "-"})  60stel ${z.s60S ?? "-"} s (${z.s60.join("/")})`);
    }
    ergebnis.faelle[name] = zeile;
  }
} finally {
  await browser.close(); server.close();
}
if (JSON_AUS) { mkdirSync(path.dirname(JSON_AUS), { recursive: true }); writeFileSync(JSON_AUS, JSON.stringify(ergebnis, null, 1) + "\n"); }
