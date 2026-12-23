/**
 * DIE TESTAUSWAHL FÜR PULL REQUESTS (Effizienz-Auftrag, Chris 05.12.).
 *
 * Auf `main` und bei `workflow_dispatch` läuft die volle Suite (vier Shards) unverändert. Auf einem
 * Pull Request ohne Label `volle-ci` und ohne Änderung an Paketen/Testgerüst/CI (Entscheidung in
 * `scripts/ci-umfang.sh`) läuft stattdessen genau die Auswahl, die dieses Skript ausgibt:
 *
 *   betroffene Tests  (Vitests Modulgraph: `vitest list --changed <basis>`)
 *   + WÄCHTERLISTE    (immer, s. u.)
 *   - Persistenz-Suiten      (laufen im Job `persistenz-suiten` ohnehin in voller Breite)
 *   - Chromium-/Schwer-Dateien (laufen in `arena-chromium-tests` bzw. `persistenz-suiten`)
 *
 * WARUM EINE WÄCHTERLISTE: `--changed` folgt nur Imports. Ein Test, der eine Quelldatei per
 * `readFileSync` liest (Quelltext-Wächter, Vertrags-Tests, Doku-/Daten-/Workflow-Prüfungen), hängt
 * nicht im Modulgraph, würde bei einer Änderung dieser Datei also NICHT gewählt — und genau diese
 * Klasse fängt, was Reviews übersehen. Deshalb laufen auf jedem PR zusätzlich
 *   1. jede Testdatei, die das Dateisystem oder einen Kindprozess liest (readFileSync, readdirSync,
 *      existsSync, execFileSync, execSync, spawnSync, readFile) — ERRECHNET, nicht aufgezählt, damit
 *      eine neue Wächter-Datei von selbst im Tor steht (dieselbe Lehre wie bei den Persistenz-Suiten);
 *   2. jede Datei, deren Name nach Wächter klingt (waechter, schranke, fingerabdruck, kalibrier,
 *      abnahme, invariant, gate, pflicht, quittung, vertrag, golden, snapshot, regression).
 *
 * SCHNELLE STUFE (22.12., Chris: kleine Änderungen in 5 Minuten): ein Wächter, der laut `ci-testdauern.json` länger als
 * 20 s läuft, bleibt auf dem PR weg, WENN ihn die Änderung nicht berührt (weder im Modulgraph noch nennt sein Quelltext
 * eine geänderte Datei beim Namen). Er läuft dann nach dem Merge auf `main`, das nach einem PR ohne volle Prüfung immer
 * alles fährt. Berührte Tests laufen unabhängig von ihrer Dauer.
 *
 * Gibt die Dateien einzeln pro Zeile aus. Ohne Basis (manueller Lauf, unbekannter Stand) oder wenn die
 * Modulgraph-Abfrage scheitert, gibt es die VOLLE Liste aus — im Zweifel wird mehr geprüft, nie weniger.
 *
 *   npx tsx scripts/ci-pr-testauswahl.ts <basis-sha-oder-ref>
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { flowDateien, RENDER_SIGNATUREN } from "./ci-testgruppen";

const WURZEL = process.cwd();
const TEST_ORDNER = join(WURZEL, "tests");

// Gleich wie scripts/fahre-persistenz-suiten.ts (tests/ci-auswahlen-wachsen-mit.test.ts hält beide gleich).
const PERSISTENZ_SIGNATUREN = ["lib/persistence/", "createPersistenceService", "OLY_APP_SQLITE_PATH"];

// Die Render-Signaturen gehoeren dazu: auf PRs ohne volle Pruefung laufen die Render-Waechter nur noch ueber diese Auswahl.
const WAECHTER_SIGNATUREN = ["readFileSync", "readdirSync", "existsSync", "execFileSync", "execSync", "spawnSync", "readFile(", ...RENDER_SIGNATUREN];
/** Ab dieser gemessenen Dauer laeuft ein unberuehrter Waechter erst auf main. */
const LANGSAM_AB_SEKUNDEN = 20;
const WAECHTER_NAME = /(waechter|schranke|fingerabdruck|kalibrier|abnahme|invariant|gate|pflicht|quittung|vertrag|golden|snapshot|regression)/i;

// Laufen anderswo: Chromium-Dateien in `arena-chromium-tests`, schwere Draft-Dateien in `persistenz-suiten`.
// Gleiche Ausschlussliste wie `full-test-suite` in ci.yml.
const ANDERSWO = new Set([
  "tests/arena-vorlauf-service.test.ts",
  "tests/arena-vorlauf-parity.test.ts",
  "tests/arena-eingabe-instabil.test.ts",
  "tests/arena-eingabe-stabil.test.ts",
  "tests/live-stand-welle1.test.ts",
  "tests/hud-system-basketball.test.ts",
  "tests/hud-system-welle1.test.ts",
  "tests/hud-system-climbing.test.ts",
]);

function sammle(ordner: string): string[] {
  const treffer: string[] = [];
  for (const eintrag of readdirSync(ordner)) {
    // Kurzlebige Probedateien aus tests/ci-auswahlen-wachsen-mit: sie koennen zwischen Auflisten und Lesen verschwinden.
    if (eintrag.startsWith("zzz-ci-auswahl-probe-")) continue;
    const pfad = join(ordner, eintrag);
    if (statSync(pfad).isDirectory()) {
      treffer.push(...sammle(pfad));
    } else if (/\.test\.tsx?$/.test(eintrag)) {
      treffer.push(pfad.slice(WURZEL.length + 1));
    }
  }
  return treffer;
}

const alle = sammle(TEST_ORDNER).sort();
const inhalt = new Map(alle.map((datei) => [datei, readFileSync(join(WURZEL, datei), "utf8")]));

const istPersistenz = (datei: string) => PERSISTENZ_SIGNATUREN.some((s) => inhalt.get(datei)!.includes(s));
const istWaechter = (datei: string) =>
  WAECHTER_NAME.test(datei) || WAECHTER_SIGNATUREN.some((s) => inhalt.get(datei)!.includes(s));

const basis = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "";

let betroffen: string[] | null = null;
if (basis && !/^0+$/.test(basis)) {
  // Zweiter Versuch (23.12.): laeuft `tests/ci-auswahlen-wachsen-mit` nebenher, kann seine kurzlebige Probedatei waehrend der
  // Abfrage verschwinden; die Abfrage bricht dann ab und `tests/ci-stufen` sah die volle Liste (rot in der CI).
  for (let versuch = 1; versuch <= 3 && betroffen === null; versuch += 1) {
    try {
      const ausgabe = execFileSync("npx", ["vitest", "list", "--changed", basis, "--filesOnly"], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      });
      betroffen = ausgabe
        .split("\n")
        .map((zeile) => zeile.trim())
        .filter((zeile) => inhalt.has(zeile));
    } catch (fehler) {
      console.error(`vitest list --changed ${basis} fehlgeschlagen (Versuch ${versuch} von 3, danach laeuft die volle Liste):`, fehler);
      if (versuch < 3) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2_000);
    }
  }
}

/** Namen der geänderten Dateien (ohne Endung, kurze mit Endung) — für Wächter, die per readFileSync lesen. */
function geaenderteNamen(): string[] {
  try {
    return execFileSync("git", ["diff", "--name-only", basis], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
      .split("\n")
      .filter(Boolean)
      .map((pfad) => pfad.split("/").pop()!)
      .map((name) => (name.replace(/\.[^.]+$/, "").length >= 6 ? name.replace(/\.[^.]+$/, "") : name));
  } catch {
    return [];
  }
}

const dauern = (JSON.parse(readFileSync(join(WURZEL, "scripts/ci-testdauern.json"), "utf8")) as { sekunden: Record<string, number> })
  .sekunden;

const gewaehlt = new Set<string>();
const verschoben: string[] = [];
if (betroffen === null) {
  alle.forEach((datei) => gewaehlt.add(datei));
} else {
  betroffen.forEach((datei) => gewaehlt.add(datei));
  const namen = geaenderteNamen();
  for (const datei of alle.filter(istWaechter)) {
    if (gewaehlt.has(datei)) continue;
    const langsam = (dauern[datei] ?? 0) > LANGSAM_AB_SEKUNDEN;
    if (langsam && !namen.some((name) => inhalt.get(datei)!.includes(name))) verschoben.push(datei);
    else gewaehlt.add(datei);
  }
}

// `--persistenz` (19.12., CI-Wartezeit): dieselbe Auswahl, aber fuer den Job `persistenz-suiten` -- nur die
// Persistenz-Dateien (gleiche Signaturen wie scripts/fahre-persistenz-suiten.ts, die schweren eingeschlossen),
// die betroffen sind oder Waechter sind. Ohne Basis oder bei Fehler der Modulgraph-Abfrage: alle Persistenz-Dateien.
const nurPersistenz = process.argv.includes("--persistenz");
// `ci:flow-smoke` faehrt der Job `pflicht-tests` auf jedem PR selbst.
const flow = new Set(flowDateien());
const liste = nurPersistenz
  ? [...gewaehlt].filter((datei) => istPersistenz(datei) && !flow.has(datei)).sort()
  : [...gewaehlt].filter((datei) => !ANDERSWO.has(datei) && !flow.has(datei) && !istPersistenz(datei)).sort();
if (verschoben.length > 0) console.error(`Langsame Waechter ohne Bezug zur Aenderung, laufen erst auf main: ${verschoben.length}`);

console.error(
  nurPersistenz
    ? `PR-Persistenzauswahl: ${liste.length} von ${alle.filter(istPersistenz).length} Persistenz-Dateien (betroffen: ${betroffen?.length ?? "alle"})`
    : `PR-Testauswahl: ${liste.length} von ${alle.length} Dateien (betroffen: ${betroffen?.length ?? "alle"}, Wächter gesamt: ${alle.filter(istWaechter).length}, Persistenz: ${alle.filter(istPersistenz).length} laufen im Persistenz-Job)`,
);
for (const datei of liste) console.log(datei);
