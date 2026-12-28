/** Wo die Werkstatt-Ablage auf dem Server liegt und wie sie geschrieben wird; ohne Abhängigkeiten, damit kein Ringimport entsteht. */
import fs from "node:fs";
import path from "node:path";

export function standDatei(): string {
  if (process.env.OLY_WERKSTATT_STAND) return process.env.OLY_WERKSTATT_STAND;
  const sqlite = process.env.OLY_APP_SQLITE_PATH;
  const basis = sqlite ? path.dirname(sqlite) : path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "persistence");
  return path.join(basis, "werkstatt", "pruefung.json");
}

/** Erst daneben schreiben, dann umbenennen: ein Abbruch lässt nie eine halbe Datei zurück. */
export function schreibeJsonSicher(pfad: string, inhalt: unknown) {
  fs.mkdirSync(path.dirname(pfad), { recursive: true });
  const temp = `${pfad}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(inhalt, null, 1));
  fs.renameSync(temp, pfad);
}
