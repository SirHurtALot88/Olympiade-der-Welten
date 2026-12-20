// AUFNAHME ZEITFAHR-ETAPPE DER RUNDFAHRT (R4, 19.12.): zwei Bilder aus der Motor-Seite (public/mockups/battle-mode.html, 1920x1080, ohne Dev-Server), dazu bericht.json/bericht.md.
//   1. einzelstart   die Etappe ist eine Zeitfahr-Etappe: einer nach dem anderen auf der Strecke, mindestens zwei laufen, die uebrigen warten noch am Start
//   2. nach-dem-ersten-ziel  drei sind im Ziel (Hot Seat mit Bestzeit), die anderen noch unterwegs; die Kamera steht bei der Gruppe dahinter, nicht an der Linie
// Aufruf: flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-etappe-r4.mjs <ausgabeordner> [--saat=7] [--typ=flach] [--gebiet=frostpass] [--abschnitte] [--lang]
// Zeitfahr-Etappe ist hier Etappe 1 des Satzes. Reine Anzeige und Werkzeug, keine Wertung, kein Spielstand.
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) || "/tmp/zeitfahr-etappe-r4");
const SAAT = Number(flag("saat", "7")), TYP = flag("typ", "flach"), GEBIET = flag("gebiet", "frostpass"), MODUS = "team", ABSCHNITTE = args.includes("--abschnitte"), LANG = args.includes("--lang");   // --lang (20.12.): Stempel zeitfahrenEtappenLaenge = lang (nur mit --abschnitte)
const KULISSE = { hoellenschlund: "etappe-vulkan", frostpass: "bergzeitfahren-alpen", wuestenpfad: "wueste-hitze", moorwald: "etappe-mittelgebirge" }[GEBIET];
const VW = 1920, VH = 1080;
mkdirSync(OUT, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost"); let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const T00 = Date.now(); const bericht = { saat: SAAT, typ: TYP, gebiet: GEBIET, modus: MODUS, abschnitte: ABSCHNITTE, lang: LANG, bilder: [], konsole: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const s = await ctx.newPage();
  s.on("pageerror", (e) => bericht.konsole.push("pageerror: " + e.message)); s.on("crash", () => console.log("SEITE ABGESTUERZT")); s.on("close", () => console.log("SEITE ZU nach " + Math.round((Date.now() - T00) / 1000) + " s")); s.on("console", (m) => { if (m.type() === "error") console.log("KONSOLE " + m.text().slice(0, 200)); });
  await s.addInitScript((saat) => { window.AudioContext = undefined; window.webkitAudioContext = undefined; window.__olyArenaKader = { seedByDisciplineId: { "time-trial": saat } }; }, SAAT);
  await s.route("**/mockups/battle-mode.html*", async (r) => { const t = await (await r.fetch()).text(); await r.fulfill({ contentType: "text/html", body: t.replace('<canvas id="cv" width="1240" height="470">', `<canvas id="cv" width="${VW}" height="${VH}">`) }); });
  await s.addInitScript((g) => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = `#cv{position:fixed!important;left:0!important;top:0!important;z-index:99999!important;width:${g[0]}px!important;height:${g[1]}px!important;max-width:none!important}`; document.head.appendChild(st); }); }, [VW, VH]);
  await s.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await s.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  const satz = [{ art: "zeitfahren", typ: TYP, gebiet: GEBIET, modus: MODUS }, { art: "feld", typ: "kopfstein", gebiet: GEBIET === "moorwald" ? "frostpass" : "moorwald", modus: MODUS }, { art: "feld", typ: "flach", gebiet: GEBIET === "wuestenpfad" ? "frostpass" : "wuestenpfad", modus: MODUS }];
  await s.evaluate((a) => { const A = window.__arena; A.bahnKontakt("neu"); if (a.ab) A.streckenAbschnitte(true); if (a.lang) A.zeitfahrenEtappenLaenge(true); A.zeitfahrenRundfahrt(a.satz); A.kulisseQa(a.kulisse); }, { satz, kulisse: KULISSE, ab: ABSCHNITTE, lang: LANG });
  await s.evaluate(() => window.__arena.setDisc("time-trial"));
  await s.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(s, { countdown: true, finale: true, nachlauf: false });
  await s.evaluate((k) => window.__arena.kulisseQa(k), KULISSE);
  await s.evaluate(() => window.__arena.zfAnsicht("iso"));
  await s.evaluate((w) => window.__arena.zfIsoWelt(w), GEBIET);
  await s.evaluate((x) => window.__arena.saatQa(x), SAAT);
  await s.evaluate(() => window.__arena.zfAnsicht("iso"));
  await s.evaluate((w) => window.__arena.zfIsoWelt(w), GEBIET);
  await s.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(s);
  await s.evaluate(() => window.__arena.testKader({ heim: ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"], gast: ["Camille", "Xelara", "Abu-T", "Akali", "Alyssa", "Amber"] }));
  const tempo = () => s.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  for (let i = 0; i < 6 && !(await tempo()).includes("1×"); i++) await s.evaluate(() => document.getElementById("spd").click());
  const LIES = () => s.evaluate(() => { const A = window.__arena, p = A.zfProbe(), i = A.zfIsoProbe(); return { rennT: p.rennT, done: p.done, wind: A.zfWindschatten(), laeufer: p.laeufer.map((l) => ({ id: l.id, n: l.n, pos: l.pos, fertig: l.fertig, startT: l.startT })), bild: (i.bild || []).map((q) => [q.id, q.x, q.y]), einstellung: i.einstellung, stufe: i.stufe }; });
  const pause = () => s.evaluate(() => document.getElementById("play").click());
  const imBild = (st, id) => { const q = st.bild.find((x) => x[0] === id); return !!q && q[1] > 60 && q[1] < VW - 60 && q[2] > 120 && q[2] < VH - 160; };
  const einblenden = (text) => s.evaluate((t) => { let d = document.getElementById("r4-aufnahme"); if (!d) { d = document.createElement("div"); d.id = "r4-aufnahme"; d.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:100000;background:rgba(10,12,16,.82);color:#f4e6c4;font:600 22px/1.3 'Barlow Condensed',sans-serif;padding:8px 18px;border:1px solid rgba(244,230,196,.5);border-radius:6px;white-space:pre"; document.body.appendChild(d); } d.textContent = t; }, text);
  const weg = () => s.evaluate(() => document.getElementById("r4-aufnahme")?.remove());
  const schiess = async (name, was, extra) => { await s.mouse.move(2, 2); const st = await LIES(); await s.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 88 }); bericht.bilder.push({ datei: `${name}.jpg`, name, was, rennT: +st.rennT.toFixed(2), einstellung: st.einstellung, wind: st.wind, ...(extra || {}) }); return st; };
  const t0 = Date.now(); let startGeschossen = false, zielGeschossen = false;
  while (!zielGeschossen && Date.now() - t0 < 240000) {
    await s.waitForTimeout(100);
    const st = await LIES();
    if (st.done) { console.log("Rennen zu Ende ohne alle Bilder"); break; }
    const gestartet = st.laeufer.filter((l) => (l.startT || 0) <= st.rennT), laufend = gestartet.filter((l) => l.fertig == null), fertig = st.laeufer.filter((l) => l.fertig != null);
    if (!bericht.startFolge && gestartet.length === 12) bericht.startFolge = [...st.laeufer].sort((a, b) => a.startT - b.startT).map((l) => ({ n: l.n, startT: +l.startT.toFixed(2) }));
    if (!startGeschossen && laufend.length >= 3 && gestartet.length <= 7 && laufend.filter((l) => imBild(st, l.id)).length >= 2) { await pause(); await einblenden(`Zeitfahr-Etappe · Einzelstart: ${gestartet.length} von 12 gestartet, ${laufend.length} unterwegs, ${12 - gestartet.length} warten`); await schiess("einzelstart", `Einzelstart: ${gestartet.length} von 12 gestartet, ${laufend.length} unterwegs, ${12 - gestartet.length} warten noch`, { gestartet: gestartet.length, laufend: laufend.length }); await weg(); startGeschossen = true; await pause(); continue; }
    if (startGeschossen && fertig.length >= 3 && fertig.length <= 8 && laufend.length >= 2) { await pause(); await schiess("nach-dem-ersten-ziel", `Die ersten sind im Ziel (${fertig.length} von 12, Hot Seat zeigt die Bestzeit), ${laufend.length} noch unterwegs`, { fertig: fertig.length, laufend: laufend.length }); zielGeschossen = true; await pause(); }
  }
  const stand = await s.evaluate(() => window.__arena.zeitfahrenRundfahrtStand());
  bericht.etappe = stand && stand.etappe; bericht.strecke = stand && stand.strecke; bericht.satz0 = stand && stand.satz && stand.satz[0];
} finally { await browser.close(); server.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
writeFileSync(path.join(OUT, "bericht.md"), `# Zeitfahr-Etappe, Aufnahme R4\n\nSaat ${SAAT}, ${TYP}, ${GEBIET}${ABSCHNITTE ? ", Abschnitte" : ""}; Strecke ${JSON.stringify(bericht.strecke)}\n\n` + bericht.bilder.map((b) => `- **${b.datei}** (Rennuhr ${b.rennT} s): ${b.was}`).join("\n") + (bericht.startFolge ? `\n\nStartfolge: ` + bericht.startFolge.map((x) => `${x.n} ${x.startT}`).join(", ") : "") + (bericht.konsole.length ? `\n\nKonsole: ${bericht.konsole.join("; ")}` : "") + "\n");
console.log(JSON.stringify(bericht.bilder.map((b) => b.datei)), bericht.konsole.length ? bericht.konsole : "keine Konsolenfehler");
