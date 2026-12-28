import fs from "node:fs";
import path from "node:path";

import type { PersistedSeasonDerivationsRecord } from "@/lib/foundation/materialize-season-derivations";
import { getDatabasePath } from "@/lib/persistence/sqlite";

function sidecarDirectory() {
  return path.join(path.dirname(getDatabasePath()), "derivations");
}

export function seasonDerivationsSidecarPath(saveId: string) {
  return path.join(sidecarDirectory(), `${saveId}.json`);
}

export function readSeasonDerivationsSidecar(saveId: string): PersistedSeasonDerivationsRecord | null {
  const filePath = seasonDerivationsSidecarPath(saveId);
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as PersistedSeasonDerivationsRecord;
    if (!parsed || typeof parsed !== "object" || typeof parsed.seasonId !== "string") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Was zuletzt in welche Datei ging. Schwache Referenz: haelt keinen alten Stand im Speicher. */
const zuletztGeschrieben = new Map<string, { record: WeakRef<PersistedSeasonDerivationsRecord>; stempel: string }>();

function dateiStempel(filePath: string): string | null {
  const info = fs.statSync(filePath, { throwIfNoEntry: false });
  return info ? `${info.size}|${info.mtimeMs}|${info.ino}` : null;
}

/** Derselbe Datensatz (dasselbe Objekt) und die Datei seither unberuehrt: nicht noch einmal mehrere MB schreiben (rund 30 ms je Speichern). */
export function writeSeasonDerivationsSidecar(saveId: string, record: PersistedSeasonDerivationsRecord) {
  const filePath = seasonDerivationsSidecarPath(saveId);
  const zuletzt = zuletztGeschrieben.get(filePath);
  if (zuletzt && zuletzt.record.deref() === record && dateiStempel(filePath) === zuletzt.stempel) return;
  fs.mkdirSync(sidecarDirectory(), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(record)}\n`, "utf8");
  zuletztGeschrieben.set(filePath, { record: new WeakRef(record), stempel: dateiStempel(filePath)! });
}

export function deleteSeasonDerivationsSidecar(saveId: string) {
  const filePath = seasonDerivationsSidecarPath(saveId);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export function clearSeasonDerivationsSidecarsForTests() {
  if (process.env.NODE_ENV !== "test" && process.env.VITEST !== "true") {
    throw new Error("clearSeasonDerivationsSidecarsForTests may only run in the test environment.");
  }

  const directory = sidecarDirectory();
  if (!fs.existsSync(directory)) {
    return;
  }

  for (const entry of fs.readdirSync(directory)) {
    if (entry.endsWith(".json")) {
      // Mehrere Testdateien raeumen dasselbe Verzeichnis parallel; eine Datei kann zwischen readdir und
      // unlink schon weg sein. force: true ignoriert genau das (ENOENT), statt den Testlauf zu sprengen.
      fs.rmSync(path.join(directory, entry), { force: true });
    }
  }
}
