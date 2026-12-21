// AUFNAHME ZUSCHAUER (21.12.): Nahaufnahmen der Zuschauer-Gruppen eines Gebiets (Sonde zfZuschauerSonde, freie Kamera, Zoom 3), Rundfahrt-Etappe Berg, Saat 7.
//   env -u NODE_OPTIONS node scripts/aufnahme-zeitfahren-zuschauer.mjs <gebiet> <kulisse> <ausgabe-ordner>   (Kulisse: etappe-pass | wueste-hitze | etappe-vulkan | etappe-mittelgebirge; N=<Anzahl Bilder>)
import { chromium } from "playwright";
import { existsSync, mkdirSync, createReadStream, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
const PUBLIC = new URL("../public", import.meta.url).pathname;
const [gebiet, kulisse, aus] = process.argv.slice(2);
mkdirSync(aus, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = await new Promise((r) => { const s = createServer((req, res) => { const u = new URL(req.url, "http://x"); let p = path.join(PUBLIC, decodeURIComponent(u.pathname)); try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); } }).listen(0, "127.0.0.1", () => r(s)); });
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const VW = 1920, VH = 1080;
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
const s = await ctx.newPage();
const fehler = []; s.on("pageerror", (e) => fehler.push(e.message));
const SAAT = Number(process.env.SAAT || 7);
await s.addInitScript((saat) => { window.AudioContext = undefined; window.webkitAudioContext = undefined; window.__olyArenaKader = { seedByDisciplineId: { "time-trial": saat } }; }, SAAT);
await s.route("**/mockups/battle-mode.html*", async (r) => { const t = await (await r.fetch()).text(); await r.fulfill({ contentType: "text/html", body: t.replace('<canvas id="cv" width="1240" height="470">', `<canvas id="cv" width="${VW}" height="${VH}">`) }); });
await s.addInitScript((g) => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = `#cv{position:fixed!important;left:0!important;top:0!important;z-index:99999!important;width:${g[0]}px!important;height:${g[1]}px!important;max-width:none!important}`; document.head.appendChild(st); }); }, [VW, VH]);
await s.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
await s.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
await s.evaluate((a) => { const A = window.__arena; A.bahnKontakt("neu"); A.streckenAbschnitte(true); A.zeitfahrenEtappenLaenge(true); A.zeitfahrenRundfahrt([{ art: "feld", typ: "bergig", gebiet: a.g, profil: "zwei" }, { art: "zeitfahren", typ: "flach", gebiet: "frostpass" }, { art: "feld", typ: "kopfstein", gebiet: "wuestenpfad" }]); A.kulisseQa(a.k); }, { g: gebiet, k: kulisse });
await s.evaluate(() => window.__arena.setDisc("time-trial"));
await s.evaluate(() => document.getElementById("t2").click());
await sendungsrahmenAus(s, { countdown: true, finale: true, nachlauf: false });
await s.evaluate((k) => window.__arena.kulisseQa(k), kulisse);
await s.evaluate(() => window.__arena.zfAnsicht("iso"));
await s.evaluate((w) => window.__arena.zfIsoWelt(w), gebiet);
await s.evaluate((x) => window.__arena.saatQa(x), SAAT);
await s.evaluate(() => window.__arena.zfAnsicht("iso"));
await s.evaluate((w) => window.__arena.zfIsoWelt(w), gebiet);
await s.evaluate(() => document.getElementById("play").click());
await warteAufAnpfiff(s);
await s.evaluate(() => document.getElementById("play").click());   // Pause
await s.evaluate(() => { window.__dz = []; const o = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (im, ...a) { try { if (im && im.src && /zuschauer_(so|no)\.png/.test(im.src)) window.__dz.push([im.src.split("/").slice(-1)[0], ...a.slice(0, 4).map((v) => Math.round(v)), this.getTransform().a]); } catch (e) {} return o.call(this, im, ...a); }; });
const liste = await s.evaluate(() => window.__arena.zfZuschauerSonde());
writeFileSync(path.join(aus, gebiet + ".json"), JSON.stringify(liste));
console.log(JSON.stringify(await s.evaluate(() => window.__arena.zfIsoWelt().requisiten)));
console.log(gebiet, "Gruppen:", liste.length, liste.map((q) => q.name.slice(11) + (q.spiegel ? "*" : "")).join(" "));
const n = Math.min(liste.length, Number(process.env.N || 12));
const idx = [...new Set(Array.from({ length: n }, (_, k) => Math.floor((k * liste.length) / n)))];
for (const i of idx) {
  await s.evaluate(([i]) => window.__arena.zfZuschauerSonde(i, 3), [i]);
  await s.waitForTimeout(2600);
  const pos = await s.evaluate(([i]) => window.__arena.zfZuschauerSonde(i, null), [i]);
  liste[i].bild = pos.bild; if (process.env.DBG) console.log(i, JSON.stringify(pos.bild), JSON.stringify(await s.evaluate(() => { const r = window.__dz.slice(-40); window.__dz = []; return r; })));
  await s.screenshot({ path: path.join(aus, `${gebiet}-${String(i).padStart(2, "0")}.jpg`), type: "jpeg", quality: 88 });
}
writeFileSync(path.join(aus, gebiet + ".json"), JSON.stringify(liste));
console.log("fehler", fehler.slice(0, 3));
await browser.close(); server.close();
