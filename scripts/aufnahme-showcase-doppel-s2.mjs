// SICHTPRUEFUNG SHOWCASE DOPPELBUEHNE (S2, 18.12.): nimmt die Arena-Leinwand des Showcase in der Motor-Seite (public/mockups/battle-mode.html, eigener kleiner
// Dateiserver, kein Next-Build) auf. Die Motor-Seite ist dieselbe Engine wie in der App; das HUD "Spielerlebnis" haengt in der App (HudErlebnis), nicht an der
// Motor-Seite -- fuer die App-Aufnahme siehe scripts/aufnahme-tdm-arena-15-12.mjs (dieselbe Vorgehensweise mit setDisc("showcase")).
// Aufruf: flock /tmp/oly-aufnahme.lock node scripts/aufnahme-showcase-iso-s1.mjs <ordner> [--k=6] [--vp=1920x1080] [--kern=neu|alt] [--regel=neu|alt] [--zeiten=1,6,w,r2] [--praefix=s1] [--nur-leinwand] [--ohne-banner] [--dsf=2]
// Zeiten sind Sekunden der Buehnen-Uhr (buehneT, Tempo 1x). Es wird bei jedem Zeitpunkt pausiert, aufgenommen und weitergespielt.
import { chromium } from "playwright";
import { existsSync, createReadStream, statSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
import { pruefKader } from "./lib/pruefkader.mjs";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".otf": "font/otf", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = args.find((a) => !a.startsWith("--")) || "/tmp/showcase-iso";
const K = Number(flag("k", "6"));
const [VW, VH] = flag("vp", "1920x1080").split("x").map(Number);
const KERN = flag("kern", "neu");
const REGEL = flag("regel", "neu");
const ZEITEN = flag("zeiten", "0.5,6,w,r2").split(",").filter(Boolean);   // Sekunden der Buehnenuhr, "w" = naechster Fuehrungswechsel, "rN" = N Sekunden nach dem Start der Runde 2.. (rN: Runde N beginnt)
const PRAEFIX = flag("praefix", "s2");
const NUR_LEINWAND = args.includes("--nur-leinwand");
const DSF = Number(flag("dsf", "1"));
const OHNE_BANNER = args.includes("--ohne-banner");
const JURY = flag("jury", "aus") === "an";   // S4: Jury-Schlusswertung an (Hebel showcaseJury); Zeiten "jN" = N Sekunden nach Beginn der Schlusswertung ("j0" = Beginn)
const SCHIRI = flag("schiri", "aus") === "an";   // S3: Schiri-Kern an (Hebel showcaseSchiri)
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const server = await new Promise((res) => { const s = createServer((req, rs) => { const u = new URL(req.url, "http://x"); let p = path.join(PUBLIC, decodeURIComponent(u.pathname)); try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); rs.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rs); } catch { rs.writeHead(404); rs.end(); } }).listen(0, "127.0.0.1", () => res(s)); });
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const konsole = [];
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF });
  const seite = await ctx.newPage();
  seite.on("pageerror", (e) => konsole.push("pageerror: " + e.message));
  seite.on("console", (m) => { if (m.type() === "error") konsole.push(m.text().slice(0, 240)); });
  seite.on("response", (r) => { if (r.status() >= 400) konsole.push(r.status() + " " + r.url().slice(-90)); });
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  if (OHNE_BANNER) await seite.addStyleTag({ content: "#bbugcallout{display:none !important}" });
  const fam = pruefKader();
  await seite.evaluate(([k, kern, fam, regel, schiri, jury]) => {
    const a = window.__arena;
    if (a.arenaKern) a.arenaKern(kern);
    if (a.showcaseRegel) a.showcaseRegel(regel);
    if (a.showcaseSchiri) a.showcaseSchiri(schiri ? true : null);
    if (a.showcaseJury) a.showcaseJury(jury ? true : null);
    if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) });
    a.setDisc("showcase");
    a.buehneJeSeiteQa(k);
  }, [K, KERN, fam, REGEL, SCHIRI, JURY]);
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: true });
  await seite.waitForTimeout(1500);
  const lies = () => seite.evaluate(() => (window.__showcaseIsoQa ? window.__showcaseIsoQa() : null));
  const knipp = async (name) => {
    await seite.waitForTimeout(250);
    const ziel = path.join(OUT, `${PRAEFIX}-${name}.png`);
    if (NUR_LEINWAND) await seite.locator("#cv").screenshot({ path: ziel });
    else await seite.screenshot({ path: ziel });
    console.log("bild", ziel, JSON.stringify(await lies()));
  };
  const buehnenZeit = async () => { const q = await lies(); return q ? q.t : null; };
  // Anfangsbild (vor dem Start)
  await knipp(`k${K}-start`);
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  const tempo = () => seite.evaluate(() => (document.getElementById("spd").textContent || "").trim());
  const stelle = async (z) => { for (let i = 0; i < 6 && !(await tempo()).includes(z); i++) await seite.evaluate(() => document.getElementById("spd").click()); };
  await stelle("1×");
  const pausiert = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && !/Pause/i.test(p.textContent || ""); });
  // Ziel je Eintrag: Zahl = Sekunde der Buehnenuhr, "w" = Fuehrungswechsel gerade passiert, "rN" = Runde N hat gerade begonnen, "eN" = Runde N ist gerade zu Ende gespielt
  const erreicht = (z, q) => {
    if (!q) return false;
    if (/^[0-9.]+$/.test(z)) return q.t >= Number(z);
    if (/^j[0-9.]+$/.test(z)) return !!q.jury && (q.jury.vorbei || (q.jury.t != null && q.jury.t >= Number(z.slice(1))));
    const d = q.doppel; if (!d) return false;
    if (z === "w") return d.wechselVor >= 0.5 && d.wechselVor < 2.5;
    // S3: "sabN" = der N-te Sabotage-Versuch (ab 1) ist eingeschlagen (Durchgang t0, Phase > 0,62); "pfN" = Urteil des Schiris dazu (Durchgang t0+1, Phase > 0,3); "wfN" = der N-te Wurf des Publikums (Phase > 0,75)
    if (/^(sab|pf|wf)[0-9]+$/.test(z)) { const n = Number(z.replace(/^[a-z]+/, "")) - 1, liste = z.startsWith("wf") ? d.wuerfe : d.sab, e = liste && liste[n]; if (!e) return true; const rt = z.startsWith("wf") ? e.t : z.startsWith("pf") ? e.t0 + 1 : e.t0, ph = z.startsWith("wf") ? 0.32 : z.startsWith("pf") ? 0.3 : 0.62; /* wf: Treffer sitzt */ return d.runde - 1 > e.runde || (d.runde - 1 === e.runde && (d.t - 1 > rt || (d.t - 1 === rt && d.phase >= ph))); }
    if (z[0] === "r") return d.runde > Number(z.slice(1)) || (d.runde === Number(z.slice(1)) && d.t >= 4);
    if (z[0] === "e") return d.runde > Number(z.slice(1)) || (d.runde === Number(z.slice(1)) && d.t >= d.N);
    return false;
  };
  for (const z of ZEITEN) {
    let nah = false;
    for (let n = 0; n < 6000; n += 1) {
      const q = await lies();
      if (erreicht(z, q)) break;
      const num = /^[0-9.]+$/.test(z);
      let fern = num ? Number(z) - (q ? q.t : 0) > 3 : (z !== "w");
      if (/^j[0-9.]+$/.test(z)) fern = !(q && q.jury && q.jury.aktiv);   // bis die Schlusswertung beginnt schnell, dann 1x
      if (!num && q && q.doppel && /^(sab|pf|wf)[0-9]+$/.test(z)) {   // S3: nur weit vor dem Ziel schnell spielen, die letzten 3 Durchgaenge in 1x (sonst ueberspringt der Takt den Moment)
        const n = Number(z.replace(/^[a-z]+/, "")) - 1, liste = z.startsWith("wf") ? q.doppel.wuerfe : q.doppel.sab, e = liste && liste[n];
        fern = !e || q.doppel.runde - 1 < e.runde || (q.doppel.runde - 1 === e.runde && (z.startsWith("wf") ? e.t : e.t0) - (q.doppel.t - 1) > 3);
      }
      if (fern) { await stelle("4×"); } else { await stelle("1×"); }
      await seite.waitForTimeout(fern ? 250 : 60);
    }
    await stelle("1×");
    if (!(await pausiert())) await seite.evaluate(() => document.getElementById("play").click());
    await knipp(`k${K}-${/^[0-9.]+$/.test(z) ? "t" + String(Math.round(Number(z) * 10)).padStart(4, "0") : z}`);
    if (await pausiert()) await seite.evaluate(() => document.getElementById("play").click());
  }
  const stand = await lies();
  if (stand) writeFileSync(path.join(OUT, `${PRAEFIX}-k${K}-stand.json`), JSON.stringify(stand, null, 1));
} finally { await browser.close(); server.close(); }
console.log("konsole", JSON.stringify(konsole.slice(0, 8)));
