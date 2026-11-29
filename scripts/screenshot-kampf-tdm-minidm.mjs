// Bildfolgen fuer die Kampf-Zielwahl (28.11., docs/design/kampf-tdm-minidm-28-11.md): TDM-Gefecht und Mini-DM-FFA in der
// Motor-Seite (battle-mode.html), damit Laufwege, direkte Angriffe, Zielwahl und Eignung selbst angesehen werden koennen.
//
//   node scripts/screenshot-kampf-tdm-minidm.mjs <ausgabeOrdner> <szene> [--viewport=1920x1080] [--bilder=8] [--abstand=900]
//        [--saat=4242] [--alt] [--verletzt=<Name>]
//
// Szenen: tdm3 (3 gegen 3), tdm6 (6 gegen 6), minidm (vier Teams, k=4). `--alt` rechnet mit der alten Regel
// (window.__arena.kampfRegel("alt")) fuer den Vorher-Vergleich. `--verletzt=<Name>` laesst einen Mini-DM-Kaempfer mit 50 %
// antreten (wie der Kader-Umschlag `verletzt` der App), damit die Marke im Schild zu sehen ist. Die Kader kommen aus
// data/generated/kaderfamilie-live-save.json. Aufnahmen laufen unter `flock /tmp/oly-aufnahme.lock`.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, createReadStream, statSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FESTE = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"];
const fest = FESTE.find((p) => existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".otf": "font/otf" };
const arg = (name, def) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${def}`).split("=").slice(1).join("=");
const [ausgabe, szene] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!ausgabe || !["tdm3", "tdm6", "minidm"].includes(szene)) {
  console.error("Nutzung: node scripts/screenshot-kampf-tdm-minidm.mjs <ausgabeOrdner> tdm3|tdm6|minidm [--viewport=1920x1080] [--bilder=8] [--abstand=900] [--saat=N] [--alt] [--verletzt=<Name>]");
  process.exit(1);
}
const [VIEW_B, VIEW_H] = arg("viewport", "1920x1080").split("x").map(Number);
const BILDER = Number(arg("bilder", 8));
const ABSTAND = Number(arg("abstand", 900));
const SAAT = Number(arg("saat", 4242));
const ALT = process.argv.includes("--alt");
const VERLETZT = arg("verletzt", "");
// --canvas: nur die Leinwand (TDM #cv, Mini-DM #mdffaCv), in doppelter Pixeldichte.
const NUR_CANVAS = process.argv.includes("--canvas");
mkdirSync(path.resolve(ausgabe), { recursive: true });
const fam = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const besteNach = (kader, d, n) => [...kader].sort((a, b) => (b.d[d] || 0) - (a.d[d] || 0)).slice(0, n);
const halbiert = (p) => ({ ...p, verletzt: { faktor: 0.5 },
  d: Object.fromEntries(Object.entries(p.d).map(([k, v]) => [k, Math.round(v * 50) / 100])),
  a: Object.fromEntries(Object.entries(p.a).map(([k, v]) => [k, Math.round(v * 50) / 100])) });

let umschlag;
if (szene.startsWith("tdm")) {
  const n = szene === "tdm3" ? 3 : 6;
  umschlag = { heim: besteNach(fam[0].heim, "tdm", n), gast: besteNach(fam[0].gast, "tdm", n), seedByDisciplineId: { tdm: SAAT } };
} else {
  const teams = [[fam[0].heimName, fam[0].heim], [fam[0].gastName, fam[0].gast], [fam[1].heimName, fam[1].heim], [fam[1].gastName, fam[1].gast]]
    .map(([name, kader]) => ({ name, kader: besteNach(kader, "mini-dm", 4).map((p) => (p.n === VERLETZT ? halbiert(p) : p)) }));
  umschlag = { heim: fam[0].heim, gast: fam[0].gast, miniDmFfaTeams: teams, miniDmFfaK: 4, miniDmFfaSaat: SAAT };
}
if (!ALT) umschlag.formatByDisciplineId = { kampf: "neu" };
else umschlag.formatByDisciplineId = { kampf: "alt" };

const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { statSync(p); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); }
    catch { res.writeHead(404); res.end(); }
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});
let browser;
try {
  browser = await chromium.launch(fest ? { executablePath: fest } : { channel: "chromium" });
  const seite = await browser.newPage({ viewport: { width: VIEW_B, height: VIEW_H }, deviceScaleFactor: NUR_CANVAS ? 2 : 1 });
  const foto = async (datei, leinwand) => (NUR_CANVAS ? seite.locator(leinwand).screenshot({ path: datei }) : seite.screenshot({ path: datei }));
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(String(e)));
  await seite.addInitScript((u) => { window.__olyArenaKader = u; }, umschlag);
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
  const praefix = path.join(path.resolve(ausgabe), `${szene}${ALT ? "-alt" : ""}${NUR_CANVAS ? "-leinwand" : `-${VIEW_B}x${VIEW_H}`}`);
  if (szene.startsWith("tdm")) {
    await seite.evaluate(() => window.__arena.setDisc("tdm"));
    await seite.click("#t2");
    await sendungsrahmenAus(seite, { countdown: true, finale: false, nachlauf: false });
    await seite.click("#play");
    await warteAufAnpfiff(seite);
    for (let i = 0; i < BILDER; i += 1) {
      await seite.waitForTimeout(i === 0 ? 400 : ABSTAND);
      await foto(`${praefix}-${String(i + 1).padStart(2, "0")}.png`, "#cv");
    }
  } else {
    await seite.evaluate(() => window.__arena.setDisc("mini-dm"));
    await seite.click("#t2");
    await seite.waitForSelector("#mdffaStart:not([disabled])", { timeout: 20000 });
    await seite.click("#mdffaStart");
    for (let i = 0; i < BILDER; i += 1) {
      await seite.waitForTimeout(i === 0 ? 1900 : ABSTAND);
      await foto(`${praefix}-${String(i + 1).padStart(2, "0")}.png`, "#mdffaCv");
    }
  }
  const feed = await seite.evaluate(() => [...document.querySelectorAll("#feed div, #mdffaTicker div")].slice(0, 12).map((d) => d.textContent));
  console.log("Ticker:", JSON.stringify(feed));
  console.log("geschrieben:", praefix + "-NN.png", "Seitenfehler:", fehler.length ? fehler.slice(0, 3) : "keine");
} finally {
  if (browser) await browser.close();
  server.close();
}
