import type { PrismaClient } from "@prisma/client";

export interface LaufJson {
  id: string;
  name: string;
  startedAt: string;
  dauerMs: number;
  ok: boolean;
  ergebnis: string | null;
  fehler: string | null;
}

export interface LaufUebersicht {
  name: string;
  letzterLauf: string;
  letzterOk: boolean;
  letzterErfolg: string | null;
  laeufe: number;
  fehler: number;
  /** Fehler in Folge seit dem letzten Erfolg. */
  fehlerInFolge: number;
}

/** Wie viele Zeilen die Seite zeigt. */
export const PROTOKOLL_ZEILEN = 300;

/** Übersicht je Lauf (aus allen aufbewahrten Zeilen) und die neuesten Zeilen. Reine Rechnung, damit sie getestet werden kann. */
export function uebersichtAus(zeilen: LaufJson[]): LaufUebersicht[] {
  const proName = new Map<string, LaufJson[]>();
  for (const z of zeilen) {
    const l = proName.get(z.name) ?? [];
    l.push(z);
    proName.set(z.name, l);
  }
  const out: LaufUebersicht[] = [];
  for (const [name, liste] of proName) {
    const neu = [...liste].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const erfolg = neu.find((z) => z.ok);
    let folge = 0;
    for (const z of neu) {
      if (z.ok) break;
      folge++;
    }
    out.push({
      name,
      letzterLauf: neu[0].startedAt,
      letzterOk: neu[0].ok,
      letzterErfolg: erfolg?.startedAt ?? null,
      laeufe: neu.length,
      fehler: neu.filter((z) => !z.ok).length,
      fehlerInFolge: folge,
    });
  }
  // Kaputte zuerst, dann nach Name.
  return out.sort((a, b) => b.fehlerInFolge - a.fehlerInFolge || a.name.localeCompare(b.name, "de"));
}

export async function ladeProtokoll(prisma: PrismaClient): Promise<{ uebersicht: LaufUebersicht[]; zeilen: LaufJson[] }> {
  const rows = await prisma.hintergrundlauf.findMany({ orderBy: { startedAt: "desc" }, take: 5000 });
  const alle: LaufJson[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    startedAt: r.startedAt.toISOString(),
    dauerMs: r.dauerMs,
    ok: r.ok,
    ergebnis: r.ergebnis,
    fehler: r.fehler,
  }));
  return { uebersicht: uebersichtAus(alle), zeilen: alle.slice(0, PROTOKOLL_ZEILEN) };
}
