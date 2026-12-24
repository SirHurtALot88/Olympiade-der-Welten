import { PrismaClient } from "@prisma/client";
import path from "node:path";

/**
 * Laufzeit-DB-Pfad kommt aus LEC_SQLITE_PATH (Konvention wie OLY_APP_SQLITE_PATH
 * in der Oly). Default lokal: apps/LEC/data/lec.sqlite (gitignored).
 */
export function resolveSqlitePath(): string {
  const configured = process.env.LEC_SQLITE_PATH;
  if (configured && configured.trim().length > 0) {
    // Immer absolut aufloesen (relativ zum cwd) -- siehe scripts/with-db-env.ts:
    // die Prisma-CLI wuerde eine relative "file:"-URL sonst relativ zum
    // prisma/-Ordner statt zum cwd aufloesen, was App und CLI auseinanderlaufen liesse.
    return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
  }
  return path.join(process.cwd(), "data", "lec.sqlite");
}

/** Kartenbilder liegen neben der SQLite, in Produktion also im Volume lec-data. */
export function resolveImageDir(): string {
  return path.join(path.dirname(resolveSqlitePath()), "images");
}

function createPrismaClient(): PrismaClient {
  const sqlitePath = resolveSqlitePath();
  // socket_timeout = Wartezeit auf eine Sperre in Sekunden (busy_timeout); Vorgabe 5 s war bei laufenden Abrufen zu knapp
  // („nicht gespeichert“, Chris 09.12.).
  return new PrismaClient({
    datasourceUrl: `file:${sqlitePath}?socket_timeout=20`,
  });
}

declare global {
  // eslint-disable-next-line no-var
  var __lecPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient = globalThis.__lecPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__lecPrisma = prisma;
}

/**
 * WAL-Modus (einmal je Datenbankdatei, bleibt gespeichert): Lesende blockieren keine Schreibenden mehr und umgekehrt. Vorher sperrte
 * z. B. die Neuberechnung des Sortiments das Speichern eines Häkchens oder Preises (Chris 09.12.: „Seite reagiert langsam, Preise setzen
 * klappt teilweise nicht, gecheckte Karten kommen wieder“). Gibt den neuen Modus zurück.
 */
export async function aktiviereWal(client: PrismaClient = prisma): Promise<string> {
  const rows = await client.$queryRawUnsafe<{ journal_mode: string }[]>("PRAGMA journal_mode=WAL");
  // NORMAL ist im WAL-Modus sicher (kein Datenverlust bei Absturz der App, nur beim Stromausfall die letzte Transaktion).
  await client.$queryRawUnsafe("PRAGMA synchronous=NORMAL");
  // Die WAL-Datei wuchs sonst nach großen Läufen und wurde nie wieder kleiner (Vorgabe -1 = unbegrenzt; Chris 24.12.2026, Speicher).
  await client.$queryRawUnsafe(`PRAGMA journal_size_limit=${WAL_GRENZE_BYTES}`);
  return rows[0]?.journal_mode ?? "?";
}

/** Nach einem Checkpoint wird die WAL-Datei auf höchstens diese Größe gekürzt. */
export const WAL_GRENZE_BYTES = 64 * 1024 * 1024;

/**
 * Nachts: alles aus der WAL-Datei in die Datenbank übernehmen und die WAL-Datei auf 0 kürzen. Es geht nichts verloren, die Daten stehen danach
 * nur in der Hauptdatei. Ist gerade ein Lesender aktiv, kürzt SQLite nicht (busy = 1) und es wird in der nächsten Nacht erneut versucht.
 */
export async function walKuerzen(client: PrismaClient = prisma): Promise<{ busy: number; seiten: number }> {
  const rows = await client.$queryRawUnsafe<{ busy: bigint | number; log: bigint | number; checkpointed: bigint | number }[]>("PRAGMA wal_checkpoint(TRUNCATE)");
  return { busy: Number(rows[0]?.busy ?? 0), seiten: Number(rows[0]?.checkpointed ?? 0) };
}
