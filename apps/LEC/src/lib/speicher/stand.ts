import type { PrismaClient } from "@prisma/client";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { resolveImageDir, resolveSqlitePath } from "../db/client";

/**
 * Speicherstand von LEC (Chris 24.12.2026, „LEC frisst so viel Speicher, was lässt sich komprimieren, was wird kaum genutzt“):
 * Arbeitsspeicher des Server-Prozesses, Größe der Datenbank samt WAL, freie Seiten, Platz je Tabelle und die Kartenbilder.
 * Nur lesen, ändert nichts. Agenten erreichen es mit dem Lese-Token unter GET /api/speicher.
 */

export interface SpeicherStand {
  prozess: { rssMb: number; heapBenutztMb: number; heapReserviertMb: number; externMb: number; laufzeitStunden: number };
  datenbank: { dateiMb: number; walMb: number; seiten: number; freieSeiten: number; freiMb: number; seitenGroesse: number };
  /** Alle Tabellen und Indizes mit Platz (aus dbstat), größte zuerst. */
  tabellen: { name: string; mb: number; zeilen: number | null }[];
  bilder: { dateien: number; mb: number };
}

const mb = (b: number | bigint) => Math.round((Number(b) / 1_048_576) * 10) / 10;

async function dateiGroesse(f: string): Promise<number> {
  try {
    return (await stat(f)).size;
  } catch {
    return 0;
  }
}

async function ordnerGroesse(dir: string): Promise<{ dateien: number; bytes: number }> {
  let dateien = 0;
  let bytes = 0;
  let eintraege;
  try {
    eintraege = await readdir(dir, { withFileTypes: true });
  } catch {
    return { dateien, bytes };
  }
  for (const e of eintraege) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) {
      const u = await ordnerGroesse(f);
      dateien += u.dateien;
      bytes += u.bytes;
    } else if (e.isFile()) {
      dateien++;
      bytes += await dateiGroesse(f);
    }
  }
  return { dateien, bytes };
}

export async function speicherStand(prisma: PrismaClient, opts: { sqlitePath?: string; imageDir?: string } = {}): Promise<SpeicherStand> {
  const sqlitePath = opts.sqlitePath ?? resolveSqlitePath();
  const m = process.memoryUsage();
  const pragma = async (name: string) => Number((await prisma.$queryRawUnsafe<Record<string, bigint | number>[]>(`PRAGMA ${name}`))[0]?.[name] ?? 0);
  const [seiten, freieSeiten, seitenGroesse] = [await pragma("page_count"), await pragma("freelist_count"), await pragma("page_size")];

  let tabellen: SpeicherStand["tabellen"] = [];
  try {
    const rows = await prisma.$queryRawUnsafe<{ name: string; bytes: bigint | number }[]>(
      "SELECT name, SUM(pgsize) AS bytes FROM dbstat GROUP BY name ORDER BY bytes DESC"
    );
    const echteTabellen = new Set(
      (await prisma.$queryRawUnsafe<{ name: string }[]>("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")).map((r) => r.name)
    );
    for (const r of rows) {
      let zeilen: number | null = null;
      if (echteTabellen.has(r.name)) {
        // Name stammt aus sqlite_schema, nicht vom Aufrufer; trotzdem in Anführungszeichen.
        const c = await prisma.$queryRawUnsafe<{ n: bigint | number }[]>(`SELECT COUNT(*) AS n FROM "${r.name.replace(/"/g, '""')}"`);
        zeilen = Number(c[0]?.n ?? 0);
      }
      tabellen.push({ name: r.name, mb: mb(r.bytes), zeilen });
    }
  } catch {
    tabellen = [];
  }

  const bilder = await ordnerGroesse(opts.imageDir ?? resolveImageDir());
  return {
    prozess: {
      rssMb: mb(m.rss),
      heapBenutztMb: mb(m.heapUsed),
      heapReserviertMb: mb(m.heapTotal),
      externMb: mb(m.external),
      laufzeitStunden: Math.round((process.uptime() / 3600) * 10) / 10,
    },
    datenbank: {
      dateiMb: mb(await dateiGroesse(sqlitePath)),
      walMb: mb(await dateiGroesse(`${sqlitePath}-wal`)),
      seiten,
      freieSeiten,
      freiMb: mb(freieSeiten * seitenGroesse),
      seitenGroesse,
    },
    tabellen,
    bilder: { dateien: bilder.dateien, mb: mb(bilder.bytes) },
  };
}
