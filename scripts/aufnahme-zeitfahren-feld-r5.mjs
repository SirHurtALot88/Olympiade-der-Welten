// AUFNAHME FELD-ETAPPE DER RUNDFAHRT (R5, 15.12.): drei Bilder aus der Motor-Seite (public/mockups/battle-mode.html, 1920x1080, ohne Dev-Server), dazu bericht.json/bericht.md.
//   1. feld        das Feld kurz nach dem Start, alle zwoelf im Bild
//   2. windschatten ein Paar im Windschatten mit dem Abstand der Fuesse in Metern (Sonde __arena.zfWindschatten, derselbe Wert wie die Rechnung), Einblendung nur im Bild
//   3. zieleinlauf  der Zieleinlauf im Feld (der Fuehrende kurz vor der Linie, danach ein zweites Bild mit der Gruppe)
// Aufruf: flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-feld-r5.mjs <ausgabeordner> [--saat=7] [--typ=flach] [--gebiet=frostpass] [--modus=team|solo] [--abschnitte] [--ziel-n=<Name>]
// Reine Anzeige und Werkzeug, keine Wertung, kein Spielstand.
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
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) || "/tmp/feld-r5");
const SAAT = Number(flag("saat", "7")), TYP = flag("typ", "flach"), GEBIET = flag("gebiet", "frostpass"), MODUS = flag("modus", "team"), ABSCHNITTE = args.includes("--abschnitte");
const KULISSE = { hoellenschlund: "etappe-vulkan", frostpass: "bergzeitfahren-alpen", wuestenpfad: "wueste-hitze", moorwald: "etappe-mittelgebirge" }[GEBIET];
const ZIEL_N = flag("ziel-n", "");   // Name eines Laeufers: das Zieleinlauf-Bild entsteht, wenn er (und damit seine Gruppe) an der Linie ist; die Kamera folgt ihm (nur mit --abschnitte, Messhebel zfAbschnitteQa)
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
const T00 = Date.now(); const bericht = { saat: SAAT, typ: TYP, gebiet: GEBIET, modus: MODUS, abschnitte: ABSCHNITTE, bilder: [], konsole: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const s = await ctx.newPage();
  s.on("pageerror", (e) => bericht.konsole.push("pageerror: " + e.message)); s.on("crash", () => console.log("SEITE ABGESTUERZT")); s.on("close", () => console.log("SEITE ZU nach " + Math.round((Date.now() - T00) / 1000) + " s")); s.on("console", (m) => { if (m.type() === "error") console.log("KONSOLE " + m.text().slice(0, 200)); });
  await s.addInitScript((saat) => { window.AudioContext = undefined; window.webkitAudioContext = undefined; window.__olyArenaKader = { seedByDisciplineId: { "time-trial": saat } }; }, SAAT);
  await s.route("**/mockups/battle-mode.html*", async (r) => { const t = await (await r.fetch()).text(); await r.fulfill({ contentType: "text/html", body: t.replace('<canvas id="cv" width="1240" height="470">', `<canvas id="cv" width="${VW}" height="${VH}">`) }); });
  await s.addInitScript((g) => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = `#cv{position:fixed!important;left:0!important;top:0!important;z-index:99999!important;width:${g[0]}px!important;height:${g[1]}px!important;max-width:none!important}`; document.head.appendChild(st); }); }, [VW, VH]);
  await s.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await s.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  const satz = [{ art: "feld", typ: TYP, gebiet: GEBIET, modus: MODUS }, { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: MODUS }, { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: MODUS }];
  await s.evaluate((a) => { const A = window.__arena; A.bahnKontakt("neu"); if (a.ab) A.streckenAbschnitte(true); A.zeitfahrenRundfahrt(a.satz); A.kulisseQa(a.kulisse); }, { satz, kulisse: KULISSE, ab: ABSCHNITTE });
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
  const einblenden = (text) => s.evaluate((t) => { let d = document.getElementById("r5-aufnahme"); if (!d) { d = document.createElement("div"); d.id = "r5-aufnahme"; d.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:100000;background:rgba(10,12,16,.82);color:#f4e6c4;font:600 22px/1.3 'Barlow Condensed',sans-serif;padding:8px 18px;border:1px solid rgba(244,230,196,.5);border-radius:6px;white-space:pre"; document.body.appendChild(d); } d.textContent = t; }, text);
  const weg = () => s.evaluate(() => document.getElementById("r5-aufnahme")?.remove());
  const schiess = async (name, was, extra) => { await s.mouse.move(2, 2); const st = await LIES(); await s.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 88 }); bericht.bilder.push({ datei: `${name}.jpg`, name, was, rennT: +st.rennT.toFixed(2), einstellung: st.einstellung, wind: st.wind, ...(extra || {}) }); return st; };
  const t0 = Date.now(); let feldGeschossen = false, windGeschossen = false, zielGeschossen = false, besteWind = null;
  while (!zielGeschossen && Date.now() - t0 < 300000) {
    await s.waitForTimeout(120);
    const st = await LIES();
    if (st.done) { console.log('Rennen zu Ende ohne alle Bilder'); break; }
    if (st.done) break;
    const fahrend = st.laeufer.filter((l) => l.fertig == null && (l.startT || 0) <= st.rennT);
    const fuehrer = Math.max(0, ...fahrend.map((l) => l.pos));
    if (!feldGeschossen && fahrend.length === 12 && fuehrer >= 0.07 && fahrend.filter((l) => imBild(st, l.id)).length >= 11) { await pause(); await schiess("feld", "Das Feld kurz nach dem Start (Führender bei " + Math.round(fuehrer * 100) + " %)"); feldGeschossen = true; await pause(); continue; }
    if (feldGeschossen && !windGeschossen && st.wind.length) {
      // Die Kamera folgt dem Nutzer eines Windschattens (Messhebel nur fuer die Aufnahme), damit das Paar im Bild steht und nichts davor haengt.
      const senkrecht = (w) => { const a = st.bild.find((x) => x[0] === w.id), b = st.bild.find((x) => x[0] === w.vm); return !!a && !!b && Math.abs(a[2] - b[2]) >= 0.8 * Math.abs(a[1] - b[1]) && a[2] > b[2]; };   // im Bild steht der Nutzer UNTER dem Vordermann (Weg fuehrt nach hinten weg), also wirklich hintereinander
      const wopt = st.wind.filter((w) => w.abstandM <= 1.5 && w.abstandM >= 0.8 && w.seitM <= 0.35 && senkrecht(w));
      const paar = wopt.find((w) => imBild(st, w.id) && imBild(st, w.vm)) || null;
      if (paar && fuehrer > 0.25 && fuehrer < 0.85 && st.stufe !== "weit") { besteWind = paar; await pause(); await einblenden(`Windschatten: ${paar.n} hinter ${paar.vmN}, ${String(paar.abstandM).replace(".", ",")} m${paar.feld ? " · im Feld" : " · am Hinterrad"} · verbraucht ${Math.round(paar.verbrauch * 100)} %`); await schiess("windschatten", "Windschatten mit Abstand in Metern", { paar }); await weg(); windGeschossen = true; await pause(); continue; }
    }
    if (windGeschossen && ZIEL_N && fuehrer >= 0.6 && !bericht.kameraFolgt) { await s.evaluate((n) => window.__arena.zfAbschnitteQa({ fokus: n }), ZIEL_N); bericht.kameraFolgt = ZIEL_N; }
    const zielPos = ZIEL_N ? (st.laeufer.find((l) => l.n === ZIEL_N) || { pos: 0 }).pos : fuehrer;
    if (windGeschossen && zielPos >= 0.985) { await pause(); await schiess("zieleinlauf-1", "Zieleinlauf im Feld: der Führende vor der Linie"); await pause(); await s.waitForTimeout(900); await pause(); await schiess("zieleinlauf-2", "Zieleinlauf im Feld: die Gruppe danach"); zielGeschossen = true; await pause(); }
  }
  const stand = await s.evaluate(() => window.__arena.zeitfahrenRundfahrtStand());
  bericht.etappenZeiten = stand && stand.etappenZeiten;
} finally { await browser.close(); server.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
writeFileSync(path.join(OUT, "bericht.md"), `# Feld-Etappe, Aufnahme R5\n\nSaat ${SAAT}, ${TYP}, ${GEBIET}, Modus ${MODUS}${ABSCHNITTE ? ", Abschnitte" : ""}\n\n` + bericht.bilder.map((b) => `- **${b.datei}** (Rennuhr ${b.rennT} s): ${b.was}${b.paar ? `. ${b.paar.n} hinter ${b.paar.vmN}, Abstand ${b.paar.abstandM} m, ${b.paar.feld ? "im Feld" : "am Hinterrad"}, Verbrauch ${Math.round(b.paar.verbrauch * 100)} %` : ""}`).join("\n") + (bericht.konsole.length ? `\n\nKonsole: ${bericht.konsole.join("; ")}` : "") + "\n");
console.log(JSON.stringify(bericht.bilder.map((b) => b.datei)), bericht.konsole.length ? bericht.konsole : "keine Konsolenfehler");
