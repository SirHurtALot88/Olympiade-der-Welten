// ===================================================================================
// TEMPO JE DISZIPLIN (Punkt y, 28.11.) -- misst die GEZEIGTE Geschwindigkeit bei Tempo 1x.
// Nicht die Wertung: nur, wie schnell die Figuren auf dem Schirm laufen (Figurenhoehen/s),
// wie dicht der Ticker laeuft (Ereignisse/Minute) und wie lange die Anzeige insgesamt dauert.
//
// Aufruf: node scripts/miss-tempo-je-disziplin.mjs [disziplin ...] [--fenster=60] [--json=datei]
//         [--ohne-dauer]
//
// Messweg (keine Aenderung am Motor): der Quelltext der Engine wird beim Laden ueber page.route
// um EINE Zeile ergaenzt -- am Eingang von zeichnePixelFigur() ruft sie einen Haken, der je
// gezeichnetem Bild (Figur, Position, Figurenhoehe G*HOEHEN_BEZUG) in Sicht-Pixeln mitliest.
// Der Haken liest nur, schreibt nichts an Spieler-/Laeuferobjekte und ruft kein rr().
//
// Geschwindigkeit je Figur und Bild = Strecke seit dem letzten Bild / Zeit seit dem letzten Bild
// / Figurenhoehe. "Bewegt" heisst > 0,3 Figurenhoehen/s (ein stehender Spieler zaehlt nicht mit);
// Spruenge (> 25 Figurenhoehen/s, Respawn/Kamerawechsel) werden aussortiert. Berichtet werden
// Mittel und 95. Perzentil der bewegten Figuren sowie der Anteil bewegter Bilder.
// Anzeige-Dauer: erst `fenster` Sekunden bei 1x (dort wird gemessen), dann auf 4x gestellt bis
// zum Ende; Dauer = fenster + 4 x Restwandzeit (Tempo 4x rechnet je Bild vier Mal so viele Ticks).
// ===================================================================================
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);

export const ALLE = [
  "tdm", "mini-dm", "battlefield", "basketball", "football", "hockey",
  "gewichtheben", "showcase", "eiskunstlauf", "breaking", "wettessen", "speed-schach", "i-spy", "tennis", "fechten",
  "spurt", "time-trial", "climbing", "staffel", "takeshis-castle",
];

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".ttf": "font/ttf" };

function starteServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, "http://localhost");
      let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
      if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
      try {
        if (statSync(p).isDirectory()) p = path.join(p, "index.html");
        let koerper;
        if (p.endsWith("battle-mode.engine.js")) {
          // Messhaken: eine Zeile am Eingang von zeichnePixelFigur (nur Lesen).
          const q = readFileSync(ALT || p, "utf8");
          const ziel = "function zeichnePixelFigur(ctx,u,x,y,G,z,r0){";
          if (!q.includes(ziel)) throw new Error("zeichnePixelFigur nicht gefunden");
          koerper = q.replace(ziel, ziel + "if(globalThis.__spurHaken)globalThis.__spurHaken(ctx,u,x,y,G,HOEHEN_BEZUG);");
        }
        res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
        if (koerper != null) res.end(koerper); else createReadStream(p).pipe(res);
      } catch { res.writeHead(404); res.end("nicht gefunden"); }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.split("=")[1] : d; };
const FENSTER = Number(flag("fenster", 60));
const JSON_AUS = flag("json", null);
const SPUR = flag("spur", null);   // Dateiname: schreibt je Figur und Bild (t,x,y,Hoehe) -- zur Fehlersuche
const OHNE_DAUER = args.includes("--ohne-dauer");
const ALT = flag("engine-alt", null);   // Vorher-Stand der Engine (z.B. git show HEAD:public/mockups/battle-mode.engine.js)
const MAX_WAND_S = Number(flag("maxwand", 420));
// --pod (29.11., docs/design/spieldauer-runde2-29-11.md): Staffel/Takeshi als Vierer-Pod und der Battlefield-Pod mit der Kader-Familie
// (Live-Abbild) -- so zeigt die App diese drei an einem Spieltag. Ohne den Schalter das Duell wie bisher.
const POD = args.includes("--pod");
function ladePodKader() {
  const p = path.join(WURZEL, "data/generated/kaderfamilie-live-save.json");
  if (!existsSync(p)) return null;
  const v = JSON.parse(readFileSync(p, "utf8")).varianten;
  return [{ name: v[0].heimName, kader: v[0].heim }, { name: v[0].gastName, kader: v[0].gast },
    { name: v[1].heimName, kader: v[1].heim }, { name: v[1].gastName, kader: v[1].gast }];
}
const POD_TEAMS = POD ? ladePodKader() : null;
const liste = args.filter((a) => !a.startsWith("--"));
const ziele = liste.length ? liste : ALLE;

const haken = () => {
  // Laeuft im Seitenkontext.
  const S = { samples: [], letzte: new Map(), ereignisse: 0, bilder: 0 };
  globalThis.__spurS = S;
  globalThis.__spurAn = true;
  globalThis.__spurHaken = (ctx, u, x, y, G, H) => {
    if (!globalThis.__spurAn) return;
    const jetzt = performance.now();
    const m = ctx.getTransform();
    const hoehe = H * G;                       // Figurenhoehe in Zeichenkoordinaten
    const sicht = { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
    const hSicht = hoehe * Math.hypot(m.a, m.b);
    const k = (u.n || "") + "|" + (u.id ?? "");   // Stellvertreter-Objekte werden je Bild neu gebaut: nach Name+Id schluesseln
    // Zeitfenster statt Einzelbild: Buehnen-Figuren bewegen sich nur auf Ticks (bei Tempo-Faktor ungleich 1 nicht in jedem
    // Bild); ein Einzelbild-Quotient zeigte dann die Tickgeschwindigkeit statt der gezeigten. Messpunkt alle >= 250 ms.
    if (S.spur) (S.spur[k] ||= []).push([Math.round(jetzt), +x.toFixed(1), +y.toFixed(1), +hoehe.toFixed(1)]);
    const l = S.letzte.get(k);
    if (!l) { S.letzte.set(k, { t: jetzt, x, y, sx: sicht.x, sy: sicht.y, hoehe, hSicht }); return; }
    if (jetzt - l.t < 250) return;
    const dt = (jetzt - l.t) / 1000;
    if (dt < 0.6) S.samples.push({ n: u.n || String(u.id), dt,
      w: Math.hypot(x - l.x, y - l.y) / hoehe / dt,
      s: Math.hypot(sicht.x - l.sx, sicht.y - l.sy) / hSicht / dt });
    S.letzte.set(k, { t: jetzt, x, y, sx: sicht.x, sy: sicht.y, hoehe, hSicht });
  };
  const feed = document.getElementById("feed");
  if (feed) new MutationObserver((ms) => { for (const m of ms) S.ereignisse += m.addedNodes.length; }).observe(feed, { childList: true });
  const zaehl = () => { S.bilder++; requestAnimationFrame(zaehl); };
  requestAnimationFrame(zaehl);
};

const perzentil = (a, p) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const mittel = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const SPRUNG = 25, BEWEGT = 0.3;   // Sprung = Teleport (Respawn, Kamerawechsel); echte Spurts liegen darunter

function auswerten(S, sek) {
  const g = (feld) => {
    const alle = S.samples.map((s) => s[feld]);
    const ok = alle.filter((v) => v < SPRUNG);
    const bew = ok.filter((v) => v > BEWEGT);
    const lauf = ok.filter((v) => v > 1.0);
    return { lauf: +mittel(lauf).toFixed(2), laufAnteil: ok.length ? +(lauf.length / ok.length).toFixed(2) : 0, median: +perzentil(bew, 0.5).toFixed(2), mittel: +mittel(bew).toFixed(2), p95: +perzentil(bew, 0.95).toFixed(2), anteilBewegt: ok.length ? +(bew.length / ok.length).toFixed(2) : 0 };
  };
  const figuren = new Set(S.samples.map((s) => s.n)).size;
  return { welt: g("w"), sicht: g("s"), figuren, ereignisseProMin: +(S.ereignisse / sek * 60).toFixed(1),
    fps: +(S.bilder / sek).toFixed(0), proben: S.samples.length };
}

const server = await starteServer();
const port = server.address().port;
const SEITE = `http://127.0.0.1:${port}/mockups/battle-mode.html`;
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const ergebnis = {};
try {
  for (const d of ziele) {
    const seite = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const fehler = [];
    seite.on("pageerror", (e) => fehler.push(String(e)));
    try {
      await seite.goto(SEITE, { waitUntil: "domcontentloaded" });
      await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
      await seite.evaluate(haken);
      if (POD_TEAMS) await seite.evaluate(({ d, teams }) => {
        const A = window.__arena;
        if (d === "battlefield") A.battlefieldPodAnzeigen({ teams, saat: 1 }); else A.bahnPodAnzeigen(d, { teams, saat: 1 });
      }, { d, teams: POD_TEAMS });
      await seite.evaluate((x) => window.__arena.setDisc(x), d);
      await seite.evaluate(() => document.getElementById("t2").click());
      await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
      await seite.evaluate(() => { globalThis.__spurAn = false; });
      await seite.evaluate(() => document.getElementById("play").click());
      await warteAufAnpfiff(seite);
      const t0 = Date.now();
      await seite.evaluate((spur) => { const S = globalThis.__spurS; S.samples.length = 0; S.ereignisse = 0; S.bilder = 0; S.letzte.clear(); S.spur = spur ? {} : null; globalThis.__spurAn = true; }, !!SPUR);
      let vorbei = false;
      while ((Date.now() - t0) / 1000 < FENSTER) {
        await seite.waitForTimeout(500);
        if (await seite.evaluate(() => window.__arena.anpfiffStatus().done)) { vorbei = true; break; }
      }
      const sek = (Date.now() - t0) / 1000;
      const S = await seite.evaluate(() => { globalThis.__spurAn = false; const S = globalThis.__spurS; return { samples: S.samples, ereignisse: S.ereignisse, bilder: S.bilder, spur: S.spur || null }; });
      if (SPUR && S.spur) writeFileSync(SPUR, JSON.stringify(S.spur));
      const z = auswerten(S, sek); if (process.env.HISTO) { const w = S.samples.map((s) => s.w); const b = [0,0.1,0.3,0.6,1,2,3,5,8,1e9]; console.log("histo", b.slice(0,-1).map((lo,i)=>lo+"-"+b[i+1]+":"+w.filter((v)=>v>=lo&&v<b[i+1]).length).join(" ")); }
      let dauer = null;
      if (vorbei) dauer = +sek.toFixed(0);
      else if (!OHNE_DAUER) {
        for (let i = 0; i < 4; i++) {
          const tx = await seite.evaluate(() => document.getElementById("spd").textContent);
          if (/4/.test(tx)) break;
          await seite.evaluate(() => document.getElementById("spd").click());
        }
        const t1 = Date.now();
        while (!(await seite.evaluate(() => window.__arena.anpfiffStatus().done))) {
          await seite.waitForTimeout(500);
          if ((Date.now() - t1) / 1000 > MAX_WAND_S) break;
        }
        const rest = (Date.now() - t1) / 1000;
        const ok = await seite.evaluate(() => window.__arena.anpfiffStatus().done);
        dauer = ok ? +(sek + rest * 4).toFixed(0) : null;
      }
      ergebnis[d] = { ...z, dauerS: dauer, fehler: fehler.length };
      console.log(d.padEnd(16), JSON.stringify(ergebnis[d]));
    } catch (e) {
      ergebnis[d] = { fehlerText: String(e).slice(0, 200) };
      console.log(d.padEnd(16), "FEHLER", String(e).slice(0, 200));
    } finally { await seite.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
if (JSON_AUS) { mkdirSync(path.dirname(JSON_AUS), { recursive: true }); writeFileSync(JSON_AUS, JSON.stringify(ergebnis, null, 1)); }
