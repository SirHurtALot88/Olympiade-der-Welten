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
 * Gibt die Dateien einzeln pro Zeile aus. Ohne Basis (manueller Lauf, unbekannter Stand) oder wenn die
 * Modulgraph-Abfrage scheitert, gibt es die VOLLE Liste aus — im Zweifel wird mehr geprüft, nie weniger.
 *
 *   npx tsx scripts/ci-pr-testauswahl.ts <basis-sha-oder-ref>
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const WURZEL = process.cwd();
const TEST_ORDNER = join(WURZEL, "tests");

// Gleich wie scripts/fahre-persistenz-suiten.ts (tests/ci-auswahlen-wachsen-mit.test.ts hält beide gleich).
const PERSISTENZ_SIGNATUREN = ["lib/persistence/", "createPersistenceService", "OLY_APP_SQLITE_PATH"];

const WAECHTER_SIGNATUREN = ["readFileSync", "readdirSync", "existsSync", "execFileSync", "execSync", "spawnSync", "readFile("];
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
  try {
    const ausgabe = execFileSync("npx", ["vitest", "list", "--changed", basis, "--filesOnly"], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    betroffen = ausgabe
      .split("\n")
      .map((zeile) => zeile.trim())
      .filter((zeile) => /^tests\/.*\.test\.tsx?$/.test(zeile));
  } catch (fehler) {
    console.error(`vitest list --changed ${basis} fehlgeschlagen, es laeuft die volle Liste:`, fehler);
  }
}

const gewaehlt = new Set<string>();
if (betroffen === null) {
  alle.forEach((datei) => gewaehlt.add(datei));
} else {
  betroffen.forEach((datei) => gewaehlt.add(datei));
  alle.filter(istWaechter).forEach((datei) => gewaehlt.add(datei));
}

// `--persistenz` (19.12., CI-Wartezeit): dieselbe Auswahl, aber fuer den Job `persistenz-suiten` -- nur die
// Persistenz-Dateien (gleiche Signaturen wie scripts/fahre-persistenz-suiten.ts, die schweren eingeschlossen),
// die betroffen sind oder Waechter sind. Ohne Basis oder bei Fehler der Modulgraph-Abfrage: alle Persistenz-Dateien.
const nurPersistenz = process.argv.includes("--persistenz");
const liste = nurPersistenz
  ? [...gewaehlt].filter(istPersistenz).sort()
  : [...gewaehlt].filter((datei) => !ANDERSWO.has(datei) && !istPersistenz(datei)).sort();

console.error(
  nurPersistenz
    ? `PR-Persistenzauswahl: ${liste.length} von ${alle.filter(istPersistenz).length} Persistenz-Dateien (betroffen: ${betroffen?.length ?? "alle"})`
    : `PR-Testauswahl: ${liste.length} von ${alle.length} Dateien (betroffen: ${betroffen?.length ?? "alle"}, Wächter gesamt: ${alle.filter(istWaechter).length}, Persistenz: ${alle.filter(istPersistenz).length} laufen im Persistenz-Job)`,
);
for (const datei of liste) console.log(datei);
