import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { NUR_BESTAETIGT } from "@/lib/billbee/einkaufStatus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY = 86_400_000;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Nur lesend, für Agenten mit Token (GET unter /api): Umsatz je Set nach Erscheinen.
 * Ohne Parameter: Liste aller Sets (Kürzel vor dem ersten „-“ im Setcode) mit erstem/letztem Verkauf, Stück und Umsatz.
 * `?set=CORI&release=2026-10-23`: Umsatz (brutto, nur Sammelkarten) in Wochen seit Erscheinen und, je Artikel, in Wochen seit dessen Einstelldatum
 * (`ebayListedAt`, sonst erster Verkauf). `weeks` (Vorgabe 16, höchstens 52). Quelle ist die Tabelle der Verkäufe (Billbee/eBay), keine Steuerwerte.
 */
export async function GET(req: NextRequest) {
  const set = (req.nextUrl.searchParams.get("set") ?? "").trim().toUpperCase();
  const arts = await prisma.article.findMany({
    where: { isCard: true, setCode: set ? { startsWith: `${set}-` } : { not: null } },
    select: { id: true, nameRaw: true, setCode: true, packQty: true, ebayListedAt: true, ebayItemId: true },
  });
  const ids = arts.map((a) => a.id);
  const sales = ids.length
    ? await prisma.sale.findMany({ where: { articleId: { in: ids } }, select: { articleId: true, soldAt: true, qty: true, unitPrice: true } })
    : [];
  const artMap = new Map(arts.map((a) => [a.id, a]));
  const kuerzel = (c: string | null) => (c ?? "").split("-")[0];

  if (!set) {
    const m = new Map<string, { set: string; artikel: number; stueck: number; umsatz: number; ersterVerkauf: Date | null; letzterVerkauf: Date | null }>();
    for (const a of arts) {
      const k = kuerzel(a.setCode);
      if (!m.has(k)) m.set(k, { set: k, artikel: 0, stueck: 0, umsatz: 0, ersterVerkauf: null, letzterVerkauf: null });
      m.get(k)!.artikel += 1;
    }
    for (const s of sales) {
      const e = m.get(kuerzel(artMap.get(s.articleId)!.setCode))!;
      e.stueck += s.qty;
      e.umsatz += s.qty * s.unitPrice;
      if (!e.ersterVerkauf || s.soldAt < e.ersterVerkauf) e.ersterVerkauf = s.soldAt;
      if (!e.letzterVerkauf || s.soldAt > e.letzterVerkauf) e.letzterVerkauf = s.soldAt;
    }
    const sets = [...m.values()].map((e) => ({ ...e, umsatz: Math.round(e.umsatz * 100) / 100 })).sort((a, b) => (b.ersterVerkauf?.getTime() ?? 0) - (a.ersterVerkauf?.getTime() ?? 0));
    return NextResponse.json({ anzahl: sets.length, sets });
  }

  const releaseStr = req.nextUrl.searchParams.get("release") ?? "";
  const release = DATUM.test(releaseStr) ? new Date(`${releaseStr}T00:00:00Z`) : null;
  const weeks = Math.min(52, Math.max(1, Number(req.nextUrl.searchParams.get("weeks")) || 16));
  const ersterVerkauf = new Map<string, Date>();
  for (const s of sales) {
    const cur = ersterVerkauf.get(s.articleId);
    if (!cur || s.soldAt < cur) ersterVerkauf.set(s.articleId, s.soldAt);
  }
  const seitRelease = Array.from({ length: weeks }, () => ({ stueck: 0, umsatz: 0 }));
  const seitEinstellen = Array.from({ length: weeks }, () => ({ stueck: 0, umsatz: 0 }));
  const proArtikel = new Map<string, { name: string; code: string | null; einstellDatum: string | null; einstellQuelle: string; stueck: number; umsatz: number; ersterVerkauf: string | null }>();
  for (const a of arts) {
    const ev = ersterVerkauf.get(a.id) ?? null;
    proArtikel.set(a.id, { name: a.nameRaw, code: a.setCode, einstellDatum: (a.ebayListedAt ?? ev)?.toISOString() ?? null, einstellQuelle: a.ebayListedAt ? "eBay-Einstelldatum" : ev ? "erster Verkauf" : "-", stueck: 0, umsatz: 0, ersterVerkauf: ev?.toISOString() ?? null });
  }
  let gesamt = 0;
  for (const s of sales) {
    const a = artMap.get(s.articleId)!;
    const betrag = s.qty * s.unitPrice;
    const p = proArtikel.get(a.id)!;
    p.stueck += s.qty;
    p.umsatz += betrag;
    gesamt += betrag;
    if (release) {
      const w = Math.floor((s.soldAt.getTime() - release.getTime()) / (7 * DAY));
      if (w >= 0 && w < weeks) { seitRelease[w].stueck += s.qty; seitRelease[w].umsatz += betrag; }
    }
    const start = a.ebayListedAt ?? ersterVerkauf.get(a.id)!;
    const w2 = Math.floor((s.soldAt.getTime() - start.getTime()) / (7 * DAY));
    if (w2 >= 0 && w2 < weeks) { seitEinstellen[w2].stueck += s.qty; seitEinstellen[w2].umsatz += betrag; }
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  // Nachkäufe: erfasste Einkäufe (Tabelle Purchase) und Bestandszugänge (StockMovement), je Artikel; zeigt, ob späterer Umsatz aus nachgekauften Karten stammt.
  const [kaeufe, bewegungen] = await Promise.all([
    prisma.purchase.findMany({ where: { ...NUR_BESTAETIGT, articleId: { in: ids } }, select: { articleId: true, date: true, qty: true } }),
    prisma.stockMovement.findMany({ where: { articleId: { in: ids } }, select: { articleId: true, at: true, before: true, after: true } }),
  ]);
  const zugaenge = bewegungen.filter((b) => b.after > b.before);
  const nachkaeufe = {
    erfassungSeit: { einkaeufe: kaeufe.length ? new Date(Math.min(...kaeufe.map((k) => k.date.getTime()))).toISOString().slice(0, 10) : null, bestandsbewegungen: bewegungen.length ? new Date(Math.min(...bewegungen.map((b) => b.at.getTime()))).toISOString().slice(0, 10) : null },
    einkaeufe: kaeufe.length,
    zugaenge: zugaenge.length,
    artikelMitZugang: new Set(zugaenge.map((z) => z.articleId)).size,
    zugaengeProMonat: Object.fromEntries([...zugaenge.reduce((m, z) => m.set(z.at.toISOString().slice(0, 7), (m.get(z.at.toISOString().slice(0, 7)) ?? 0) + (z.after - z.before)), new Map<string, number>())].sort()),
  };
  const verkaeufeProMonat = Object.fromEntries([...sales.reduce((m, x) => m.set(x.soldAt.toISOString().slice(0, 7), (m.get(x.soldAt.toISOString().slice(0, 7)) ?? 0) + x.qty), new Map<string, number>())].sort());
  const woche = (xs: { stueck: number; umsatz: number }[]) => xs.map((x, i) => ({ woche: i + 1, stueck: x.stueck, umsatz: r2(x.umsatz) }));
  return NextResponse.json({
    set,
    release: release ? releaseStr : null,
    artikelAnzahl: arts.length,
    mitEbayEinstelldatum: arts.filter((a) => a.ebayListedAt).length,
    umsatzGesamt: r2(gesamt),
    nachkaeufe,
    verkaeufeProMonat,
    seitRelease: release ? woche(seitRelease) : null,
    seitEinstellen: woche(seitEinstellen),
    artikel: [...proArtikel.values()].map((p) => ({ ...p, umsatz: r2(p.umsatz) })).sort((a, b) => b.umsatz - a.umsatz).slice(0, 60),
  });
}
