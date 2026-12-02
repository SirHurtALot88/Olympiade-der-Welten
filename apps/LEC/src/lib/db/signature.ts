import { statSync } from "node:fs";
import { resolveSqlitePath } from "./client";

/**
 * Kennzeichen des Datenbankstands: Änderungszeit und Größe der SQLite-Datei (und ihres WAL, falls es eines gibt). Jede Schreibaktion ändert
 * mindestens eines davon. Ein Zwischenspeicher, der dieses Kennzeichen mitspeichert, ist nach jedem Schreiben ungültig, ohne dass jede
 * Schreibstelle der App davon wissen muss.
 */
export function dbSignature(path: string = resolveSqlitePath()): string {
  return [path, `${path}-wal`]
    .map((f) => {
      try {
        const s = statSync(f);
        return `${s.mtimeMs}:${s.size}`;
      } catch {
        return "-";
      }
    })
    .join("|");
}
