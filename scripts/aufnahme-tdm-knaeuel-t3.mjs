// SICHTPRUEFUNG TDM T3 (21.12.): Ziel-Verteilung, Luft zwischen den Figuren, Namensschilder ohne Ueberlappung. Statische Seite public/mockups/battle-mode.html (kein Next-Build), Disziplin tdm, Format Respawn,
// kampfLeicht an, Rollen-Staffel an. Das Gefecht laeuft in Echtzeit; Einzelbilder alle `--takt` Sekunden (Standard 2) UND an jeder Interaktion (Schuss, Schlag, Heilen, Block, Rempler), je Bild mit Protokoll:
// Akteur, Ziel, ABSTAND in Punkten und Metern (44 Punkte = 1 m; Treffer nur bis 86 Punkte = 2 m), Pulk (groesste Gruppe in 100 Punkten), Schilder-Stand (Anzahl, ausgeduennt, noch ueberdeckte Paare).
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-knaeuel-t3.mjs <ordner> [--name=nachher] [--verteilung=an|alt] [--schilder=an|alt] [--sekunden=60] [--takt=2] [--tempo=2] [--max-ereignisse=14]
// `--verteilung=alt` stellt den Hebel `tdmVerteilung("alt")` (Stand von T2), `--schilder=alt` den Hebel `tdmSchilder("alt")` (Entzerrung davor). Kader: AV_FAMILIE=<n> (3 = zwei Heiler je Seite), Standard 3.
// Ergebnis: `<name>-t<sek>.jpg` (Zeitbilder), `<name>-e<nr>-<typ>.jpg` (Ereignisbilder), `<name>.json` (Protokoll), `<name>-bericht.md` (Tabelle Akteur-Ziel-Abstand).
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
const NAME = flag("name", "nachher"), VERT = flag("verteilung", "an"), SCHILD = flag("schilder", "an"), SEK = Number(flag("sekunden", "60")), TAKT = Number(flag("takt", "2")), TEMPO = Number(flag("tempo", "2")), MAXE = Number(flag("max-ereignisse", "14"));
if (process.env.AV_FAMILIE == null) process.env.AV_FAMILIE = "3";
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
const protokoll = { verteilung: VERT, schilder: SCHILD, familie: process.env.AV_FAMILIE, zeitbilder: [], ereignisse: [], schilderProben: [], konsole: [] };
const d = (a, c) => Math.hypot(a.x - c.x, a.y - c.y);
try {
  const seite = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  seite.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await seite.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".oly-battle-arena .wrap{max-width:none!important;width:100%!important;padding:0!important}"; document.head.appendChild(st); }); });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.setDisc&&window.__arena.tdmFormat&&window.__arena.kampfLeicht&&window.__arena.tdmRollen&&window.__arena.tdmVerteilung&&window.__arena.tdmSchilder", null, { timeout: 120000 });
  await sendungsrahmenAus(seite);
  const fam = pruefKader();
  await seite.evaluate(({ fam, vert, schild }) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmRollen("an"); a.tdmVerteilung(vert); a.tdmSchilder(schild); a.regieKamera(true); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, { fam, vert: VERT, schild: SCHILD });
  await seite.evaluate(() => document.getElementById("t2").click());
  await seite.waitForTimeout(3000);
  await seite.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  const spielt = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  if (!(await spielt())) await seite.evaluate(() => document.getElementById("play").click());
  for (let i = 0; i < 8; i++) { const t = await seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim()); if (t.includes(TEMPO + "×")) break; await seite.evaluate(() => document.getElementById("spd").click()); }
  const lies = () => seite.evaluate(() => { const A = window.__arena, s = A.tdmKoerperStand(), k = A.hudKampf && A.hudKampf(); return { s, namen: k ? k.spieler.map((x) => x.n) : null, uhr: document.getElementById("clock")?.textContent || null, schilder: A.tdmSchilderStand() }; });
  const ort = (st) => st.s.pos.map((p, i) => ({ ...p, i, r: st.s.rollen[i], n: st.namen ? st.namen[i] : "#" + i }));
  const pulkVon = (P) => { const L = P.filter((p) => !p.raus); return L.length ? Math.max(...L.map((a) => L.filter((c) => d(a, c) <= 100).length)) : 0; };
  const t0 = Date.now(); let letzteZeit = -99, letztesEreignis = -99, nE = 0; const gesehen = new Map();
  while ((Date.now() - t0) / 1000 < SEK) {
    const t = (Date.now() - t0) / 1000;
    const st = await lies(); if (!st.s) { await seite.waitForTimeout(200); continue; }
    const P = ort(st), L = P.filter((p) => !p.raus);
    if (st.schilder) protokoll.schilderProben.push({ t: Math.round(t * 10) / 10, ...st.schilder });
    const neu = st.s.fx.map((f) => ({ ...f, wer: f.wi >= 0 ? f.wi : f.wer, ziel: f.zi >= 0 ? f.zi : f.ziel })).filter((f) => ["schuss", "einschlag", "heilen", "block", "rempler"].includes(f.typ) && f.alter < 0.5 && f.wer >= 0 && f.ziel >= 0 && f.wer !== f.ziel && !(f.typ === "einschlag" && P[f.wer] && ["fernkampf", "magie"].includes(P[f.wer].r))).filter((f) => { const k = f.typ + f.wer + ">" + f.ziel; if (gesehen.has(k) && t - gesehen.get(k) < 2.5) return false; gesehen.set(k, t); return true; });
    if (neu.length && nE < MAXE && t - letztesEreignis > 1.8) {
      const f = neu[0]; nE++; letztesEreignis = t;
      const datei = `${NAME}-e${String(nE).padStart(2, "0")}-${f.typ}.jpg`;
      await seite.locator("#cv").screenshot({ path: path.join(OUT, datei), type: "jpeg", quality: 88 });
      protokoll.ereignisse.push({ datei, t: Math.round(t), uhr: st.uhr, typ: f.typ, akteur: P[f.wer].n, akteurRolle: P[f.wer].r, ziel: P[f.ziel].n, zielRolle: P[f.ziel].r, abstandPunkte: f.typ === "einschlag" ? Math.round(d(P[f.wer], P[f.ziel])) : f.abstand, abstandMeter: Math.round(((f.typ === "einschlag" ? d(P[f.wer], P[f.ziel]) : f.abstand) / 44) * 10) / 10, treffer: f.treffer });
    }
    if (t - letzteZeit >= TAKT) {
      letzteZeit = t; const datei = `${NAME}-t${String(Math.round(t)).padStart(3, "0")}.jpg`;
      await seite.locator("#cv").screenshot({ path: path.join(OUT, datei), type: "jpeg", quality: 85 });
      const nah = L.map((a) => Math.min(...L.filter((c) => c.i !== a.i).map((c) => d(a, c))));
      protokoll.zeitbilder.push({ datei, t: Math.round(t), uhr: st.uhr, lebend: L.length, pulkIn100: pulkVon(P), naechsterAbstandMin: Math.round(Math.min(...nah)), schilder: st.schilder });
    }
    await seite.waitForTimeout(120);
  }
  fs.writeFileSync(path.join(OUT, NAME + ".json"), JSON.stringify(protokoll, null, 1) + "\n");
} finally { await b.close(); server.close(); }
const mittel = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 100) / 100 : 0);
const Z = protokoll.zeitbilder, S = protokoll.schilderProben;
const bericht = [
  `# TDM T3, Aufnahme ${NAME} (Verteilung ${VERT}, Schilder ${SCHILD})`, "",
  `Zeitbilder ${Z.length}, Pulk in 100 Punkten im Mittel ${mittel(Z.map((z) => z.pulkIn100))}, Anteil der Bilder mit 5 oder mehr: ${mittel(Z.map((z) => (z.pulkIn100 >= 5 ? 1 : 0)))}.`,
  `Schilder (alle ${S.length} Zeichnungen): Paare, die sich noch ueberdecken, im Mittel ${mittel(S.map((s) => s.paare))}, Anteil der Bilder mit mindestens einem ueberdeckten Paar ${mittel(S.map((s) => (s.paare > 0 ? 1 : 0)))}, ausgeduennte Namen im Mittel ${mittel(S.map((s) => s.aus))}, ohne Rollenzeile ${mittel(S.map((s) => s.ohneRolle))}.`, "",
  "| Bild | Zeit | Typ | Akteur | Ziel | Abstand (Punkte) | Abstand (m) |", "|---|---|---|---|---|---|---|",
  ...protokoll.ereignisse.map((e) => `| ${e.datei} | ${e.uhr || e.t + " s"} | ${e.typ} | ${e.akteur} (${e.akteurRolle}) | ${e.ziel} (${e.zielRolle}) | ${e.abstandPunkte} | ${e.abstandMeter} |`),
].join("\n") + "\n";
fs.writeFileSync(path.join(OUT, NAME + "-bericht.md"), bericht);
console.log(bericht);
console.log(JSON.stringify(protokoll.konsole));
