import type { PrismaClient } from "@prisma/client";
import { currentRate, loadRateHistory } from "./rates";

/**
 * Neue Karten begleiten (Chris 28.12.2026): Jede über LEC eingestellte Karte startet mit 7 % Anzeigensatz in der Kampagne „LEC Satz je Angebot“
 * und bleibt dort, auch wenn Billbee den Artikel erst später übernimmt. Nach 30 und 60 Tagen ohne Verkauf schlägt LEC den nächsten Schritt vor
 * (Anzeigensatz, Preis, 3er-Pack, Auslisten). LEC ändert dabei weder Preis noch Angebot: Preise und Auslisten entscheidet Chris.
 */

/** Anzeigensatz neu eingestellter Karten (Chris 28.12.: erstmal 7 %). */
export const NEU_ANZEIGENSATZ = 7;
/** Teurere Karten starten tiefer (Chris 31.12.2026: „die höheren oder teureren Karten vielleicht mit 5 %“). Die Preisgrenze ist eine Annahme und hier leicht zu ändern. */
export const NEU_TEUER_AB = 30;
export const NEU_ANZEIGENSATZ_TEUER = 5;

/** Startsatz einer neuen Karte nach Angebotspreis: ab `NEU_TEUER_AB` € 5 %, sonst 7 %; ohne Preis 7 %. */
export function startsatzFuerPreis(preis: number | null | undefined): number {
  return preis !== null && preis !== undefined && preis >= NEU_TEUER_AB ? NEU_ANZEIGENSATZ_TEUER : NEU_ANZEIGENSATZ;
}
/** So lange (Tage seit Einstellen) gilt eine Karte als „neu“ und wird begleitet. */
export const NEU_FENSTER_TAGE = 200;
export const CHECK_1_TAGE = 30;
export const CHECK_2_TAGE = 60;
export const CHECK_3_TAGE = 90;
/** Darunter ist der Einzelpreis am Boden: dann 3er-Pack statt Preissenkung. */
export const PACK_PREIS_UNTER = 5;
const DAY = 86_400_000;

export type SchrittArt = "beobachten" | "verkauft" | "satz" | "preis" | "pack" | "abverkauf" | "auslisten";

/**
 * Günstige Karten (Chris 02.01.2027, ersetzt „3,99 € nach 90 Tagen“ vom selben Tag): Karten am Standardpreis (unter `PACK_PREIS_UNTER`) gehen nach 90 Tagen
 * ohne Verkauf auf 20 % Anzeige, der Preis bleibt 4,99 € (den Satz setzt die Montagsrunde selbst, siehe `istGuenstigLange` im Regelwerk). Erst nach
 * `CHECK_4_TAGE` Tagen ohne Verkauf schlägt LEC 3,99 € vor. Gerechnet mit 19 % USt, ohne EK, Einzelbrief 0,97 € + Verpackung: 4,99 € bei 20 % bringt
 * ca. 1,83 € (Aktion) bzw. 1,25 € (normale Gebühren), 3,99 € ca. 1,24 € bzw. 0,72 €; Nullgrenze etwa 2,65 €. Preis setzt Chris.
 */
export const CHECK_4_TAGE = 180;
export const ABVERKAUF_PREIS = 3.99;
export const ABVERKAUF_SATZ = 20;

export interface SchrittEingabe {
  tage: number;
  verkauft: number;
  satz: number | null;
  preis: number | null;
  /** Bestand; ein 3er-Pack geht nur ab 3 Stück (Chris 02.01.2027). null = unbekannt. */
  bestand?: number | null;
}

export interface Schritt {
  art: SchrittArt;
  /** Fällig = LEC schlägt jetzt etwas vor (30/60/90 Tage erreicht, nichts verkauft). */
  faellig: boolean;
  checkpoint: 30 | 60 | 90 | 180 | null;
  text: string;
}

const eur = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const prozent = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

/** Preisvorschlag etwa 10 % tiefer, immer auf ,99 (Einstieg nie unter 4,99), null wenn das nichts bringt. */
export function preisSenkung(preis: number | null): number | null {
  if (preis === null || !(preis > 0)) return null;
  const neu = Math.max(4.99, Math.round(preis * 0.9) - 0.01);
  const gerundet = Math.round(neu * 100) / 100;
  return gerundet < preis - 0.005 ? gerundet : null;
}

/** Nächster Schritt einer neuen Karte. Rein, ohne Datenbank. */
export function naechsterSchritt(e: SchrittEingabe): Schritt {
  if (e.verkauft > 0) return { art: "verkauft", faellig: false, checkpoint: null, text: `Schon ${e.verkauft} verkauft: läuft, kein Schritt nötig.` };
  if (e.tage < CHECK_1_TAGE) {
    const rest = CHECK_1_TAGE - e.tage;
    return { art: "beobachten", faellig: false, checkpoint: null, text: `Läuft mit ${e.satz !== null ? prozent(e.satz) : "Startsatz"}; erster Check in ${rest} Tag${rest === 1 ? "" : "en"}.` };
  }
  if (e.tage < CHECK_2_TAGE) {
    if (e.satz !== null && e.satz < 10) {
      const neu = Math.min(10, e.satz + 2);
      return { art: "satz", faellig: true, checkpoint: 30, text: `30 Tage ohne Verkauf: Anzeigensatz von ${prozent(e.satz)} auf ${prozent(neu)} anheben (kostet nur beim Verkauf), Preis gegen den Markt prüfen.` };
    }
    return { art: "preis", faellig: true, checkpoint: 30, text: "30 Tage ohne Verkauf, der Anzeigensatz ist schon hoch: Preis gegen den Markt prüfen, Titel und Foto ansehen." };
  }
  if (e.tage < CHECK_3_TAGE) {
    if (e.preis !== null && e.preis < PACK_PREIS_UNTER) {
      // 3er-Pack nur, wenn wirklich 3 Stück da sind (Chris 02.01.2027: Einzelstücke aus Displays bleiben einzeln und gehen mit 90 Tagen in den Abverkauf).
      if ((e.bestand ?? 0) >= 3) return { art: "pack", faellig: true, checkpoint: 60, text: `60 Tage ohne Verkauf, Preis ${eur(e.preis)} € ist am Boden: in ein 3er-Pack umwandeln.` };
      return { art: "beobachten", faellig: false, checkpoint: 60, text: `60 Tage ohne Verkauf, Preis ${eur(e.preis)} € ist am Boden: einzeln lassen; ab 90 Tagen geht die Anzeige auf ${ABVERKAUF_SATZ} %, der Preis bleibt.` };
    }
    const neu = preisSenkung(e.preis);
    return { art: "preis", faellig: true, checkpoint: 60, text: neu !== null ? `60 Tage ohne Verkauf: Preis auf ${eur(neu)} € senken (etwa 10 %), Anzeigensatz hoch lassen.` : "60 Tage ohne Verkauf: Preis gegen den Markt prüfen, ggf. in ein 3er-Pack umwandeln." };
  }
  if (e.preis !== null && e.preis < PACK_PREIS_UNTER) {
    if (e.tage < CHECK_4_TAGE) {
      return { art: "satz", faellig: false, checkpoint: 90, text: `90 Tage ohne Verkauf: Anzeigensatz geht auf ${ABVERKAUF_SATZ} % (macht die Montagsrunde), Preis bleibt ${eur(e.preis)} €. Nach ${CHECK_4_TAGE} Tagen ohne Verkauf Vorschlag ${eur(ABVERKAUF_PREIS)} €.` };
    }
    if (e.preis > ABVERKAUF_PREIS + 0.005) {
      return { art: "abverkauf", faellig: true, checkpoint: 180, text: `${CHECK_4_TAGE} Tage ohne Verkauf, auch mit ${ABVERKAUF_SATZ} %: Preis auf ${eur(ABVERKAUF_PREIS)} € senken (bleibt auch mit normalen eBay-Gebühren im Plus). Entscheidung bei dir.` };
    }
    return { art: "auslisten", faellig: true, checkpoint: 180, text: `${CHECK_4_TAGE} Tage ohne Verkauf, schon auf ${eur(e.preis)} € und ${ABVERKAUF_SATZ} %: zum Auslisten vormerken. Entscheidung bei dir.` };
  }
  return { art: "auslisten", faellig: true, checkpoint: 90, text: "90 Tage ohne Verkauf: zum Auslisten vormerken (oder als 3er-Pack neu einstellen). Entscheidung bei dir." };
}

export interface NeueKarte {
  itemId: string;
  articleId: string | null;
  name: string;
  preis: number | null;
  stock: number | null;
  satz: number | null;
  gesendetAt: Date;
  tage: number;
  verkauft: number;
  /** Noch kein Billbee-Artikel: Verkäufe und Bestand sind noch nicht sichtbar. */
  ohneArtikel: boolean;
  schritt: Schritt;
}

/** Item-Nummern aller über LEC eingestellten Karten im Begleitfenster. */
async function gesendete(prisma: PrismaClient, now: Date, tage = NEU_FENSTER_TAGE) {
  const seit = new Date(now.getTime() - tage * DAY);
  const rows = await prisma.einstellEntwurf.findMany({
    where: { status: "gesendet", ebayItemId: { not: null }, gesendetAt: { gte: seit } },
    select: { ebayItemId: true, gesendetAt: true, titel: true, preis: true, menge: true },
    orderBy: { gesendetAt: "desc" },
  });
  return rows.filter((r) => r.ebayItemId && r.gesendetAt) as { ebayItemId: string; gesendetAt: Date; titel: string; preis: number; menge: number }[];
}

/** Nummern der neuen Karten mit ihrem Startsatz nach Preis (für den Lauf der Automatik). */
export async function ladeNeueStartsaetze(prisma: PrismaClient, now: Date = new Date()): Promise<Map<string, number>> {
  return new Map((await gesendete(prisma, now)).map((r) => [r.ebayItemId, startsatzFuerPreis(r.preis)]));
}

/**
 * Neue Karten, die schon einen Artikel haben, aber noch keinen Satz im Verlauf: der Startsatz 7 % kommt in den Verlauf (Quelle „start“),
 * damit weder der Nachtlauf noch die Montags-Runde sie auf den allgemeinen Startsatz 9 % setzt. Gibt die Zahl der Einträge zurück.
 */
export async function schreibeNeuStartsaetze(prisma: PrismaClient, now: Date = new Date()): Promise<number> {
  const neue = await gesendete(prisma, now);
  if (neue.length === 0) return 0;
  const arts = await prisma.article.findMany({ where: { ebayItemId: { in: neue.map((n) => n.ebayItemId) } }, select: { id: true, ebayItemId: true } });
  if (arts.length === 0) return 0;
  const history = await loadRateHistory(prisma);
  const seit = new Map(neue.map((n) => [n.ebayItemId, n.gesendetAt]));
  const satzJe = new Map(neue.map((n) => [n.ebayItemId, startsatzFuerPreis(n.preis)]));
  const data = arts
    .filter((a) => !(history.get(a.id)?.length))
    .map((a) => ({ articleId: a.id, rate: satzJe.get(a.ebayItemId as string) ?? NEU_ANZEIGENSATZ, since: seit.get(a.ebayItemId as string) ?? now, reason: `Neue Karte: Startsatz ${satzJe.get(a.ebayItemId as string) ?? NEU_ANZEIGENSATZ} % (Chris 28.12./31.12.2026)`, prevRate: null, source: "start", batch: null }));
  if (data.length === 0) return 0;
  await prisma.adRate.createMany({ data });
  return data.length;
}

/** Neue Karten ohne Artikel (Billbee hat sie noch nicht übernommen): sie sollen trotzdem mit 7 % in der Kampagne stehen. */
export async function neueKartenOhneArtikel(prisma: PrismaClient, now: Date = new Date()): Promise<{ listingId: string; satz: number; name: string }[]> {
  const neue = await gesendete(prisma, now, 45);
  if (neue.length === 0) return [];
  const da = new Set((await prisma.article.findMany({ where: { ebayItemId: { in: neue.map((n) => n.ebayItemId) } }, select: { ebayItemId: true } })).map((a) => a.ebayItemId));
  return neue.filter((n) => !da.has(n.ebayItemId)).map((n) => ({ listingId: n.ebayItemId, satz: startsatzFuerPreis(n.preis), name: n.titel }));
}

/** Alle begleiteten neuen Karten mit Tagen, Verkäufen seit dem Einstellen und dem nächsten Schritt; älteste zuerst. */
export async function ladeNeueKarten(prisma: PrismaClient, now: Date = new Date()): Promise<NeueKarte[]> {
  const neue = await gesendete(prisma, now);
  if (neue.length === 0) return [];
  const arts = await prisma.article.findMany({
    where: { ebayItemId: { in: neue.map((n) => n.ebayItemId) } },
    select: { id: true, ebayItemId: true, nameRaw: true, stock: true, ebayPrice: true, currentVk: true, ebayActive: true, ebayEndedAt: true },
  });
  const byItem = new Map(arts.map((a) => [a.ebayItemId as string, a]));
  const sales = arts.length ? await prisma.sale.findMany({ where: { articleId: { in: arts.map((a) => a.id) } }, select: { articleId: true, soldAt: true, qty: true } }) : [];
  const history = await loadRateHistory(prisma);
  const out: NeueKarte[] = [];
  for (const n of neue) {
    const a = byItem.get(n.ebayItemId) ?? null;
    if (a && (a.ebayEndedAt !== null || a.ebayActive === false)) continue;
    const verkauft = a ? sales.filter((s) => s.articleId === a.id && s.soldAt >= n.gesendetAt).reduce((x, s) => x + s.qty, 0) : 0;
    const tage = Math.max(0, Math.floor((now.getTime() - n.gesendetAt.getTime()) / DAY));
    const preis = a ? (a.ebayPrice ?? a.currentVk ?? n.preis) : n.preis;
    const start = startsatzFuerPreis(n.preis);
    const satz = a ? currentRate(history.get(a.id)).rate : start;
    out.push({
      itemId: n.ebayItemId,
      articleId: a?.id ?? null,
      name: a?.nameRaw ?? n.titel,
      preis,
      stock: a?.stock ?? null,
      satz: a && history.get(a.id)?.length ? satz : start,
      gesendetAt: n.gesendetAt,
      tage,
      verkauft,
      ohneArtikel: !a,
      schritt: naechsterSchritt({ tage, verkauft, satz: a && history.get(a.id)?.length ? satz : start, preis, bestand: a?.stock ?? null }),
    });
  }
  return out.sort((x, y) => y.tage - x.tage);
}
