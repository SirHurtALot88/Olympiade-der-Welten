import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { loadAdRate } from "../orders/ebayPromo";
import { loadRateHistory } from "./rates";
import { loadLaufendeWoche } from "./weekSync";
import { meanRate, weekRange } from "./weeks";
import {
  PREISKLASSEN,
  auswertungNachSatz,
  deltaGegenKalk,
  deltaGegenVorher,
  kalkProzent,
  satzVorher,
  sumDelta,
  sumZeilen,
  tatsaechlicherSatz,
  verlaufWoche,
  type BandAuswertung,
  type Delta,
  type VergleichZeile,
  type VerlaufWoche,
} from "./vergleich";

/** Lädt Zahlen und Satz-Verlauf (nur Datenbank, nie eBay) und rechnet mit `vergleich.ts`. */

const SELECT = { weekId: true, articleId: true, itemId: true, title: true, price: true, adImpressions: true, adClicks: true, adSold: true, organicSold: true, organicImpressions: true, adRevenue: true, adFees: true, rate: true } as const;

interface Roh extends VergleichZeile {
  weekId: string;
  articleId: string | null;
  title: string | null;
}

export interface ArtikelVergleich {
  articleId: string;
  name: string;
  wochen: number;
  /** Satz vor der LEC-Steuerung in Prozent (null ohne Anker). */
  vorherSatz: number | null;
  kalk: number;
  vorher: number;
  /** Der Satz wurde seit dem Start von LEC/Runde/Hand geändert. */
  geaendert: boolean;
}

export interface VergleichSeite {
  /** Kalk-Satz in Prozent (z. B. 9,4). */
  kalkSatz: number;
  gesamt: Delta;
  /** Mehrkosten/Ersparnis je Woche (Schlüssel: Montag YYYY-MM-DD). */
  wochen: Record<string, Delta>;
  artikel: ArtikelVergleich[];
  /** Satz gegen Sichtbarkeit: „alle“ und je Preisklasse. */
  baender: Record<string, BandAuswertung[]>;
  klassen: { id: string; label: string }[];
}

/** Erster getrackter tatsächlicher Satz je Artikel (älteste Woche zuerst) und Satz vor der LEC-Steuerung je Artikel. */
function vorherSaetze(roh: Roh[], weekKey: Map<string, string>, history: Awaited<ReturnType<typeof loadRateHistory>>): Map<string, number | null> {
  const first = new Map<string, { key: string; list: VergleichZeile[] }>();
  for (const r of roh) {
    if (!r.articleId) continue;
    const k = weekKey.get(r.weekId) as string;
    const f = first.get(r.articleId);
    if (!f || k < f.key) first.set(r.articleId, { key: k, list: [r] });
    else if (k === f.key) f.list.push(r);
  }
  const out = new Map<string, number | null>();
  const ids = new Set([...first.keys()]);
  for (const id of ids) {
    const f = first.get(id);
    out.set(id, satzVorher(history.get(id), f ? tatsaechlicherSatz(sumZeilen(f.list)) : null));
  }
  return out;
}

async function ladeKern(prisma: PrismaClient, onlyArticle?: string) {
  const [kalkBruch, weeks, history] = await Promise.all([
    loadAdRate(prisma),
    prisma.adWeek.findMany({ select: { id: true, weekStart: true } }),
    loadRateHistory(prisma),
  ]);
  const weekKey = new Map(weeks.map((w) => [w.id, dayKey(w.weekStart.toISOString())]));
  const rows = await prisma.adWeekRow.findMany({ where: onlyArticle ? { articleId: onlyArticle } : undefined, select: SELECT });
  const roh: Roh[] = rows.map((r) => ({ ...r }));
  // Für den Vorher-Satz braucht ein einzelner Artikel nur seine eigenen Zeilen; das Ergebnis ist dasselbe wie im Gesamtlauf.
  return { kalk: kalkProzent(kalkBruch), weekKey, history, roh, vorher: vorherSaetze(roh, weekKey, history) };
}

/** Gesamtauswertung für `/anzeigen/wochen`: Summen je Woche und seit Start, je Artikel, Satzbänder. */
export async function loadVergleichSeite(prisma: PrismaClient): Promise<VergleichSeite> {
  const { kalk, weekKey, history, roh, vorher } = await ladeKern(prisma);
  const wochenListe = new Map<string, { kalk: number | null; vorher: number | null }[]>();
  const artikelListe = new Map<string, { name: string; weeks: Set<string>; d: { kalk: number | null; vorher: number | null }[] }>();
  const alle: { kalk: number | null; vorher: number | null }[] = [];
  for (const r of roh) {
    const vs = r.articleId ? (vorher.get(r.articleId) ?? null) : null;
    const d = { kalk: deltaGegenKalk(r, kalk), vorher: deltaGegenVorher(r, vs) };
    alle.push(d);
    const k = weekKey.get(r.weekId) as string;
    (wochenListe.get(k) ?? wochenListe.set(k, []).get(k)!).push(d);
    if (r.articleId) {
      const a = artikelListe.get(r.articleId) ?? { name: r.title ?? r.articleId, weeks: new Set<string>(), d: [] };
      a.weeks.add(k);
      a.d.push(d);
      if (r.title) a.name = r.title;
      artikelListe.set(r.articleId, a);
    }
  }
  const ids = [...artikelListe.keys()];
  const arts = ids.length ? await prisma.article.findMany({ where: { id: { in: ids } }, select: { id: true, nameRaw: true } }) : [];
  const nameOf = new Map(arts.map((a) => [a.id, a.nameRaw]));
  const artikel: ArtikelVergleich[] = ids
    .map((id) => {
      const a = artikelListe.get(id)!;
      const s = sumDelta(a.d);
      return {
        articleId: id,
        name: nameOf.get(id) ?? a.name,
        wochen: a.weeks.size,
        vorherSatz: vorher.get(id) ?? null,
        kalk: s.kalk,
        vorher: s.vorher,
        geaendert: (history.get(id) ?? []).some((e) => e.source !== "start"),
      };
    })
    .sort((x, y) => y.kalk - x.kalk);
  const baender: Record<string, BandAuswertung[]> = { alle: auswertungNachSatz(roh) };
  for (const k of PREISKLASSEN) baender[k.id] = auswertungNachSatz(roh, k.id);
  return {
    kalkSatz: kalk,
    gesamt: sumDelta(alle),
    wochen: Object.fromEntries([...wochenListe].map(([k, v]) => [k, sumDelta(v)])),
    artikel,
    baender,
    klassen: PREISKLASSEN.map((k) => ({ id: k.id, label: k.label })),
  };
}

export interface ArtikelVerlauf {
  kalkSatz: number;
  vorherSatz: number | null;
  wochen: VerlaufWoche[];
  summe: Delta;
}

/** Wochenliste eines Artikels (neueste zuerst) mit Mehrkosten/Ersparnis; null, wenn der Artikel nie getrackt wurde. */
export async function loadArtikelVerlauf(prisma: PrismaClient, articleId: string): Promise<ArtikelVerlauf | null> {
  const { kalk, weekKey, roh, vorher, history } = await ladeKern(prisma, articleId);
  const verlauf = history.get(articleId);
  // Satz = zeitgewichteter Mittelwert des eingestellten Satzes in der Woche (Montag 00:00 bis Sonntag Ende, Berliner Zeit); die laufende Woche bis jetzt.
  const mittel = (key: string, bis?: Date) => {
    const r = weekRange(key);
    const ende = bis && bis.getTime() < r.endsAt.getTime() ? bis : r.endsAt;
    return Math.round(meanRate(verlauf, r.startsAt, ende) * 10) / 10;
  };
  if (roh.length === 0) return null;
  const vs = vorher.get(articleId) ?? null;
  const byWeek = new Map<string, VergleichZeile[]>();
  for (const r of roh) {
    const k = weekKey.get(r.weekId) as string;
    (byWeek.get(k) ?? byWeek.set(k, []).get(k)!).push(r);
  }
  const wochen = [...byWeek]
    .map(([k, list]) => ({ ...verlaufWoche(k, sumZeilen(list), kalk, vs), rate: mittel(k) }))
    .sort((a, b) => b.key.localeCompare(a.key));
  // Laufende Woche (Montag bis gestern) oben, nur Anzeige: nicht in der Summe seit Start.
  const summe = sumDelta(wochen.map((w) => ({ kalk: w.deltaKalk, vorher: w.deltaVorher })));
  const lauf = await loadLaufendeWoche(prisma).catch(() => null);
  if (lauf && !byWeek.has(lauf.weekStart)) {
    const zeilen = lauf.rows.filter((r) => r.articleId === articleId);
    if (zeilen.length > 0) wochen.unshift({ ...verlaufWoche(lauf.weekStart, sumZeilen(zeilen), kalk, vs), rate: mittel(lauf.weekStart, new Date()), laeuftBis: lauf.bis });
  }
  return { kalkSatz: kalk, vorherSatz: vs, wochen, summe };
}

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const sgn = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${nf(Math.abs(n), 2)} €`;

/** Eine Zeile für den Wochenbericht (Morgenbericht); null ohne gespeicherte Woche. */
export async function vergleichZeile(prisma: PrismaClient): Promise<string | null> {
  const weeks = await prisma.adWeek.count();
  if (weeks === 0) return null;
  const v = await loadVergleichSeite(prisma);
  return vergleichText(v.kalkSatz, v.gesamt);
}

export const vergleichText = (kalkSatz: number, g: Delta): string =>
  `Seit Start: Mehrkosten/Ersparnis gegen Kalk-Satz ${nf(kalkSatz, 1)} %: ${sgn(g.kalk)}; gegen Satz vorher: ${sgn(g.vorher)}.`;
