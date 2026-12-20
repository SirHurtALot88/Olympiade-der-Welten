// SICHTPRUEFUNG TDM T5/T6 (20.12.): Kamera-Halt auf Ausschaltung/Schwachstelle (T5), Persoenlichkeitsworte auf der Plakette und Schutz-Faden (T6). Statische Seite public/mockups/battle-mode.html
// (kein Next-Build), Disziplin tdm, Format Respawn, Regie-Kamera an. Aufruf:
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-t5-t6.mjs <ordner> --modus=halt|faden|woerter|pers [--faden=alt|neu] [--name=nachher] [--engine=<alte engine.js>] [--je=2] [--tempo=4]
// halt:    wartet auf einen Schnitt der Regie auf eine Ausschaltung ("schaltet ... aus"), Tempo 1, Fotos bei 0,3 s / 1,0 s / 1,6 s / 3,2 s nach dem Ereignis; Protokoll mit Einstellung und Uhr je Bild.
// faden:   wartet auf einen Schutz-Faden (Abfangen / Beschuetzer heilt; `tdmBezStand().schutz`), Foto nach 0,45 s und nach 1,0 s.
// pers:    nur Persoenlichkeitsworte, Kurzwoerter und ein Schutz-Faden (ruhige Szene, Vorher: ohne Plakette).
// woerter: stellt das Textgedraenge (`tdmTextblasenSzene`, mit Persoenlichkeitsworten) und fotografiert.
// `--engine` liefert eine andere Engine-Datei statt der aktuellen (fuer "vorher").
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";
import { sendungsrahmenAus } from "./lib/arena-anpfiff.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = args.find((a) => !a.startsWith("--"));
if (!OUT) throw new Error("Ausgabeordner fehlt");
fs.mkdirSync(OUT, { recursive: true });
const FADEN = flag("faden", "neu"), MODUS = flag("modus", "halt"), NAME = flag("name", "nachher"), JE = Number(flag("je", "2")), TEMPO = Number(flag("tempo", "4")), ENGINE = flag("engine", null);
const exe = process.env.OLY_CHROME || (fs.existsSync("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome") ? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" : undefined);
const TYP = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".otf": "font/otf", ".jpg": "image/jpeg" };
const server = http.createServer((q, r) => {
  const url = decodeURIComponent(q.url.split("?")[0]);
  let f = path.join(PUBLIC, url);
  if (ENGINE && url.endsWith("/battle-mode.engine.js")) f = path.resolve(ENGINE);
  if ((!f.startsWith(PUBLIC) && f !== path.resolve(ENGINE || "-")) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });
const protokoll = { modus: MODUS, bilder: [], konsole: [] };
try {
  const seite = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  seite.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await seite.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".oly-battle-arena .wrap{max-width:none!important;width:100%!important;padding:0!important}"; document.head.appendChild(st); }); });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.setDisc&&window.__arena.tdmFormat&&window.__arena.kampfLeicht&&window.__arena.regieStand", null, { timeout: 120000 });
  await sendungsrahmenAus(seite);
  const fam = pruefKader();
  await seite.evaluate(({ fam, faden }) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.regieKamera(true); if (a.tdmSchutzFadenModus) a.tdmSchutzFadenModus(faden); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, { fam, faden: FADEN });
  await seite.evaluate(() => document.getElementById("t2").click());
  await seite.waitForTimeout(3000);
  await seite.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  const spielt = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const play = async (an) => { if ((await spielt()) !== an) await seite.evaluate(() => document.getElementById("play").click()); };
  const tempoSetzen = async (z) => { for (let i = 0; i < 8; i++) { const t = await seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim()); if (t.includes(z + "×")) break; await seite.evaluate(() => document.getElementById("spd").click()); } };
  const haltWenn = (cond, ms) => seite.evaluate(({ cond, ms }) => new Promise((res) => { const f = new Function("A", "return (" + cond + ")"); const t0 = performance.now();
    (function tick() { let ok = false; try { ok = !!f(window.__arena); } catch (e) { /* noch nicht bereit */ } if (ok) return res(true);
      if (performance.now() - t0 > ms) return res(false); requestAnimationFrame(tick); })(); }), { cond, ms });
  const lese = () => seite.evaluate(() => { const A = window.__arena, r = A.regieStand(), z = A.tdmBezStand ? A.tdmBezStand() : null;
    return { regie: r ? { einstellung: r.einstellung, text: r.text, wichtigkeit: r.wichtigkeit, art: r.art, seit: r.seit, uhr: r.uhr, naehe: r.naehe } : null, schutz: z ? z.schutz : null, schwebe: z ? z.schwebe : null }; });
  const foto = async (name) => { const datei = `${NAME}-${name}.png`; await seite.locator("#cv").screenshot({ path: path.join(OUT, datei) }); protokoll.bilder.push({ datei, lese: await lese() }); };
  if (MODUS === "woerter" || MODUS === "pers") {
    await seite.evaluate((m) => { window.__modusSzene = m === "pers" ? "pers" : undefined; }, MODUS);
    await tempoSetzen(TEMPO); await play(true);
    for (let n = 1; n <= JE; n++) {
      await seite.waitForTimeout(n === 1 ? 9000 : 6000);
      let gelegt = 0;
      for (let v = 0; v < 25 && !gelegt; v++) { gelegt = await seite.evaluate(() => window.__arena.tdmTextblasenSzene(window.__modusSzene)); if (!gelegt) await seite.waitForTimeout(1500); }
      protokoll.konsole.push("szene " + n + ": " + gelegt + " Texte");
      await seite.waitForTimeout(120); await play(false); await seite.waitForTimeout(400);
      await foto(`${MODUS}-${n}`); await play(true);
    }
  } else if (MODUS === "faden") {
    await tempoSetzen(TEMPO); await play(true);
    for (let n = 1; n <= JE; n++) {
      const ok = await haltWenn("A.tdmBezStand&&A.tdmBezStand().schutz>0", 480000);
      protokoll.konsole.push("fund " + n + ": " + ok);
      if (!ok) break;
      await seite.waitForTimeout(450); await foto(`faden-${n}-sofort`); await seite.waitForTimeout(550); await foto(`faden-${n}-spaeter`);
      await seite.waitForTimeout(2500);
    }
    protokoll.schutzAbstaende = await seite.evaluate(() => window.__arena.tdmSchutzAbstaende());
  } else {
    // halt: Tempo 1, damit die Fotos in Sekunden des Spiels liegen
    await tempoSetzen(1); await play(true);
    for (let n = 1; n <= JE; n++) {
      // Fund: die Regie steht gerade auf einer Ausschaltung (Schnitt) und das Ereignis kommt noch oder ist gerade passiert
      const ok = await haltWenn("(()=>{const r=A.regieStand();return !!(r&&r.naehe!=='weit'&&/ aus$|fällt$|ausgeschaltet|schaltet .* aus/.test(r.text||''));})()", 600000);
      protokoll.konsole.push("fund " + n + ": " + ok);
      if (!ok) break;
      const t0 = await seite.evaluate(() => performance.now());
      for (const [lab, s] of [["0s", 0], ["1s", 1.0], ["1-6s", 1.6], ["3-2s", 3.2]]) {
        const rest = s * 1000 - ((await seite.evaluate(() => performance.now())) - t0); if (rest > 0) await seite.waitForTimeout(rest);
        await foto(`halt-${n}-${lab}`);
      }
      await seite.waitForTimeout(3000);
    }
  }
  fs.writeFileSync(path.join(OUT, NAME + "-" + MODUS + ".json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await b.close(); server.close(); }
console.log(JSON.stringify(protokoll.konsole));
for (const x of protokoll.bilder) console.log(x.datei, JSON.stringify(x.lese));
