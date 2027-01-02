#!/usr/bin/env node
/**
 * TEMPO-WÄCHTER (Chris, 28.12.): spielt an einem festen Spielstand einen Spieltag nach und wird rot, wenn das Spiel langsamer,
 * gefräßiger oder der Spielstand dicker geworden ist. Regel und Schwellen: `docs/regeln/tempo-waechter.md`.
 *
 *   node scripts/tempo/waechter/waechter.mjs [--teil spieltag|saisonwechsel] [--basis <main-Ordner>] [--laeufe 3] [--bericht <datei.md>]
 *   node scripts/tempo/waechter/waechter.mjs --soll-schreiben --grund "warum die neuen Werte in Ordnung sind"
 *
 * Feste Zahlen (Lesen/Schreiben, Antwortgröße, Speicher, Spielstandgröße) gegen `data/generated/tempo-waechter-soll.json`,
 * Zeiten gegen denselben Lauf auf `--basis` (gleiche Maschine, abwechselnd, Median).
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

import { serverUmgebung } from "../schalter.mjs";
import { standGroesseKb } from "./groesse.cjs";
import { bewerte, bericht, sollAus } from "./bewerten.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, "../../..");
const SOLL = path.join(WURZEL, "data/generated/tempo-waechter-soll.json");
const args = Object.fromEntries(process.argv.slice(2).reduce((l, w, i, a) => (w.startsWith("--") ? [...l, [w.slice(2), a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : "1"]] : l), []));
const TEILE = args.teil ? [args.teil] : ["spieltag", "saisonwechsel"];
if (TEILE.some((t) => t !== "spieltag" && t !== "saisonwechsel")) throw new Error("--teil: spieltag oder saisonwechsel");
const SAVE_ID = "new-game-1798148950001-9ipc4q";
const ARBEIT = path.resolve(args.arbeit ?? "/tmp/oly-waechter");
if (!ARBEIT.startsWith("/tmp/")) throw new Error("--arbeit muss unter /tmp liegen");
if (args["soll-schreiben"] && (!args.grund || args.grund === "1")) {
  console.error('Neue Sollwerte nur mit Begründung: --soll-schreiben --grund "…"');
  process.exit(2);
}

rmSync(ARBEIT, { recursive: true, force: true });
mkdirSync(ARBEIT, { recursive: true });
/** Der feste Spielstand je Teil: Spieltag 13 bzw. Saisonende kurz vor dem Wechsel. Die Ausrüstungs-Saat steht im Stand und ist damit fest. */
function stand(teil) {
  const datei = path.join(ARBEIT, `stand-${teil}.sqlite`);
  if (!existsSync(datei)) writeFileSync(datei, gunzipSync(readFileSync(path.join(HIER, `stand-${teil === "spieltag" ? "spieltag" : "saisonende"}.sqlite.gz`))));
  return datei;
}

/** Der Vergleichsordner (main) wird mit DEMSELBEN Messwerkzeug und Spielstand gemessen wie dieser Stand. */
let basis = null;
if (args.basis) {
  basis = path.resolve(args.basis);
  cpSync(path.join(WURZEL, "scripts/tempo"), path.join(basis, "scripts/tempo"), { recursive: true, force: true });
  if (!existsSync(path.join(basis, "node_modules"))) symlinkSync(path.join(WURZEL, "node_modules"), path.join(basis, "node_modules"));
}

/** Ein Durchgang eines Teils im Ordner des zu messenden Codes, in einem eigenen Prozess an einer frischen Kopie. */
function einLauf(teil, ordner, name) {
  const d = path.join(ARBEIT, name);
  const kinder = path.join(d, "kinder");
  mkdirSync(kinder, { recursive: true });
  const db = path.join(d, "spiel.sqlite");
  cpSync(stand(teil), db);
  process.chdir(ordner);
  const env = serverUmgebung();
  process.chdir(WURZEL);
  // Saisonwechsel mit engem Heap (2.1.): bei 4096 räumt Node erst spät auf, die Spitze zeigt dann liegen gebliebenen Müll statt Bedarf
  // und schwankte am selben Code zwischen 2.260 und 3.130 MB. Gebraucht werden rund 700 MB; wer deutlich mehr braucht, kommt mit 1000
  // nicht mehr durch, und der Teil wird rot („ließ sich nicht durchspielen“, im Protokoll „heap out of memory“).
  const heapMb = teil === "saisonwechsel" ? 1000 : 4096;
  Object.assign(env, {
    OLY_APP_SQLITE_PATH: db,
    OLY_WAECHTER_DIR: kinder,
    // Aus demselben Grund der Abschluss-Kindprozess: mit 1024 sprang er am selben Code zwischen 870 und 1.050 MB, mit 400 bleibt er bei 680 bis 720.
    OLY_ABSCHLUSS_NEBENLAUF_MAX_HEAP_MB: "400",
    NODE_OPTIONS: `--max-old-space-size=${heapMb} --require ${path.join(ordner, "scripts/tempo/waechter/preload.cjs")}`,
  });
  const aus = path.join(d, "ergebnis.json");
  const optionen = { cwd: ordner, env, maxBuffer: 256 * 1024 * 1024, timeout: 600_000 };
  const r =
    teil === "spieltag"
      ? spawnSync("sh", ["-c", 'OLY_WAECHTER_HAUPT=$$ exec node --import tsx scripts/tempo/waechter/lauf.ts "$0"', aus], optionen)
      : // Dieselbe Station wie beim Vergleich alt gegen neu (`station-rechnen.ts`), im eigenen Prozess gerechnet.
        spawnSync(process.execPath, ["--import", "tsx", "scripts/tempo/station-rechnen.ts", SAVE_ID, "wechsel"], { ...optionen, env: { ...env, OLY_WOCHEN_NEBENLAUF: "aus" } });
  writeFileSync(path.join(d, "log.txt"), Buffer.concat([r.stdout ?? Buffer.alloc(0), r.stderr ?? Buffer.alloc(0)]));
  let ergebnis = null;
  if (r.status === 0 && teil === "spieltag" && existsSync(aus)) ergebnis = JSON.parse(readFileSync(aus, "utf8"));
  if (r.status === 0 && teil === "saisonwechsel") ergebnis = wechselErgebnis(String(r.stdout), kinder, db);
  rmSync(db, { force: true });
  if (!ergebnis) console.error(String(r.stderr ?? "").slice(-4000));
  return ergebnis;
}

function wechselErgebnis(ausgabe, kinder, db) {
  const zeile = /^STATION (.*)$/m.exec(ausgabe);
  if (!zeile) return null;
  const { ms } = JSON.parse(zeile[1]);
  const prozesse = readdirSync(kinder).map((f) => JSON.parse(readFileSync(path.join(kinder, f), "utf8")));
  const summe = (art) => prozesse.reduce((s, p) => s + p[art], 0);
  return {
    schritte: [
      {
        name: "Saisonwechsel",
        ms,
        ruhigMs: ms,
        gelesen: summe("gelesen"),
        geschrieben: summe("geschrieben"),
        zeilen: summe("zeilen"),
        schreibBytes: summe("bytes"),
        fehler: summe("geschrieben") > 0 ? [] : ["Der Saisonwechsel hat nichts gespeichert"],
      },
    ],
    wechselSpitzeMb: Math.round(Math.max(0, ...prozesse.map((p) => p.spitzeKb)) / 1024),
    standNachWechselKb: standGroesseKb(db, SAVE_ID),
  };
}

const beginn = Date.now();
const gemessen = {};
for (const teil of TEILE) {
  // Der Saisonwechsel läuft einmal je Seite: er dauert lang, und seine Zahlen schwanken nicht.
  const anzahl = Number(args.laeufe ?? (teil === "spieltag" ? 3 : 1));
  const hier = [];
  const dort = [];
  for (let i = 1; i <= anzahl; i += 1) {
    if (basis) {
      console.log(`${teil} ${i}/${anzahl}: Vergleichsstand`);
      const b = einLauf(teil, basis, `${teil}-basis-${i}`);
      if (b) dort.push(b);
      else console.log("Vergleichsstand ließ sich nicht messen, Zeiten werden nicht verglichen.");
    }
    console.log(`${teil} ${i}/${anzahl}: dieser Stand`);
    const h = einLauf(teil, WURZEL, `${teil}-hier-${i}`);
    if (!h) {
      console.error(`ROT: Der Teil „${teil}“ ließ sich nicht durchspielen (Protokoll in ${ARBEIT}).`);
      process.exit(1);
    }
    hier.push(h);
  }
  gemessen[teil] = { hier, dort, anzahl };
}

const alt = existsSync(SOLL) ? JSON.parse(readFileSync(SOLL, "utf8")) : null;
if (args["soll-schreiben"]) {
  mkdirSync(path.dirname(SOLL), { recursive: true });
  const neu = sollAus(Object.fromEntries(TEILE.map((t) => [t, gemessen[t].hier])), args.grund, alt);
  writeFileSync(SOLL, `${JSON.stringify(neu, null, 2)}\n`);
  console.log(`Sollwerte geschrieben: ${path.relative(WURZEL, SOLL)}`);
  process.exit(0);
}
if (!alt) {
  console.error("ROT: Sollwerte fehlen (data/generated/tempo-waechter-soll.json).");
  process.exit(1);
}

let rot = false;
const texte = TEILE.map((teil) => {
  const { hier, dort, anzahl } = gemessen[teil];
  const ergebnis = bewerte({ soll: alt.teile[teil], hier, basis: dort });
  rot ||= ergebnis.rot.length > 0;
  return bericht(ergebnis, { teil, laeufe: anzahl, mitBasis: dort.length > 0 });
});
const dauerS = Math.round((Date.now() - beginn) / 1000);
const text = `${texte.join("\n\n")}\n\nDauer des Wächters ${Math.floor(dauerS / 60)} min ${dauerS % 60} s.\n`;
console.log(`\n${text}`);
if (args.bericht) writeFileSync(args.bericht, text);
process.exit(rot ? 1 : 0);
