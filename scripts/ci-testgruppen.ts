/**
 * WELCHER CI-JOB FÄHRT WELCHE TESTDATEI (22.12., Auftrag Chris: Prüfungen beschleunigen).
 *
 * DER ANLASS, gemessen an einem vollen Lauf auf main (Run 51035688821): 1.937 Testdateien, aber 2.545
 * Dateiläufe. 532 Dateien liefen zweimal, 39 dreimal, von 306 Testminuten waren 117 Wiederholung. Die volle
 * Suite fuhr alles, was die Jobs daneben ohnehin fahren.
 *
 * DIE REGEL für einen vollen Lauf (main, workflow_dispatch, Label volle-ci, Infrastruktur berührt): jede
 * Testdatei läuft in GENAU EINEM Job. Die Reihenfolge der Zuteilung:
 *   1. `test-and-smoke` (Pflicht-Check, bleibt wie er ist): flow-smoke, Quelltext-Wächter, Render-Wächter.
 *   2. `arena-chromium-tests`: die Dateien, die ein echtes Chromium brauchen (ARENA_CHROMIUM).
 *   3. `persistenz-suiten`: alles Übrige, das die Persistenzschicht anfasst.
 *   4. `full-test-suite`: der ganze Rest.
 * Der Rest wird durch Abziehen gebildet, nicht durch Aufzählen: eine neue Testdatei landet immer irgendwo.
 * `tests/ci-testgruppen.test.ts` hält die Aufteilung fest.
 *
 * Pull Requests ohne erzwungene Volle wählen weiter über `scripts/ci-pr-testauswahl.ts` aus.
 *
 *   npx tsx scripts/ci-testgruppen.ts <pflicht|arena|persistenz|rest>   eine Gruppe, eine Datei je Zeile
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const WURZEL = process.cwd();

/** Laufen im Job `arena-chromium-tests`, je ein eigener `npx vitest run`-Schritt in ci.yml. */
export const ARENA_CHROMIUM = [
  "tests/arena-vorlauf-parity.test.ts",
  "tests/arena-vorlauf-service.test.ts",
  "tests/battle-mode-arena-ausfall-sichtbar.test.ts",
  "tests/battle-mode-auto-run-invarianten.test.ts",
  "tests/mini-dm-ffa-render-formkarten-isolation.test.ts",
  "tests/live-stand-welle1.test.ts",
  "tests/hud-system-basketball.test.ts",
  "tests/hud-system-welle1.test.ts",
  "tests/hud-system-climbing.test.ts",
];

const QUELLTEXT_SIGNATUREN = ["readFileSync(join(process.cwd()", "readFileSync(path.join(process.cwd()"];
export const RENDER_SIGNATUREN = ["@testing-library/react", "renderToStaticMarkup", "renderToString"];
const PERSISTENZ_SIGNATUREN = ["lib/persistence/", "createPersistenceService", "OLY_APP_SQLITE_PATH"];

function sammle(ordner: string): string[] {
  const treffer: string[] = [];
  for (const eintrag of readdirSync(ordner, { withFileTypes: true })) {
    const pfad = join(ordner, eintrag.name);
    if (eintrag.isDirectory()) {
      treffer.push(...sammle(pfad));
    } else if (/\.test\.tsx?$/.test(eintrag.name)) {
      treffer.push(pfad.slice(WURZEL.length + 1));
    }
  }
  return treffer;
}

export function alleTestdateien(): string[] {
  return sammle(join(WURZEL, "tests")).sort();
}

/** `ci-auswahlen-wachsen-mit` legt kurz eine Probedatei an; sie kann zwischen Auflisten und Lesen wieder weg sein. */
function lies(datei: string): string {
  try {
    return readFileSync(join(WURZEL, datei), "utf8");
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw fehler;
  }
}

function mitSignatur(signaturen: string[]): string[] {
  return alleTestdateien().filter((datei) => {
    const inhalt = lies(datei);
    return signaturen.some((signatur) => inhalt.includes(signatur));
  });
}

/** Die feste Liste aus `ci:flow-smoke` (package.json). */
export function flowDateien(): string[] {
  const paket = JSON.parse(readFileSync(join(WURZEL, "package.json"), "utf8")) as { scripts: Record<string, string> };
  return paket.scripts["ci:flow-smoke"]!.split(" ").filter((teil) => teil.startsWith("tests/"));
}

/** Quelltext-Wächter, ohne das, was `ci:flow-smoke` im selben Job schon gefahren hat. */
export function quelltextWaechter(): string[] {
  const flow = new Set(flowDateien());
  return mitSignatur(QUELLTEXT_SIGNATUREN).filter((datei) => !flow.has(datei));
}

/** Render-Wächter, ohne das, was die beiden Schritte davor im selben Job schon gefahren haben. */
export function renderWaechter(): string[] {
  const schon = new Set([...flowDateien(), ...mitSignatur(QUELLTEXT_SIGNATUREN)]);
  return mitSignatur(RENDER_SIGNATUREN).filter((datei) => !schon.has(datei));
}

export function pflichtDateien(): string[] {
  return [...new Set([...flowDateien(), ...quelltextWaechter(), ...renderWaechter()])].sort();
}

/** Alle Persistenz-Suiten, auch die, die in einem vollen Lauf anderswo laufen. */
export function persistenzDateien(): string[] {
  return mitSignatur(PERSISTENZ_SIGNATUREN);
}

export type Gruppe = "pflicht" | "arena" | "persistenz" | "rest";

/** Die Aufteilung eines vollen Laufs: paarweise disjunkt, zusammen alle Testdateien. */
export function gruppenVollerLauf(): Record<Gruppe, string[]> {
  const pflicht = pflichtDateien();
  const vergeben = new Set([...pflicht, ...ARENA_CHROMIUM]);
  const persistenz = persistenzDateien().filter((datei) => !vergeben.has(datei));
  persistenz.forEach((datei) => vergeben.add(datei));
  const rest = alleTestdateien().filter((datei) => !vergeben.has(datei));
  return { pflicht, arena: ARENA_CHROMIUM, persistenz, rest };
}

if (process.argv[1]?.endsWith("ci-testgruppen.ts")) {
  const gruppe = process.argv[2] as Gruppe;
  const liste = gruppenVollerLauf()[gruppe];
  // Nie still leer: ein leerer Aufruf liesse `vitest run` ohne Filter ALLES fahren bzw. nichts prüfen.
  if (!liste || liste.length === 0) {
    console.error(`Unbekannte oder leere Testgruppe "${process.argv[2] ?? ""}" (pflicht, arena, persistenz, rest).`);
    process.exit(1);
  }
  console.log(liste.join("\n"));
}
