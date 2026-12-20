// SICHTPRUEFUNG TDM TAUMEL UND RUECKKEHR-HINWEIS (20.12., Abwandlung von aufnahme-tdm-einblendungen.mjs mit Hebel tdmEntzerrenSzene): Sterne und Schild duerfen keine Plakette verdecken, der Hinweis am Tor liegt frei.
// (Vorlage:) SICHTPRUEFUNG TDM EINBLENDUNGEN (20.12.): rote Aktionswoerter (Abgefangen!, Pappwand bricht!, taumelt ...) lesbar? Statische Seite public/mockups/battle-mode.html (kein Next-Build),
// Disziplin tdm, Format Respawn. Der Hebel `tdmTextblasenSzene` stellt im laufenden Gefecht ein Textgedraenge um die sechs Figuren nahe der Mitte (nur Aufnahme), dann Pause und Foto.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-entzerren.mjs <ordner> [--name=nachher] [--je=3] [--dsf=1]
// Bilder: `<name>-<n>-1920.png` (ganze Leinwand) und `<name>-<n>-ausschnitt.png` (Mitte, 2x vergroessert); Protokoll `<name>.json` mit dem Lesestand `tdmTextblasenStand("karten")`.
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
const NAME = flag("name", "nachher"), JE = Number(flag("je", "3")), TEMPO = Number(flag("tempo", "4"));
const exe = process.env.OLY_CHROME || (fs.existsSync("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome") ? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" : undefined);
const TYP = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".otf": "font/otf", ".jpg": "image/jpeg" };
const server = http.createServer((q, r) => {
  const f = path.join(PUBLIC, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });
const protokoll = { bilder: [], konsole: [] };
try {
  const seite = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: Number(flag("dsf", "1")) });
  seite.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await seite.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".oly-battle-arena .wrap{max-width:none!important;width:100%!important;padding:0!important}"; document.head.appendChild(st); }); });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.setDisc&&window.__arena.tdmFormat&&window.__arena.kampfLeicht&&window.__arena.tdmEntzerrenSzene", null, { timeout: 120000 });
  await sendungsrahmenAus(seite);
  const fam = pruefKader();
  await seite.evaluate((fam) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.regieKamera(true); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, fam);
  await seite.evaluate(() => document.getElementById("t2").click());
  await seite.waitForTimeout(3000);
  await seite.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  const spielt = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const play = async (an) => { if ((await spielt()) !== an) await seite.evaluate(() => document.getElementById("play").click()); };
  const tempoSetzen = async (z) => { for (let i = 0; i < 8; i++) { const t = await seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim()); if (t.includes(z + "×")) break; await seite.evaluate(() => document.getElementById("spd").click()); } };
  await tempoSetzen(TEMPO); await play(true);
  for (let n = 1; n <= JE; n++) {
    await seite.waitForTimeout(n === 1 ? 9000 : 6000);   // das Gefecht laeuft, die Figuren sind nah beieinander
    await seite.evaluate(() => window.__arena.tdmEntzerrenSzene());
    await seite.waitForTimeout(120);   // ein, zwei Bilder: die Texte werden geordnet
    await play(false);
    await seite.waitForTimeout(400);
    const stand = await seite.evaluate(() => window.__arena.tdmTextblasenStand("karten"));
    const cv = seite.locator("#cv");
    const datei = `${NAME}-${n}-1920.png`;
    await cv.screenshot({ path: path.join(OUT, datei) });
    protokoll.bilder.push({ datei, gezeigt: stand.gezeigt, roh: stand.roh, texte: stand.texte, weg: stand.weg });
    await play(true);
  }
  fs.writeFileSync(path.join(OUT, NAME + ".json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await b.close(); server.close(); }
console.log(JSON.stringify(protokoll.konsole));
for (const x of protokoll.bilder) console.log(x.datei, "gezeigt", x.gezeigt, "von", x.roh, JSON.stringify(x.texte));
