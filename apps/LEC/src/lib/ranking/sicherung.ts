/** Game Ranking: Aufbau der Sicherungsdatei (alle Dokumente, Pfad aufsteigend). Defekte Zeilen werden mit Fehlerhinweis uebernommen, nicht verschluckt. */
export type SicherungsZeile = { path: string; data: string; updatedAt: Date };
export type Sicherung = {
  format: "game-ranking-sicherung-1";
  erstelltAm: string;
  anzahl: number;
  docs: { path: string; updatedAt: string; data: unknown; fehler?: string }[];
};

export function baueSicherung(rows: SicherungsZeile[], jetzt: Date = new Date()): Sicherung {
  const docs = rows.map((r) => {
    try {
      return { path: r.path, updatedAt: r.updatedAt.toISOString(), data: JSON.parse(r.data) as unknown };
    } catch {
      return { path: r.path, updatedAt: r.updatedAt.toISOString(), data: r.data, fehler: "kein gueltiges JSON" };
    }
  });
  return { format: "game-ranking-sicherung-1", erstelltAm: jetzt.toISOString(), anzahl: docs.length, docs };
}

import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import type { PrismaClient } from "@prisma/client";

const DATEI = /^game-ranking-\d{4}-\d{2}-\d{2}\.json\.gz$/;
export const AUFBEWAHREN = 14;

/** Verzeichnis der Tagessicherungen: neben der LEC-Datenbank (Volume lec-data), sonst ./data. */
export function sicherungsVerzeichnis(env: NodeJS.ProcessEnv = process.env): string {
  const db = env.LEC_SQLITE_PATH;
  return join(db ? dirname(db) : join(process.cwd(), "data"), "ranking-sicherungen");
}

/** Schreibt höchstens eine Sicherung pro Tag (gzip) und behält die letzten AUFBEWAHREN Dateien. Gibt den Dateinamen zurück, wenn heute geschrieben wurde. */
export async function tagesSicherung(prisma: Pick<PrismaClient, "rankingDoc">, jetzt = new Date(), dir = sicherungsVerzeichnis()): Promise<string | null> {
  await mkdir(dir, { recursive: true });
  const name = `game-ranking-${jetzt.toISOString().slice(0, 10)}.json.gz`;
  const vorhanden = (await readdir(dir)).filter((f) => DATEI.test(f)).sort();
  if (vorhanden.includes(name)) return null;
  const rows = await prisma.rankingDoc.findMany({ orderBy: { path: "asc" } });
  if (rows.length === 0) return null;
  await writeFile(join(dir, name), gzipSync(JSON.stringify(baueSicherung(rows, jetzt))));
  const alle = [...vorhanden, name].sort();
  for (const alt of alle.slice(0, Math.max(0, alle.length - AUFBEWAHREN))) await unlink(join(dir, alt)).catch(() => undefined);
  return name;
}
