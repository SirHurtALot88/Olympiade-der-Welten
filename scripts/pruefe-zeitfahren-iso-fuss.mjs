// SONDE ZEITFAHREN ISO, FUSSLAGE (H2 Nachbesserung 2, 13.12.): ueber das ganze Rennen steht jeder angezeigte Laeuferfuss (Wartende, Laufende,
// Eingelaufene) innerhalb der gezeichneten Wegmaske der Welt Hoellenschlund; auf der Bruecke steht er auf Deckhoehe. Liest window.__arena.zfFussProbe()
// (arena-engine/64-06 -> 61-09), schreibt nichts. Aufruf: node scripts/pruefe-zeitfahren-iso-fuss.mjs [--tol=0.05] [--hoehe=0.4]   (Exit 1 bei Verstoss)
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const PUBLIC = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const flag = (n, d) => { const a = process.argv.find((x) => x.startsWith("--" + n + "=")); return a ? Number(a.slice(n.length + 3)) : d; };
const TOL = flag("tol", 0.05), HTOL = flag("hoehe", 0.4);
const server = await new Promise((r) => { const s = createServer((req, res) => { let p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://x").pathname)); if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
  try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); } }).listen(0, "127.0.0.1", () => r(s)); });
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
let ergebnis;
try {
  const seite = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  await seite.evaluate(() => window.__arena.setDisc("time-trial"));
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  await seite.evaluate(() => { window.__arena.zfAnsicht("iso"); window.__arena.zfIsoWelt("hoellenschlund"); });
  await seite.evaluate(() => {
    window.__fuss = { n: 0, st: {}, bruecke: 0, ids: new Set() };
    const reg = (st, v, key, id) => { const o = (window.__fuss.st[st] ||= { n: 0, maxDd: -1e9, maxH: 0, maxAbst: 0, schlimmster: null }); o.n++; if (v.dd > o.maxDd) { o.maxDd = v.dd; o.schlimmster = { id: v.id, pos: v.pos, dd: v.dd }; } o.maxH = Math.max(o.maxH, Math.abs(v.hAbw)); o.maxAbst = Math.max(o.maxAbst, v.abstand); };
    setInterval(() => { const p = window.__arena.zfFussProbe(); for (const v of p.laeufer) { reg(v.st, v); window.__fuss.n++; if (v.schlucht) { window.__fuss.bruecke++; window.__fuss.brueckeMaxH = Math.max(window.__fuss.brueckeMaxH || 0, Math.abs(v.hAbw)); } } }, 40);
  });
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  await seite.evaluate(() => window.__arena.testKader({ heim: ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"], gast: ["Camille", "Xelara", "Abu-T", "Akali", "Alyssa", "Amber"] }));
  const tempo = () => seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  for (let i = 0; i < 6 && !(await tempo()).includes("4×"); i++) await seite.evaluate(() => document.getElementById("spd").click());
  await seite.waitForFunction(() => window.__arena.zfProbe().done, null, { timeout: 900000, polling: 200 });
  await seite.waitForTimeout(1500);
  ergebnis = await seite.evaluate(() => ({ n: window.__fuss.n, st: window.__fuss.st, bruecke: window.__fuss.bruecke, brueckeMaxH: window.__fuss.brueckeMaxH || 0 }));
} finally { await browser.close(); server.close(); }
let fehler = 0;
for (const [st, o] of Object.entries(ergebnis.st)) { const ok = o.maxDd <= TOL && o.maxH <= HTOL; if (!ok) fehler++; console.log(`${ok ? "OK " : "FEHLER"} ${st.padEnd(5)} Proben ${String(o.n).padStart(6)}  groesster Randabstand dd ${o.maxDd.toFixed(3)} m (Soll <= ${TOL}, negativ = auf Pflaster)  groesste Hoehenabweichung ${o.maxH.toFixed(3)} m (Soll <= ${HTOL})  schlimmster ${JSON.stringify(o.schlimmster)}`); }
console.log(`Bruecke: ${ergebnis.bruecke} Proben ueber der Schlucht, groesste Hoehenabweichung zur Deckhoehe ${ergebnis.brueckeMaxH.toFixed(3)} m`);
if (!Object.keys(ergebnis.st).length || ergebnis.bruecke === 0) { console.log("FEHLER: keine Proben bzw. keine Laeufer auf der Bruecke"); fehler++; }
console.log(fehler ? "ERGEBNIS: VERSTOSS" : "ERGEBNIS: alle angezeigten Fuesse liegen innerhalb der Wegmaske");
process.exit(fehler ? 1 : 0);
