import type { PrismaClient } from "@prisma/client";
import { dayKey, startOfBerlinDay } from "../orders/days";
import { addDays } from "./weeks";
import { istMontag, ladenhueterDeckel, REGEL_LADENHUETER_TAGE, RUNDE_PREFIX, type RegelArtikel } from "./regelwerk";
import { ladeRegelArtikel } from "./regelwerkLoad";
import { clampRate, type RateEntry } from "./rates";
import { adCap, RATE_START } from "./step";

/**
 * Startsätze, relativ (Chris 12.12.2026): „Du musst das ja immer in Relation zu den anderen sehen … mal gucken können, wie sich ein paar
 * Artikel verhalten, wenn weniger Werbung drauf ist“; Ladenhüter „müssten die dann ja alle höher sein“.
 *
 * Statt fester Schwellen (mindestens 1 Verkauf je 30 Tage, das schafft kaum ein Artikel) wird jeder Artikel gegen die anderen gestellt:
 *  - Verkäufer (mindestens 1 Verkauf in den 90 Tagen des eBay-Berichts): Rang nach organischem Anteil (geglättet, damit 1 Verkauf nicht
 *    gleich 100 % ist), bei Gleichstand nach Stückzahl. Viertel: oberstes 5 %, zweites 7 %, drittes 8 %, unterstes (fast nur über Anzeigen) 10 %.
 *  - Ladenhüter (über 180 Tage ohne Verkauf): alle höher, nach Sichtbarkeit; das am wenigsten gesehene Drittel 15 %, dann 14 %, dann 13 %.
 *    Ohne Deckel beim Deckungsbeitrag (Chris 12.12.2026, freigegeben: „dann soll er einfach nur raus“, Preis senken kostet mehr),
 *    über 365 Tage ohne Verkauf bis 20 % (`ladenhueterDeckel`, Chris 31.12.2026).
 *  - Übrige (kein Verkauf in 90 Tagen, aber kein Ladenhüter): nach Sichtbarkeit; obere Hälfte 9 %, untere Hälfte 10 %.
 *  - Ohne Traffic-Zahlen von eBay (und kein Ladenhüter): 9 %.
 *  - Außer bei Ladenhütern gilt die Obergrenze des Regelwerks: die Anzeige frisst höchstens 35 % des DB II vor Anzeigen.
 * Gebucht wird wie eine Runde (Charge `runde-JJJJ-MM-TT`), `prevRate` ist der Satz, den das Angebot vorher bei eBay hatte; das Regelwerk bewertet
 * nach 2 vollen Wochen und geht bei Einbruch zurück. Hatte ein Angebot bei eBay schon genau den Startsatz, wird er nur vermerkt (Quelle „start“).
 */

export const START_VERKAEUFER = [5, 7, 8, 10] as const;
export const START_LADENHUETER = [15, 14, 13] as const;
export const START_UEBRIGE = [9, 10] as const;

export type StartGruppe = "verkaeufer" | "ladenhueter" | "uebrige" | "ohne-zahlen";

export interface StartKennzahlen {
  verkauft90: number | null;
  organisch90: number | null;
  impressionenJeTag: number | null;
  tageOhneVerkauf: number | null;
  preis: number | null;
  db: number | null;
}

export interface StartVorschlag {
  articleId: string;
  name: string;
  listingId: string;
  gruppe: StartGruppe;
  satz: number;
  /** Satz bei eBay vorher (null = nicht in einer Kampagne / unbekannt). */
  alt: number | null;
  grund: string;
  k: StartKennzahlen;
}

const nf = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

function kennzahlen(a: RegelArtikel): StartKennzahlen {
  const days = Math.max(1, a.trafficDays ?? 90);
  const hat = a.organicSold !== null || a.adSold !== null;
  // Das spätere von letztem Verkauf und Einstellen zählt (02.01.2027), wie `tageOhneVerkauf` im Regelwerk.
  const tageOhne = a.daysSinceSale !== null && a.listedDays !== null ? Math.min(a.daysSinceSale, a.listedDays) : (a.daysSinceSale ?? (a.listedDays !== null && a.listedDays > REGEL_LADENHUETER_TAGE ? a.listedDays : null));
  return {
    verkauft90: hat ? (a.organicSold ?? 0) + (a.adSold ?? 0) : null,
    organisch90: hat ? (a.organicSold ?? 0) : null,
    impressionenJeTag: hat || a.organicImpressions !== null || a.adImpressions !== null ? ((a.organicImpressions ?? 0) + (a.adImpressions ?? 0)) / days : null,
    tageOhneVerkauf: tageOhne,
    preis: a.price,
    db: a.dbBeforeAds,
  };
}

/** Index in `stufen` aus der Position `i` von `n` (gleich große Teile). */
const teil = (i: number, n: number, stufen: number): number => Math.min(stufen - 1, Math.floor((i * stufen) / Math.max(1, n)));

/** Plant die Startsätze für alle aktiven Angebote mit Bestand ohne Verlauf (rein). `alt`: listingId → Satz bei eBay. */
export function planeStartsaetze(artikel: RegelArtikel[], history: Map<string, RateEntry[]>, alt: Map<string, number | null>): StartVorschlag[] {
  const kandidaten = artikel.filter((a) => !a.inTest && a.active && a.stock !== null && a.stock > 0 && (history.get(a.articleId) ?? []).length === 0);
  const mitK = kandidaten.map((a) => ({ a, k: kennzahlen(a) }));
  const verkaeufer = mitK.filter((x) => (x.k.verkauft90 ?? 0) >= 1);
  const ladenhueter = mitK.filter((x) => (x.k.verkauft90 ?? 0) < 1 && x.k.tageOhneVerkauf !== null && x.k.tageOhneVerkauf > REGEL_LADENHUETER_TAGE);
  const rest = mitK.filter((x) => !verkaeufer.includes(x) && !ladenhueter.includes(x));
  const uebrige = rest.filter((x) => x.k.verkauft90 !== null);
  const ohneZahlen = rest.filter((x) => x.k.verkauft90 === null);

  const out: StartVorschlag[] = [];
  const push = (x: { a: RegelArtikel; k: StartKennzahlen }, gruppe: StartGruppe, wunsch: number, text: string) => {
    const cap = gruppe === "ladenhueter" ? 15 : adCap(x.a.dbBeforeAds, x.a.price);
    const satz = Math.min(wunsch, cap);
    if (satz < wunsch) text += `, Obergrenze 35 % des DB: ${nf(cap)} %`;
    const vorher = alt.get(x.a.itemId) ?? null;
    out.push({ articleId: x.a.articleId, name: x.a.name, listingId: x.a.itemId, gruppe, satz: clampRate(satz), alt: vorher, k: x.k, grund: `Startsatz: ${text}${vorher === null ? "" : `, vorher bei eBay ${nf(vorher)} %`}` });
  };

  // Verkäufer: geglätteter organischer Anteil (organisch + 0,5) / (Stück + 1), dann Stückzahl.
  const anteil = (k: StartKennzahlen) => ((k.organisch90 ?? 0) + 0.5) / ((k.verkauft90 ?? 0) + 1);
  const vs = [...verkaeufer].sort((x, y) => anteil(y.k) - anteil(x.k) || (y.k.verkauft90 ?? 0) - (x.k.verkauft90 ?? 0) || x.a.articleId.localeCompare(y.a.articleId));
  vs.forEach((x, i) => {
    const satz = START_VERKAEUFER[teil(i, vs.length, START_VERKAEUFER.length)];
    push(x, "verkaeufer", satz, `${x.k.verkauft90}× verkauft in 90 Tagen, davon ${x.k.organisch90} organisch; Rang ${i + 1} von ${vs.length} nach organischem Anteil`);
  });

  // Ladenhüter: am wenigsten gesehen zuerst; kein Deckel beim DB.
  const ls = [...ladenhueter].sort((x, y) => (x.k.impressionenJeTag ?? 0) - (y.k.impressionenJeTag ?? 0) || x.a.articleId.localeCompare(y.a.articleId));
  ls.forEach((x, i) => {
    const wunsch: number = START_LADENHUETER[teil(i, ls.length, START_LADENHUETER.length)];
    const deckel = ladenhueterDeckel(x.k.preis, x.k.tageOhneVerkauf);
    const satz = Math.min(wunsch, deckel);
    push(x, "ladenhueter", satz, `${x.k.tageOhneVerkauf} Tage ohne Verkauf, Sichtbarkeit Rang ${i + 1} von ${ls.length} (wenig gesehen zuerst)`);
  });

  // Übrige: meist gesehen zuerst.
  const us = [...uebrige].sort((x, y) => (y.k.impressionenJeTag ?? 0) - (x.k.impressionenJeTag ?? 0) || x.a.articleId.localeCompare(y.a.articleId));
  us.forEach((x, i) => {
    const satz = START_UEBRIGE[teil(i, us.length, START_UEBRIGE.length)];
    push(x, "uebrige", satz, `kein Verkauf in 90 Tagen, Sichtbarkeit Rang ${i + 1} von ${us.length}`);
  });

  for (const x of ohneZahlen) push(x, "ohne-zahlen", RATE_START, "keine Traffic-Zahlen von eBay");
  return out;
}

export interface StartErgebnis {
  charge: string;
  ersetzt: number;
  geaendert: number;
  vermerkt: number;
  jeGruppe: Record<string, { anzahl: number; schnitt: number }>;
  schnittVorher: number | null;
  schnittNachher: number | null;
}

/**
 * Schreibt die Startsätze in den Verlauf (nichts bei eBay; gesetzt wird danach über „Jetzt bei eBay setzen“ bzw. die Automatik).
 * `ersetzen`: die Startsätze von heute (Charge von heute und Quelle „start“ von heute) werden vorher gelöscht und neu geplant; der alte eBay-Satz
 * kommt dann aus ihrem `prevRate`, nicht aus dem jetzigen Stand bei eBay (der ist schon der LEC-Satz).
 */
export async function uebernehmeStartsaetze(prisma: PrismaClient, alt: Map<string, number | null>, now: Date = new Date(), o: { ersetzen?: boolean; trocken?: boolean; tag?: string } = {}): Promise<StartErgebnis & { plan: StartVorschlag[] }> {
  // `tag`: die Startsätze eines bestimmten Tages ersetzen (z. B. „2026-12-12“ nach Mitternacht), sonst heute.
  const heute = o.tag && /^\d{4}-\d{2}-\d{2}$/.test(o.tag) ? o.tag : dayKey(now.toISOString());
  // Montags hieße die Charge wie die Montagsrunde (`runde-<Tag>`): dann würden sich Runde und Startsätze gegenseitig sperren oder löschen.
  if (istMontag(heute)) throw new Error("Startsätze nicht an einem Montag planen: die Charge würde mit der Montagsrunde zusammenfallen.");
  const charge = `${RUNDE_PREFIX}${heute}`;
  const wo = { OR: [{ batch: charge }, { source: "start", since: { gte: startOfBerlinDay(heute), lt: startOfBerlinDay(addDays(heute, 1)) } }] };
  const alte = o.ersetzen ? await prisma.adRate.findMany({ where: wo, select: { articleId: true, prevRate: true } }) : [];
  const vorherJeArtikel = new Map(alte.map((r) => [r.articleId, r.prevRate]));
  const { artikel, history } = await ladeRegelArtikel(prisma, now);
  if (o.ersetzen) for (const id of vorherJeArtikel.keys()) history.delete(id);
  // Alter eBay-Satz: bei ersetzten Startsätzen ihr prevRate, sonst der jetzige Stand bei eBay.
  const altKarte = new Map(alt);
  for (const a of artikel) if (vorherJeArtikel.has(a.articleId)) altKarte.set(a.itemId, vorherJeArtikel.get(a.articleId) ?? null);
  const plan = planeStartsaetze(artikel, history, altKarte);

  const data = plan.map((p) => {
    const gleich = p.alt !== null && Math.abs(p.alt - p.satz) < 1e-9;
    return { articleId: p.articleId, rate: p.satz, since: now, reason: gleich ? `${p.grund} (wie bisher)` : p.grund, prevRate: p.alt ?? RATE_START, source: gleich ? "start" : "regel", batch: gleich ? null : charge };
  });
  if (!o.trocken) {
    await prisma.$transaction(async (tx) => {
      if (o.ersetzen) await tx.adRate.deleteMany({ where: wo });
      if (data.length > 0) await tx.adRate.createMany({ data });
    });
  }
  const jeGruppe: StartErgebnis["jeGruppe"] = {};
  for (const p of plan) {
    const e = (jeGruppe[p.gruppe] ??= { anzahl: 0, schnitt: 0 });
    e.schnitt = (e.schnitt * e.anzahl + p.satz) / (e.anzahl + 1);
    e.anzahl++;
  }
  for (const e of Object.values(jeGruppe)) e.schnitt = Math.round(e.schnitt * 100) / 100;
  const mitAlt = plan.filter((p) => p.alt !== null);
  const schnitt = (l: number[]) => (l.length ? Math.round((l.reduce((s, x) => s + x, 0) / l.length) * 100) / 100 : null);
  return {
    charge,
    ersetzt: alte.length,
    geaendert: data.filter((d) => d.batch !== null).length,
    vermerkt: data.filter((d) => d.batch === null).length,
    jeGruppe,
    schnittVorher: schnitt(mitAlt.map((p) => p.alt as number)),
    schnittNachher: schnitt(plan.map((p) => p.satz)),
    plan,
  };
}
