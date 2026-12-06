// @ts-check
/**
 * MESSCACHE (06.12., Backlog #24): rho-/Pp-Messungen je Disziplin unter einem Hash ablegen und nur neu
 * messen, wenn sich etwas geaendert hat, das die Messung beeinflussen kann. Der Fingerabdruck der Wertung
 * (`pruefe-wertung-fingerabdruck.mjs`) bleibt BEWUSST ungecacht -- er ist die Pruefung.
 *
 * KORREKTHEIT VOR TEMPO: ein falscher Treffer waere schlimmer als eine langsame Messung. Deshalb gilt:
 * im Zweifel in den Hash. Der Schluessel ist ein SHA-256 ueber
 *   (a) die Inhalte aller Engine-Module, die die Disziplin liest: EIGEN + CHASSIS + KERN laut
 *       `moduleFuerDisziplin()` (arena-engine/CLAUDE.md); Module OHNE Etikett zaehlen immer mit.
 *       Stimmt die zusammengesetzte Gesamtdatei nicht Byte fuer Byte mit den Modulen ueberein (jemand hat
 *       die Gesamtdatei von Hand angefasst) oder ist die Disziplin unbekannt, faellt der Schluessel auf
 *       die GANZE Gesamtdatei zurueck. Ein anderes Mockup-Verzeichnis (OLY_SEITE / vierter Aufrufwert)
 *       hasht ebenfalls die ganzen Dateien dieses Verzeichnisses.
 *   (b) die Rezept-/Gewichtsdateien: `battle-mode.rezepte.js`, `battle-mode.kulissen.js`
 *       (Kulissen-Profile = Eignungs-Offsets), `official-discipline-weights.ts`, `spiel-eignung-overrides.ts`,
 *       `lib/battle/arena-kulisse.ts`, das Manifest `arena-engine/reihenfolge.json`. NICHT dabei:
 *       `battle-mode.figuren.js` (reine Optik, der Node-Motor laedt sie gar nicht und ist gegen Chromium
 *       bitgleich).
 *   (c) die Messparameter (Saaten, n, k, Schalter, Kaderquelle ... -- was der Aufrufer uebergibt), den
 *       Motor (node/chromium; bei node zusaetzlich die Dateien des Node-Motors und die V8-Version) und
 *       die Umgebungsvariablen, die die Messung steuern (OLY_FORM_MODUS, OLY_SEITE, OLY_KADER_FAMILIE).
 *   (d) eine Versionsnummer des Messskripts (Konstante im Skript) plus den Inhalt von
 *       `scripts/lib/rangtreue-messung.mjs` (dort steht die Auswertung).
 *
 * Restrisiko (bewusst offen): der Modulschnitt ist die Behauptung des Manifests. Liest EIGEN-Code einer
 * Disziplin A in Wahrheit Code, der nur das Etikett einer Disziplin B traegt, sieht der Cache von A eine
 * Aenderung an B nicht. Fuer die endgueltige Abnahmezahl einer Engine-Aenderung, die ueber ihre
 * Modulgrenze hinauswirkt: `--ohne-cache`.
 *
 * ABLAGE: `<gemeinsamer Ort>/<disziplin>/<hash>.json`. Gemeinsamer Ort = `data/cache/messungen` im
 * HAUPT-Arbeitsbaum (ueber `git rev-parse --git-common-dir`), damit parallele Agenten-Worktrees auf
 * demselben Rechner Ergebnisse teilen -- sicher, weil der Hash den Inhalt traegt, nicht den Pfad.
 * Ohne Git oder bei nicht beschreibbarem Ort: `data/cache/messungen` im eigenen Arbeitsbaum.
 * `OLY_MESSCACHE_DIR` ueberschreibt. Alles unter `data/cache/` ist gitignored.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, accessSync, constants } from "node:fs";
import path from "node:path";
import { REPO_WURZEL, ladeManifest, moduleFuerDisziplin, disziplinAus } from "./engine-module.mjs";

/** Format des Cache-Eintrags / des Schluessels. Hochzaehlen, wenn sich die Hash-Bildung aendert. */
export const MESSCACHE_FORMAT = 1;

const sha = (/** @type {Buffer | string} */ b) => createHash("sha256").update(b).digest("hex");

/** Dateien, die die Wertung/Eignung einer Disziplin lesen koennen, relativ zur Repo-Wurzel (Ziffer b). */
export const REZEPT_DATEIEN = [
  "public/mockups/battle-mode.rezepte.js",
  "public/mockups/battle-mode.kulissen.js",
  "lib/player-generator/official-discipline-weights.ts",
  "lib/player-generator/spiel-eignung-overrides.ts",
  "lib/battle/arena-kulisse.ts",
  "arena-engine/reihenfolge.json",
];
const NODE_MOTOR_DATEIEN = [
  "lib/battle/arena-node-motor.mjs",
  "lib/battle/arena-node-chromium-mathe.mjs",
  "scripts/lib/node-arena-seite.mjs",
];
const MESS_LIB = "scripts/lib/rangtreue-messung.mjs";
const MESSUMGEBUNG = ["OLY_FORM_MODUS", "OLY_SEITE", "OLY_KADER_FAMILIE"];

/** SHA einer Datei oder "fehlt" (eine fehlende Datei ist selbst ein Hash-Bestandteil). */
function dateiHash(/** @type {string} */ pfad) {
  return existsSync(pfad) ? sha(readFileSync(pfad)) : "fehlt";
}

/** Stabile JSON-Form (Schluessel sortiert), damit die Parameter-Reihenfolge den Hash nicht bewegt. */
export function stabilJson(/** @type {unknown} */ wert) {
  /** @type {(w: any) => any} */
  const sortiere = (w) => {
    if (Array.isArray(w)) return w.map(sortiere);
    if (w && typeof w === "object") {
      return Object.fromEntries(Object.keys(w).sort().map((k) => [k, sortiere(w[k])]));
    }
    if (typeof w === "number" && !Number.isFinite(w)) return String(w);
    return w === undefined ? null : w;
  };
  return JSON.stringify(sortiere(wert));
}

/**
 * Modul-Bestandteile (Ziffer a): `{ modus, module: [[datei, hash]...] }`. Wirft nie; im Zweifel Gesamtdatei.
 * @param {string} disziplin
 * @param {string} mockupVerzeichnis
 * @param {string} wurzel
 */
export function engineBestandteile(disziplin, mockupVerzeichnis, wurzel = REPO_WURZEL) {
  const gesamtPfad = path.join(mockupVerzeichnis, "battle-mode.engine.js");
  const gesamt = existsSync(gesamtPfad) ? readFileSync(gesamtPfad) : null;
  const ganz = (/** @type {string} */ grund) => ({
    modus: `gesamtdatei (${grund})`,
    module: [["battle-mode.engine.js", gesamt ? sha(gesamt) : "fehlt"]],
  });
  const standard = path.resolve(mockupVerzeichnis) === path.resolve(wurzel, "public/mockups");
  if (!standard) return ganz("anderes Mockup-Verzeichnis");
  if (!gesamt) return ganz("Gesamtdatei fehlt");
  try {
    const manifest = ladeManifest(path.join(wurzel, "arena-engine/reihenfolge.json"));
    const modulDir = path.join(wurzel, "arena-engine");
    const alle = manifest.module.map((m) => ({ m, inhalt: readFileSync(path.join(modulDir, m.datei)) }));
    if (!Buffer.concat(alle.map((x) => x.inhalt)).equals(gesamt)) return ganz("Module und Gesamtdatei weichen ab");
    if (!disziplinAus(manifest, disziplin)) return ganz(`Disziplin ${disziplin} unbekannt`);
    const l = moduleFuerDisziplin(manifest, disziplin);
    const gelesen = new Set([...l.eigen, ...l.chassis, ...l.kern].map((m) => m.datei));
    // Module ohne Etikett: nicht zuzuordnen, also immer dabei.
    for (const { m } of alle) if (!m.disziplinen || m.disziplinen.length === 0) gelesen.add(m.datei);
    const module = alle
      .filter(({ m }) => gelesen.has(m.datei))
      .map(({ m, inhalt }) => /** @type {[string, string]} */ ([m.datei, sha(inhalt)]));
    return { modus: "module", module };
  } catch (e) {
    return ganz(`Manifest nicht lesbar: ${String(e).slice(0, 60)}`);
  }
}

/**
 * Berechnet den Cache-Schluessel.
 * @param {{
 *   disziplin: string,
 *   parameter: unknown,
 *   skriptVersion: string,
 *   motor: "node" | "chromium",
 *   mockupVerzeichnis?: string,
 *   wurzel?: string,
 * }} p
 * @returns {{ hash: string, bestandteile: Record<string, unknown> }}
 */
export function messSchluessel(p) {
  const wurzel = p.wurzel ?? REPO_WURZEL;
  const mockup = p.mockupVerzeichnis ?? path.join(wurzel, "public/mockups");
  const standard = path.resolve(mockup) === path.resolve(wurzel, "public/mockups");
  const engine = engineBestandteile(p.disziplin, mockup, wurzel);
  /** @type {[string, string][]} */
  const dateien = REZEPT_DATEIEN.map((d) => [d, dateiHash(path.join(wurzel, d))]);
  if (!standard) {
    // Anderes Mockup-Verzeichnis: dessen Rezept-/Kulissen-Dateien sind die, die gemessen werden.
    for (const d of ["battle-mode.rezepte.js", "battle-mode.kulissen.js"]) {
      dateien.push([`@seite/${d}`, dateiHash(path.join(mockup, d))]);
    }
  }
  dateien.push([MESS_LIB, dateiHash(path.join(wurzel, MESS_LIB))]);
  const motorTeil = p.motor === "node"
    ? { motor: "node", v8: process.versions.v8, dateien: NODE_MOTOR_DATEIEN.map((d) => [d, dateiHash(path.join(wurzel, d))]) }
    : { motor: "chromium" };
  const umgebung = Object.fromEntries(MESSUMGEBUNG.map((k) => [k, process.env[k] ?? null]));
  const bestandteile = {
    format: MESSCACHE_FORMAT, disziplin: p.disziplin, skriptVersion: p.skriptVersion,
    engine, dateien, motor: motorTeil, umgebung, parameter: p.parameter,
  };
  return { hash: sha(stabilJson(bestandteile)), bestandteile };
}

/** Gemeinsamer Cache-Ort (s. Dateikopf). */
export function cacheWurzel(wurzel = REPO_WURZEL) {
  if (process.env.OLY_MESSCACHE_DIR) return path.resolve(process.env.OLY_MESSCACHE_DIR);
  const lokal = path.join(wurzel, "data/cache/messungen");
  try {
    const gemeinsam = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
      cwd: wurzel, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const hauptbaum = path.dirname(gemeinsam);
    if (path.basename(gemeinsam) === ".git" && existsSync(hauptbaum)) {
      accessSync(hauptbaum, constants.W_OK);
      return path.join(hauptbaum, "data/cache/messungen");
    }
  } catch { /* kein Git / nicht beschreibbar -> lokal */ }
  return lokal;
}

// JSON mit NaN/Infinity (JSON.stringify macht daraus null -- das wuerde beim Lesen .toFixed() brechen).
const SONDER = "__oly_zahl";
const schreibeJson = (/** @type {unknown} */ w) => JSON.stringify(w, (_k, v) => {
  if (typeof v === "number" && !Number.isFinite(v)) return { [SONDER]: String(v) };
  return v;
}, 1);
const leseJson = (/** @type {string} */ t) => JSON.parse(t, (/** @type {string} */ _k, /** @type {any} */ v) => {
  if (v && typeof v === "object" && SONDER in v) return Number(v[SONDER]);
  return v;
});

const eintragPfad = (/** @type {string} */ ort, /** @type {string} */ disziplin, /** @type {string} */ hash) =>
  path.join(ort, disziplin.replace(/[^\w.@-]/g, "_"), `${hash}.json`);

/** Liest einen Eintrag oder null (fehlt, kaputt, falscher Hash/Format). */
export function cacheLesen(/** @type {string} */ ort, /** @type {string} */ disziplin, /** @type {string} */ hash) {
  try {
    const e = leseJson(readFileSync(eintragPfad(ort, disziplin, hash), "utf8"));
    return e && e.hash === hash && e.format === MESSCACHE_FORMAT && "ergebnis" in e ? e : null;
  } catch { return null; }
}

/** Schreibt atomar (Temp-Datei + rename), damit parallele Agenten nie eine halbe Datei lesen. */
export function cacheSchreiben(
  /** @type {string} */ ort, /** @type {string} */ disziplin,
  /** @type {{ hash: string, bestandteile: Record<string, unknown> }} */ schluessel,
  /** @type {unknown} */ ergebnis, /** @type {number} */ dauerSekunden,
) {
  try {
    const pfad = eintragPfad(ort, disziplin, schluessel.hash);
    mkdirSync(path.dirname(pfad), { recursive: true });
    const tmp = `${pfad}.${process.pid}.tmp`;
    writeFileSync(tmp, schreibeJson({
      format: MESSCACHE_FORMAT, hash: schluessel.hash, disziplin,
      erzeugt: new Date().toISOString(), dauerSekunden, bestandteile: schluessel.bestandteile, ergebnis,
    }) + "\n");
    renameSync(tmp, pfad);
    return true;
  } catch { return false; }
}

/** `--ohne-cache` / `--cache-neu` aus den Argumenten. */
export function cacheSchalterAusArgs(/** @type {string[]} */ args) {
  return { ohneCache: args.includes("--ohne-cache"), cacheNeu: args.includes("--cache-neu") };
}
export const IST_CACHE_SCHALTER = (/** @type {string} */ a) => a === "--ohne-cache" || a === "--cache-neu";

/**
 * Misst mit Cache. `messen()` liefert das (JSON-faehige) Ergebnis. `--ohne-cache`: weder lesen noch schreiben;
 * `--cache-neu`: nicht lesen, aber das frische Ergebnis schreiben.
 * @template T
 * @param {{ disziplin: string, schluessel: { hash: string, bestandteile: Record<string, unknown> },
 *           schalter: { ohneCache: boolean, cacheNeu: boolean }, ort?: string, ausgabe?: (text: string) => void }} o
 * @param {() => Promise<T>} messen
 * @returns {Promise<{ ergebnis: T, ausCache: boolean, hash: string, dauerSekunden: number }>}
 */
export async function messeMitCache(o, messen) {
  const ort = o.ort ?? cacheWurzel();
  const sag = o.ausgabe ?? ((/** @type {string} */ t) => console.log(t));
  const kurz = o.schluessel.hash.slice(0, 12);
  if (!o.schalter.ohneCache && !o.schalter.cacheNeu) {
    const treffer = cacheLesen(ort, o.disziplin, o.schluessel.hash);
    if (treffer) {
      sag(`[Messcache] ${o.disziplin}: AUS CACHE (Hash ${kurz}, gemessen ${treffer.erzeugt}, damals ${Math.round(treffer.dauerSekunden)}s) -- neu messen: --cache-neu`);
      return { ergebnis: treffer.ergebnis, ausCache: true, hash: o.schluessel.hash, dauerSekunden: 0 };
    }
  }
  const t0 = Date.now();
  const ergebnis = await messen();
  const dauerSekunden = (Date.now() - t0) / 1000;
  if (o.schalter.ohneCache) {
    sag(`[Messcache] ${o.disziplin}: gemessen (--ohne-cache, nichts gespeichert)`);
  } else {
    const ok = cacheSchreiben(ort, o.disziplin, o.schluessel, ergebnis, dauerSekunden);
    sag(`[Messcache] ${o.disziplin}: frisch gemessen in ${dauerSekunden.toFixed(1)}s, ${ok ? `gespeichert (Hash ${kurz})` : "Speichern fehlgeschlagen"}`);
  }
  return { ergebnis, ausCache: false, hash: o.schluessel.hash, dauerSekunden };
}
