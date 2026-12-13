import type { GefragtKarte as GefragtKarteRow, PrismaClient } from "@prisma/client";
import { auswertenNamen, baueVorrat, gefragtFehlt, type GefragtDruck, type GefragtKarte, type GefragtZeile, type NamenErgebnis, type NamenZeile, type Vorrat } from "./gefragt";
import { gefragtKaufLink } from "./gefragtLink";
import { gefragtStand } from "./gefragtSync";
import { recallRun } from "../syncMemory";

/** Wie viele der beliebtesten Karten (mit Druck in der Spanne) höchstens geprüft werden, bis 50 fehlende gefunden sind. */
const KANDIDATEN = 3000;

export interface GefragtBlock {
  zeilen: GefragtZeile[];
  /** Stand der Tabelle (ISO), null = noch nie geladen. */
  stand: string | null;
  fehler: string | null;
  /** Ausgewertete Turnierdecks der letzten 4 Wochen (Y). */
  decksGesamt: number;
}

function zuKarte(r: GefragtKarteRow): GefragtKarte {
  return { ygoId: r.ygoId, nameEn: r.nameEn, nameDe: r.nameDe, decks: r.decks, kopien: r.kopien, codes: JSON.parse(r.codes) as string[], drucke: JSON.parse(r.drucke) as GefragtDruck[] };
}

/** Aktive Artikel mit Bestand > 0 als Vorrat (Abgleich über Set-Code und Name). */
export async function ladeVorrat(prisma: PrismaClient): Promise<Vorrat> {
  const artikel = await prisma.article.findMany({
    where: { active: true, isCard: true, stock: { gt: 0 } },
    select: { setCode: true, nameRaw: true, codeNameEn: true, codeNameDe: true },
  });
  return baueVorrat(artikel);
}

export async function loadGefragt(prisma: PrismaClient): Promise<GefragtBlock> {
  const [stand, letzter] = await Promise.all([gefragtStand(prisma), recallRun(prisma, "gefragt")]);
  const fehler = letzter?.error ?? null;
  if (!stand) return { zeilen: [], stand: null, fehler, decksGesamt: 0 };
  const [rows, vorrat] = await Promise.all([
    prisma.gefragtKarte.findMany({ where: { decks: { gt: 0 }, drucke: { not: "[]" } }, orderBy: [{ decks: "desc" }, { kopien: "desc" }, { nameEn: "asc" }], take: KANDIDATEN }),
    ladeVorrat(prisma),
  ]);
  const karten = rows.map(zuKarte);
  const byId = new Map(karten.map((k) => [k.ygoId, k]));
  const zeilen = gefragtFehlt(karten, vorrat).map((z) => ({ ...z, kaufUrl: gefragtKaufLink(byId.get(z.ygoId)!, z.seltenheiten) }));
  const y = await prisma.gefragtKarte.findFirst({ select: { decksGesamt: true } });
  return { zeilen, stand: stand.toISOString(), fehler, decksGesamt: y?.decksGesamt ?? 0 };
}

/** Zweite Quelle: eingefügte Namensliste mit derselben Auswertung (Reihenfolge der Eingabe, ohne Beliebtheitsfilter). */
export async function loadGefragtNamen(prisma: PrismaClient, text: string): Promise<NamenErgebnis> {
  const [rows, vorrat] = await Promise.all([prisma.gefragtKarte.findMany(), ladeVorrat(prisma)]);
  const karten = rows.map(zuKarte);
  const byId = new Map(karten.map((k) => [k.ygoId, k]));
  const erg = auswertenNamen(text, karten, vorrat);
  const zeilen: NamenZeile[] = erg.zeilen.map((z) => ({ ...z, kaufUrl: gefragtKaufLink(byId.get(z.ygoId)!, z.seltenheiten) }));
  return { zeilen, nichtGefunden: erg.nichtGefunden };
}
