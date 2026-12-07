// Misst, wie gross Figuren und Kulissen in der Arena wirklich auf dem Bildschirm stehen (docs/design/aufloesung-gesamtbild-07-12.md).
// Motor-Seite public/mockups/battle-mode.html (dieselbe Engine wie im Spiel), Leinwand in der Pixeldichte, die sie in der App bei
// 1920 bzw. 2560 Fensterbreite hat. Jedes drawImage auf die Leinwand wird mitgeschrieben (Quelle, Quellgroesse, Zielgroesse in
// Geraetepixeln); daraus folgen Figurhoehe in Bildschirm-px und Kulissen-px je Bildschirm-px. Reine Messung, nichts am Motor geaendert.
// Immer unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 ...` starten (ein Browser zugleich).
//
// Aufruf: node scripts/miss-figurgroesse-07-12.mjs <ausgabeOrdner> [disziplin,...] [--breiten=1920,2560] [--zeiten=20,60] [--k=6]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const frei = args.filter((a) => !a.startsWith("--"));
const ORDNER = path.resolve(frei[0] || "/tmp/figurgroesse");
const DISZ = (frei[1] || "staffel,spurt,time-trial,gewichtheben,tennis,hockey,basketball,climbing,takeshis-castle,mini-dm,tdm").split(",");
const K = Number(flag("k", "6"));
const BREITEN = flag("breiten", "1920,2560").split(",").map(Number);
const ZEITEN = flag("zeiten", "20,60").split(",").map(Number);
// Heimteam nur aus Spielern mit PixelLab-Figur, darunter zwei hochaufgeloeste Bestandsfiguren (Lilithara Canvas 168, A-Kalya 128), damit der Ist-Zustand "gross gezeichnet, klein gezeigt" mitgemessen wird
const GAESTE = flag("figuren", "Greenkraut,Lilithara,A'Kalya,Enforcer,Abyssalfin,Drop Dead").split(",").filter(Boolean);
mkdirSync(ORDNER, { recursive: true });

const server = await new Promise((res) => {
  const s = createServer((req, rsp) => {
    const u = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(u.pathname));
    if (!p.startsWith(PUBLIC + path.sep)) { rsp.writeHead(403); rsp.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); rsp.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rsp); }
    catch { rsp.writeHead(404); rsp.end("nicht gefunden"); }
  });
  s.listen(0, "127.0.0.1", () => res(s));
});
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const heim = v[0].heim.slice(0, K).map((p, i) => (GAESTE[i] ? { ...p, n: GAESTE[i], groesse: 5 } : p));
const gast = v[0].gast.slice(0, K);
const HAKEN = () => {
  const P = CanvasRenderingContext2D.prototype, orig = P.drawImage, origGetT = P.getTransform, origPat = P.createPattern;
  const herkunft = new WeakMap();   // Zwischen-Leinwand -> {src, skala}: Quellbild und wie stark es dort schon gestreckt wurde
  const muster = new WeakMap();
  window.__mitschrift = null;
  const quelle = (img) => {
    if (!img) return null;
    if (img.src !== undefined) return { src: String(img.currentSrc || img.src || ""), skala: 1 };
    return herkunft.get(img) || null;
  };
  P.drawImage = function (img, ...a) {
    try {
      const q = quelle(img);
      let sw, sh, dx, dy, dw, dh;
      const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
      if (a.length === 2) { [dx, dy] = a; sw = dw = iw; sh = dh = ih; }
      else if (a.length === 4) { [dx, dy, dw, dh] = a; sw = iw; sh = ih; }
      else { sw = a[2]; sh = a[3]; dx = a[4]; dy = a[5]; dw = a[6]; dh = a[7]; }
      const m = origGetT.call(this);
      const kx = Math.hypot(m.a, m.b), ky = Math.hypot(m.c, m.d);
      const ziel = this.canvas;
      if (q && q.src && ziel && !ziel.isConnected && !herkunft.has(ziel)) herkunft.set(ziel, { src: q.src, skala: q.skala * Math.abs(dh * ky / (sh || 1)) });
      if (window.__mitschrift && ziel && ziel.isConnected && q && q.src) {
        window.__mitschrift.push({ c: ziel.id, src: q.src.replace(location.origin, ""), sw: Math.abs(sw), sh: Math.abs(sh), gw: Math.abs(dw * kx), gh: Math.abs(dh * ky), vor: q.skala,
          x: m.a * dx + m.c * dy + m.e, y: m.b * dx + m.d * dy + m.f });
      }
    } catch (e) {}
    return orig.call(this, img, ...a);
  };
  P.createPattern = function (img, rep) {
    const p = origPat.call(this, img, rep);
    try { const q = quelle(img); if (p && q && q.src) muster.set(p, q); } catch (e) {}
    return p;
  };
  for (const name of ["fillRect", "fill"]) {
    const o = P[name];
    P[name] = function (...a) {
      try {
        const q = typeof this.fillStyle === "object" && muster.get(this.fillStyle);
        if (q && window.__mitschrift && this.canvas && this.canvas.isConnected) {
          const m = origGetT.call(this);
          window.__mitschrift.push({ c: this.canvas.id, src: q.src.replace(location.origin, ""), muster: true, sw: 1, sh: 1, gw: Math.hypot(m.a, m.b), gh: Math.hypot(m.c, m.d), vor: q.skala });
        }
      } catch (e) {}
      return o.apply(this, a);
    };
  }
};
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const ergebnis = [];
try {
  for (const d of DISZ) for (const breite of BREITEN) {
    const hoehe = Math.round((breite * 9) / 16);
    // das Feld ist auf der Motor-Seite 938 CSS-Pixel breit: so hat es die Pixeldichte der App bei dieser Fensterbreite (Leinwand = 99 % der Fensterbreite)
    const seite = await browser.newPage({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: Math.round((breite / 938) * 100) / 100 });
    const fehler = [];
    seite.on("pageerror", (e) => fehler.push(String(e)));
    await seite.addInitScript(HAKEN);
    await seite.addInitScript(({ heim, gast, d }) => {
      window.AudioContext = undefined; window.webkitAudioContext = undefined;
      window.__olyArenaKader = { seedByDisciplineId: { [d]: 1 }, heim, gast };
    }, { heim, gast, d });
    await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.sondenLauf, null, { timeout: 90000 });
    await seite.evaluate(({ d, pod }) => {
      const A = window.__arena;
      A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
      if (d === "climbing" && A.climbingRoute) A.climbingRoute("lang");
      if (d === "takeshis-castle" && A.takeshiKurs) A.takeshiKurs("weit");
      if ((d === "takeshis-castle" || d === "staffel") && A.bahnPodAnzeigen) A.bahnPodAnzeigen(d, pod);
      A.setDisc(d);
    }, { d, pod: { teams: [[v[0].heimName, heim], [v[0].gastName, v[0].gast], [v[1].heimName, v[1].heim], [v[1].gastName, v[1].gast]].map(([name, kader]) => ({ name, kader })), k: K, saat: 4242, aufstellung: null } });
    await seite.click("#t2").catch(() => {});
    await seite.waitForTimeout(3000);
    let jetzt = 0;
    for (const z of ZEITEN) {
      const ticks = Math.max(0, Math.round((z - jetzt) * 60));
      // Mini-DM (Pod-Rundenshow, eigene Leinwand #mdffaCv) laeuft nur in Echtzeit nach dem Klick auf #mdffaStart
      const st = d === "mini-dm"
        ? await (async () => { if (jetzt === 0) await seite.evaluate(() => { const b = document.getElementById("mdffaStart"); if (b) b.click(); }); await seite.waitForTimeout(Math.min(20000, (z - jetzt) * 1000)); return { vorbei: false }; })()
        : await seite.evaluate((n) => { const A = window.__arena; let rest = n; while (rest > 0) { const b = Math.min(rest, 120); A.sondenLauf(b); rest -= b; if (A.vorbei()) break; } return { vorbei: A.vorbei() }; }, ticks);
      jetzt = z;
      await seite.waitForTimeout(900);
      await seite.evaluate(() => { window.__mitschrift = []; });
      await seite.waitForTimeout(400);
      const m = await seite.evaluate(() => {
        const liste = window.__mitschrift || []; window.__mitschrift = null;
        const cvs = Array.from(document.querySelectorAll("canvas")).filter((c) => c.getBoundingClientRect().width > 300).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width);
        const cv = document.getElementById("cv");
        const wahl = cvs.find((c) => liste.some((e) => e.c === c.id)) || cv;
        const r = wahl.getBoundingClientRect();
        const puffer = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "width").get.call(wahl);
        const pufferH = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "height").get.call(wahl);
        return { liste: liste.filter((e) => e.c === wahl.id), id: wahl.id, css: [r.width, r.height], puffer: [puffer, pufferH], dpr: devicePixelRatio, logisch: [wahl.width, wahl.height], url: wahl.toDataURL("image/png") };
      });
      const datei = path.join(ORDNER, `${d}-${breite}-${String(z).padStart(3, "0")}s.png`);
      writeFileSync(datei, Buffer.from(m.url.split(",")[1], "base64"));
      // je Quelle zusammenfassen: Bildschirm-px je Quell-px (Geraetepixel der Leinwand = Bildschirmpixel bei dieser Fensterbreite)
      const jeQuelle = new Map();
      for (const e of m.liste) {
        const f = (e.gh / (e.sh || 1)) * (e.vor || 1);
        const s = jeQuelle.get(e.src) || { src: e.src, n: 0, faktor: [], gh: [], sh: e.sh, sw: e.sw, muster: !!e.muster, x: e.x, y: e.y };
        s.n += 1; s.faktor.push(+f.toFixed(3)); s.gh.push(+e.gh.toFixed(1)); s.x = e.x; s.y = e.y; s.gwLetzt = e.gw; s.ghLetzt = e.gh; jeQuelle.set(e.src, s);
      }
      const quellen = Array.from(jeQuelle.values()).map((s) => ({ ...s, faktor: [Math.min(...s.faktor), Math.max(...s.faktor)], gh: [Math.min(...s.gh), Math.max(...s.gh)] }));
      ergebnis.push({ d, breite, z, vorbei: st.vorbei, leinwand: m.id, css: m.css, puffer: m.puffer, logisch: m.logisch, dpr: m.dpr, quellen, fehler: fehler.slice(0, 3) });
      console.log(d, breite, z + " s", m.id, "Puffer", m.puffer.join("x"), "Quellen", quellen.length, "Figuren", quellen.filter((q) => q.src.includes("/sprites/figuren/")).length, fehler.length ? "FEHLER " + fehler[0] : "");
      if (st.vorbei) break;
    }
    await seite.close();
    writeFileSync(path.join(ORDNER, "messung.json"), JSON.stringify(ergebnis));
  }
} finally { await browser.close(); server.close(); }
