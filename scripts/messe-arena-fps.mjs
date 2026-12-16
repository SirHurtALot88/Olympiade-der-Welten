// BILDRATE DER ARENA (16.12.): misst in der Motor-Seite public/mockups/battle-mode.html (ohne Dev-Server) die Bildrate und, mit --profil, die teuersten Funktionen.
//   node scripts/messe-arena-fps.mjs --disz=time-trial|tdm [--breite=1920|2560] [--sek=15] [--profil] [--bild=<datei.png>] [--tempo=1|2|4]
//   --nop=drawImage,fill,... macht diese Canvas-Methoden zu Leerlauf (nur zum Eingrenzen der Kosten; die Anzeige ist dann kaputt, die Rechnung nicht).
//   --css="<regeln>" haengt Versuchs-CSS an die Seite (z. B. "*{backdrop-filter:none!important}"), nur zum Eingrenzen der Kosten.
// Reine Messung, nichts am Spiel wird veraendert. Chromium ohne GPU (Software-Zeichnen): die Zahlen sind absolut pessimistischer als bei Chris, aber vorher/nachher vergleichbar.
import { createReadStream, existsSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const hat = (n) => args.includes("--" + n);
const DISZ = flag("disz", "time-trial"), VW = Number(flag("breite", "1920")), VH = Math.round(VW * 9 / 16), SEK = Number(flag("sek", "15")), TEMPO = Number(flag("tempo", "1"));
const { chromium } = await import("playwright");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost"); let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const s = await ctx.newPage();
  await s.addInitScript((nop) => { for (const k of nop) CanvasRenderingContext2D.prototype[k] = function () {}; window.AudioContext = undefined; window.webkitAudioContext = undefined; }, flag("nop", "").split(",").filter(Boolean));
  await s.route("**/mockups/battle-mode.html*", async (r) => { const t = await (await r.fetch()).text(); await r.fulfill({ contentType: "text/html", body: t.replace('<canvas id="cv" width="1240" height="470">', `<canvas id="cv" width="${VW}" height="${VH}">`) }); });
  await s.addInitScript((g) => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = (g[2]||"") + `#cv{position:fixed!important;left:0!important;top:0!important;z-index:99999!important;width:${g[0]}px!important;height:${g[1]}px!important;max-width:none!important}`; document.head.appendChild(st); }); }, [VW, VH, flag("css", "")]);
  await s.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html${DISZ === "tdm" ? "#t2" : ""}`, { waitUntil: "domcontentloaded" });
  await s.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  await s.evaluate((d) => { const A = window.__arena; if (d === "tdm") { if (A.arenaKern) A.arenaKern("neu"); if (A.tdmFormat) A.tdmFormat("respawn"); } A.setDisc(d); if (d === "time-trial" && A.zfAnsicht) { A.zfAnsicht("iso"); } }, DISZ);
  await s.waitForTimeout(1500);
  await s.evaluate(() => document.getElementById("t2")?.click());
  await sendungsrahmenAus(s, { countdown: true, finale: true, nachlauf: false });
  await s.evaluate((t) => { const sp = document.getElementById("spd"); for (let i = 0; i < 8 && !new RegExp(t + "×").test(sp.textContent || ""); i++) sp.click(); }, TEMPO);
  await s.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(s);
  await s.waitForTimeout(2000);
  // Bildzaehler: Abstand der requestAnimationFrame-Aufrufe und Dauer des Zeichnens (draw) -- ueber Wrapper am Canvas-Kontext gemessen nicht moeglich, darum rAF-Abstand
  await s.evaluate(() => { const S = (window.__fps = { t: [], l: performance.now() }); const f = (ts) => { S.t.push(ts); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const cdp = hat("profil") ? await ctx.newCDPSession(s) : null;
  if (cdp) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
  await s.waitForTimeout(SEK * 1000);
  let prof = null; if (cdp) prof = (await cdp.send("Profiler.stop")).profile;
  const t = await s.evaluate(() => window.__fps.t);
  const dts = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
  const mittel = (t.at(-1) - t[0]) / (t.length - 1), p95 = dts[Math.floor(dts.length * 0.95)], max = dts.at(-1);
  console.log(`${DISZ} ${VW}x${VH} Tempo ${TEMPO}x: ${(1000 / mittel).toFixed(1)} Bilder/s (Mittel ${mittel.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms, max ${max.toFixed(0)} ms, ${t.length} Bilder in ${SEK} s)`);
  if (flag("bild", "")) { await s.mouse.move(2, 2); const c = await ctx.newCDPSession(s); const r = await c.send("Page.captureScreenshot", { format: "png" }); writeFileSync(flag("bild", ""), Buffer.from(r.data, "base64")); }
  if (prof) {
    const knoten = new Map(prof.nodes.map((n) => [n.id, n])); const selbst = new Map(); const dt = prof.timeDeltas;
    prof.samples.forEach((id, i) => selbst.set(id, (selbst.get(id) || 0) + (dt[i] || 0)));
    const je = new Map(); for (const [id, us] of selbst) { const c = knoten.get(id).callFrame; const k = `${c.functionName || "(anonym)"}:${c.lineNumber + 1}`; je.set(k, (je.get(k) || 0) + us); }
    const gesamt = [...je.values()].reduce((a, b) => a + b, 0);
    console.log("Eigenzeit je Funktion (Anteil an allen Proben):");
    [...je.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, us]) => console.log(`  ${(100 * us / gesamt).toFixed(1).padStart(5)} %  ${k}`));
    writeFileSync(`/tmp/fps/profil-${DISZ}-${VW}.json`, JSON.stringify(prof));
  }
} finally { await browser.close(); server.close(); }
