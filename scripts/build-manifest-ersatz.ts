import { link, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

let laufendeNummer = 0;

async function liesTextWennDa(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/**
 * Legt eine Manifest-Datei nur an, wenn sie FEHLT, und überschreibt nie eine vorhandene.
 *
 * `run-next-build.ts` ruft das während des Baus jede Sekunde auf. Früher galt eine Datei, die Next gerade schrieb (kurz leer,
 * JSON unlesbar), als fehlend und wurde durch den Ersatz ersetzt; dem Ersatz für `pages-manifest.json` fehlt `/_error`, der Bau
 * brach mit „Cannot find module for page: /_error“ ab (CI 26.12.). `link` legt die fertige Datei in einem Schritt an und
 * scheitert mit EEXIST, sobald Next schneller war.
 */
export async function legeManifestAnWennFehlt(
  filePath: string,
  fallbackValue: unknown,
  options?: { alternatePath?: string; requireAlternate?: boolean },
): Promise<boolean> {
  if ((await liesTextWennDa(filePath)) !== null) return false;

  let inhalt = fallbackValue;
  const alternativ = options?.alternatePath ? await liesTextWennDa(options.alternatePath) : null;
  let alternativGelesen = false;
  if (alternativ !== null) {
    try {
      inhalt = JSON.parse(alternativ) as unknown;
      alternativGelesen = true;
    } catch {
      // unlesbare Zweitdatei: beim Ersatzwert bleiben
    }
  }
  if (!alternativGelesen && options?.requireAlternate) return false;

  await mkdir(path.dirname(filePath), { recursive: true });
  laufendeNummer += 1;
  const vorlaeufig = `${filePath}.${process.pid}-${laufendeNummer}.tmp`;
  try {
    await writeFile(vorlaeufig, JSON.stringify(inhalt, null, 2), "utf8");
    await link(vorlaeufig, filePath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  } finally {
    await rm(vorlaeufig, { force: true });
  }
}
