// AUFNAHME FIGURGROESSE (18.12.): Vorher/Nachher-Bilder derselben Szene mit der alten und der neuen Groessenkurve (arena-engine/10-01 groesseFaktor).
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-figurgroesse.mjs <ordner> --disc=takeshi|showcase|tdm [--kurve=alt|neu] [--vp=1920x1080] [--dsf=1] [--saat=7]
// Kader: feste Mischung mit Groessen 1 bis 10 (alle mit voller PixelLab-Figur), damit der Unterschied sichtbar wird. Reine Anzeige: keine Wertung, kein Spielstand.
// Die alte Kurve kommt ueber window.__olyFigurGroesse = "alt" (vor dem Laden gesetzt); ohne Flag gilt die neue.
import { chromium } from "playwright";
import { existsSync, createReadStream, statSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { warteAufAnpfiff, sendungsrahmenAus } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".otf": "font/otf", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = args.find((a) => !a.startsWith("--")) || "/tmp/figurgroesse";
const DISC = flag("disc", "takeshi");
const KURVE = flag("kurve", "neu");
const [VW, VH] = flag("vp", "1920x1080").split("x").map(Number);
const DSF = Number(flag("dsf", "1"));
const SAAT = Number(flag("saat", "7"));
mkdirSync(OUT, { recursive: true });

// Heim: Groesse 1 bis 6, Gast: 7 bis 10 plus zwei Normale (alle mit voller Figur, s. scripts/baue-pruefkader-mit-bild.mjs)
const HEIM = ["Kloeschen", "Barkwing", "Conan", "Becky", "Akali", "A'Kalya"];
const GAST = ["Alarm", "Brontar", "Aegirion", "Galactus", "Abu-T", "Diana"];
const gr = Object.fromEntries(JSON.parse(readFileSync(path.join(WURZEL, "data/generated/oly-player-groesse.json"), "utf8")).map((p) => [p.name, p.groesse]));
const vorlage = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-mit-bild.json"), "utf8")).varianten[0].heim[1];
const spieler = (n, i) => ({ ...vorlage, n, id: "pk-" + i + "-" + n.toLowerCase().replace(/[^a-z]/g, ""), groesse: gr[n] });
const KADER = { heim: HEIM.map(spieler), gast: GAST.map((n, i) => spieler(n, i + 10)) };

const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const server = await new Promise((res) => { const s = createServer((req, rs) => { const u = new URL(req.url, "http://x"); let p = path.join(PUBLIC, decodeURIComponent(u.pathname)); try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); rs.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rs); } catch { rs.writeHead(404); rs.end(); } }).listen(0, "127.0.0.1", () => res(s)); });
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const konsole = [];
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF });
  const seite = await ctx.newPage();
  seite.on("pageerror", (e) => konsole.push("pageerror: " + e.message));
  seite.on("console", (m) => { if (m.type() === "error") konsole.push(m.text().slice(0, 240)); });
  await seite.addInitScript((k) => {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    if (k === "alt") window.__olyFigurGroesse = "alt";
    window.__rafStopp = false;
    const roh = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (window.__rafStopp ? 0 : roh(f));
  }, KURVE);
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  await seite.addStyleTag({ content: "#bbugcallout{display:none !important}" });
  const knipp = async (name) => {
    await seite.waitForTimeout(250);
    const ziel = path.join(OUT, `${DISC}-${KURVE}-${name}.png`);
    await seite.locator("#cv").screenshot({ path: ziel });
    console.log("bild", ziel);
  };
  if (DISC === "takeshi") {
    await seite.evaluate((k) => { const a = window.__arena; a.kaderSetzen(k); a.setDisc("takeshis-castle"); }, KADER);
    try { await seite.click("#t2", { timeout: 3000 }); } catch { /* schon offen */ }
    await seite.waitForTimeout(500);
    await seite.evaluate(() => { window.__rafStopp = true; });
    await seite.waitForTimeout(200);
    const P = await seite.evaluate(() => window.__arena.tkIsoPlan());
    const ev = (id) => P.ereignisse.find((e) => e.id === id);
    const szenen = [
      { name: "01-start", t: 0.6, kamera: "start" },
      { name: "02-gabelung", t: ev("gabelWahl").t0 + 2.2, kamera: "gabelung" },
      { name: "03-totale", t: ev("seil").t0 + 1.0, kamera: "totale2" },
      { name: "04-mauer", t: ev("raeuberC").t0 + 1.2 },
    ];
    for (const s of szenen) {
      let r = null;
      for (let i = 0; i < 80; i++) { r = await seite.evaluate((o) => window.__arena.tkIsoVorschau(o), { t: s.t, kamera: s.kamera, saat: SAAT }); if (r && r.bereit) break; await seite.waitForTimeout(250); }
      await seite.waitForTimeout(150);
      await seite.evaluate((o) => window.__arena.tkIsoVorschau(o), { t: s.t, kamera: s.kamera, saat: SAAT });
      await knipp(s.name);
    }
  } else {
    await seite.evaluate(([k, disc]) => {
      const a = window.__arena;
      if (a.arenaKern) a.arenaKern("neu");
      if (disc === "tdm" && a.tdmFormat) a.tdmFormat("respawn");
      a.kaderSetzen(k);
      a.setDisc(disc);
      if (disc === "showcase" && a.buehneJeSeiteQa) a.buehneJeSeiteQa(6);
    }, [KADER, DISC]);
    await seite.evaluate(() => document.getElementById("t2").click());
    await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: true });
    await seite.waitForTimeout(1500);
    await knipp("01-start");
    await seite.evaluate(() => document.getElementById("play").click());
    await warteAufAnpfiff(seite);
    for (const [i, warte] of [[2, 4000], [3, 6000], [4, 8000]]) {
      await seite.waitForTimeout(warte);
      const pausiert = await seite.evaluate(() => { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) { p.click(); return true; } return false; });
      await knipp("0" + i + "-lauf");
      if (pausiert) await seite.evaluate(() => document.getElementById("play").click());
    }
  }
} finally { await browser.close(); server.close(); }
console.log("konsole", JSON.stringify(konsole.slice(0, 8)));
