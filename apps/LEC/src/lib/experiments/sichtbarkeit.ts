import { seededRandom, seedFromText } from "./split";

/**
 * Sichtbarkeitstest Anzeigensatz (Chris, 15.12.2026): „bei den schlechtesten 25 % der Angebote bis 20 % auf die Anzeigen gehen … um einfach mal
 * einen Effekt zu sehen, ob sich Impressions, Klicks und gegebenenfalls Käufe dadurch wirklich verbessern … dann haben wir ein besseres Gefühl,
 * wie der Spielraum ist.“ Gilt für Angebote bis 20 € („darüber wäre es schon schmerzhaft“).
 *
 * - Kandidaten: aktives eBay-Angebot mit Bestand, Preis bis 20 €, mindestens 30 Tage eingestellt, mit Traffic-Zahlen von eBay; nicht in der
 *   Ladenhüter-Werbung (`ABVERKAUF_ARTIKEL`, eigener Versuch bis 13.02.2027) und nicht in einem anderen laufenden Test.
 * - Die schwächsten 25 %: sortiert nach Verkäufen im eBay-Zeitraum (meist 90 Tage), dann Klicks je Tag, dann Impressions je Tag (je aufsteigend).
 * - Per Los (je Preisband geschichtet, damit die Gruppen vergleichbar sind) in drei gleich große Gruppen: Vergleich (Satz bleibt), 17,5 %, 20 %.
 *   15 % ist für fast alle schwachen Angebote schon der heutige Satz (Ladenhüter-Stufe 13 bis 15 %), deshalb keine eigene 15-%-Gruppe.
 * - Alle drei Gruppen sind für die Laufzeit eingefroren: Montags-Runde und Vorschläge lassen Artikel in laufenden Tests in Ruhe.
 * - Auswertung nach ganzen Wochen (Wochen-Tracking `AdWeekRow`): 4 Wochen vorher gegen die Testwochen, je Gruppe, und als Unterschied zur
 *   Vergleichsgruppe (Saison und Weihnachten fallen so heraus).
 */
export const SICHTBARKEIT_KIND = "sichtbarkeit";
export const SICHTBARKEIT_NAME = "Sichtbarkeitstest Anzeigensatz";
export const SICHTBARKEIT_PREIS_MAX = 20;
export const SICHTBARKEIT_ANTEIL = 0.25;
export const SICHTBARKEIT_MIN_TAGE_EINGESTELLT = 30;
/** Testsätze der Gruppen (Chris: 15 bis 20 %). */
export const SICHTBARKEIT_SAETZE = [17.5, 20] as const;
/** Testwochen (ganze Wochen ab dem Montag nach dem Start) und Vergleichswochen davor. */
export const SICHTBARKEIT_WOCHEN = 4;

export interface SichtKandidat {
  articleId: string;
  name: string;
  price: number;
  stock: number;
  /** Heutiger Satz. */
  rate: number;
  /** Verkäufe (Anzeige + organisch), Klicks, Impressions im eBay-Zeitraum und dessen Länge in Tagen. */
  sold: number;
  clicks: number;
  impressions: number;
  days: number;
  /** Verkäufe je Tag aus der eigenen Verkaufsliste der letzten 90 Tage (für die Kostenschätzung). */
  sold90: number;
}

export type SichtArm = "vergleich" | "17.5" | "20";

export interface SichtPlan {
  seed: number;
  kandidaten: number;
  schwaechste: number;
  /** Grenze der schwächsten 25 %: höchstens so viele Verkäufe und Klicks je Tag. */
  grenze: { sold: number; clicksPerDay: number } | null;
  arme: Record<SichtArm, string[]>;
  /** Satz je Artikel vor dem Test. */
  prevRates: Record<string, number>;
  /** Neuer Satz je Artikel der Testgruppen. */
  testRates: Record<string, number>;
  kosten: SichtKosten;
  /** Kurzinfo je Gruppe für die Vorschau. */
  gruppen: { arm: SichtArm; artikel: number; schnittSatzVorher: number; schnittPreis: number; verkaeufe90: number; klicksJeTag: number; impressionenJeTag: number }[];
}

export interface SichtKosten {
  /** Mehrkosten in 30 Tagen, wenn so viel verkauft wird wie in den letzten 90 Tagen. */
  mehrkosten30: number;
  /** Mehrkosten in 30 Tagen, wenn sich die Verkäufe der Testgruppen verdoppeln (inklusive der höheren Gebühr auf den zusätzlichen Verkäufen). */
  mehrkosten30Doppelt: number;
  /** Anzeigengebühr der Testgruppen in 30 Tagen beim alten Satz (Basis). */
  gebuehr30Vorher: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

export const preisband = (p: number): string => (p < 5 ? "<5" : p < 10 ? "5-10" : "10-20");

/** Schwächste zuerst. */
export function sortiereSchwaechste(k: SichtKandidat[]): SichtKandidat[] {
  const cpd = (x: SichtKandidat) => x.clicks / Math.max(1, x.days);
  const ipd = (x: SichtKandidat) => x.impressions / Math.max(1, x.days);
  return [...k].sort((a, b) => a.sold - b.sold || cpd(a) - cpd(b) || ipd(a) - ipd(b) || (a.articleId < b.articleId ? -1 : 1));
}

/** Teilt per Los, geschichtet nach Preisband, in drei Gruppen (gleiche Eingabe und Saat → gleiche Aufteilung). */
export function teileDrei(k: SichtKandidat[], seed: number, reihenfolge: SichtArm[] = ["vergleich", "17.5", "20"]): Record<SichtArm, string[]> {
  const arme: Record<SichtArm, string[]> = { vergleich: [], "17.5": [], "20": [] };
  const m = reihenfolge.length;
  const rnd = seededRandom(seed);
  const baender = new Map<string, string[]>();
  for (const x of [...k].sort((a, b) => (a.articleId < b.articleId ? -1 : 1))) {
    const b = preisband(x.price);
    (baender.get(b) ?? baender.set(b, []).get(b)!).push(x.articleId);
  }
  let versatz = 0;
  for (const b of [...baender.keys()].sort()) {
    const ids = baender.get(b)!;
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    // Reste reihum verteilen (versatz), damit keine Gruppe in jedem Band den Überhang bekommt.
    ids.forEach((id, i) => arme[reihenfolge[(i + versatz) % m]].push(id));
    versatz += ids.length % m;
  }
  return arme;
}

/**
 * Plan des Tests aus den Kandidaten (schon gefiltert). `ohneVergleich` (Chris 15.12.2026, Entscheidung „ohne Vergleichsgruppe“): alle schwächsten
 * gehen per Los auf 17,5 bzw. 20 %; als Referenz zum Mitlesen dienen die nächsten 25 % (Rang 25 bis 50 %), die nicht eingefroren werden.
 */
export function planeSichtbarkeit(kandidaten: SichtKandidat[], startDay: string, opts: { ohneVergleich?: boolean } = {}): SichtPlan {
  const seed = seedFromText(`${SICHTBARKEIT_KIND}|${startDay}`);
  const sortiert = sortiereSchwaechste(kandidaten);
  const n = Math.ceil(sortiert.length * SICHTBARKEIT_ANTEIL);
  const schwach = sortiert.slice(0, n);
  const letzter = schwach.at(-1);
  const arme = opts.ohneVergleich ? teileDrei(schwach, seed, ["17.5", "20"]) : teileDrei(schwach, seed);
  const referenz = opts.ohneVergleich ? sortiert.slice(n, 2 * n) : [];
  if (opts.ohneVergleich) arme.vergleich = referenz.map((x) => x.articleId);
  const byId = new Map([...schwach, ...referenz].map((x) => [x.articleId, x]));
  const prevRates: Record<string, number> = {};
  const testRates: Record<string, number> = {};
  for (const x of [...schwach, ...referenz]) prevRates[x.articleId] = x.rate;
  for (const arm of ["17.5", "20"] as const) for (const id of arme[arm]) testRates[id] = Math.max(Number(arm), byId.get(id)!.rate);

  let mehr = 0;
  let mehrDoppelt = 0;
  let basis = 0;
  for (const [id, neu] of Object.entries(testRates)) {
    const x = byId.get(id)!;
    const stueck30 = (x.sold90 / 90) * 30;
    const alt = (x.price * x.rate) / 100;
    const jetzt = (x.price * neu) / 100;
    basis += stueck30 * alt;
    mehr += stueck30 * (jetzt - alt);
    mehrDoppelt += 2 * stueck30 * jetzt - stueck30 * alt;
  }
  const gruppen = (Object.keys(arme) as SichtArm[]).map((arm) => {
    const l = arme[arm].map((id) => byId.get(id)!);
    const s = (f: (x: SichtKandidat) => number) => l.reduce((a, x) => a + f(x), 0);
    return {
      arm,
      artikel: l.length,
      schnittSatzVorher: l.length ? r1(s((x) => x.rate) / l.length) : 0,
      schnittPreis: l.length ? r2(s((x) => x.price) / l.length) : 0,
      verkaeufe90: s((x) => x.sold90),
      klicksJeTag: r2(s((x) => x.clicks / Math.max(1, x.days))),
      impressionenJeTag: Math.round(s((x) => x.impressions / Math.max(1, x.days))),
    };
  });
  return {
    seed,
    kandidaten: kandidaten.length,
    schwaechste: n,
    grenze: letzter ? { sold: letzter.sold, clicksPerDay: r2(letzter.clicks / Math.max(1, letzter.days)) } : null,
    arme,
    prevRates,
    testRates,
    kosten: { mehrkosten30: r2(mehr), mehrkosten30Doppelt: r2(mehrDoppelt), gebuehr30Vorher: r2(basis) },
    gruppen,
  };
}

// ---------- Auswertung nach Wochen ----------

export interface SichtWoche {
  adImpressions: number;
  organicImpressions: number;
  adClicks: number;
  adSold: number;
  organicSold: number;
  adRevenue: number;
  adFees: number;
}

export const NULL_SICHT_WOCHE: SichtWoche = { adImpressions: 0, organicImpressions: 0, adClicks: 0, adSold: 0, organicSold: 0, adRevenue: 0, adFees: 0 };

export function summeSicht(l: SichtWoche[]): SichtWoche {
  const o = { ...NULL_SICHT_WOCHE };
  for (const w of l) for (const k of Object.keys(o) as (keyof SichtWoche)[]) o[k] += w[k];
  return o;
}

export interface SichtArmErgebnis {
  arm: SichtArm;
  artikel: number;
  vorher: SichtWoche;
  nachher: SichtWoche;
  /** Änderung gegen die eigenen Wochen davor (Bruch, je Woche gerechnet); null ohne Basis. */
  aenderung: { impressionen: number | null; klicks: number | null; verkaeufe: number | null; gebuehr: number | null };
  /** Änderung minus Änderung der Vergleichsgruppe (Prozentpunkte als Bruch); null bei der Vergleichsgruppe selbst oder ohne Basis. */
  gegenVergleich: { impressionen: number | null; klicks: number | null; verkaeufe: number | null } | null;
}

/** Gesamter Shop je Woche (alle Angebote, `AdWeek`): Chris 15.12.2026, Ziel „ROAS über die nächsten Wochen steigern“. */
export interface ShopWoche {
  montag: string;
  anzeigenUmsatz: number;
  gebuehr: number;
  /** Anzeigenumsatz ÷ Gebühr; null ohne Gebühr. */
  roas: number | null;
  verkauftAnzeige: number;
  verkauftOrganisch: number;
  impressionen: number;
  klicks: number;
}

export interface SichtAuswertung {
  /** Gesamt-ROAS je Woche (Vergleichs- und Testwochen und alles danach bis heute); fehlt bei älteren gespeicherten Auswertungen. */
  shop?: ShopWoche[];
  vorherWochen: string[];
  testWochen: string[];
  /** Testwochen, deren Zahlen schon da sind. */
  vorhandeneTestWochen: string[];
  arme: SichtArmErgebnis[];
}

const rel = (vor: number, nach: number, wv: number, wn: number): number | null => (wv === 0 || wn === 0 || vor <= 0 ? null : nach / wn / (vor / wv) - 1);

/** Montage der Vergleichs- und Testwochen zum Starttag: Test ab dem Montag nach dem Start (die angebrochene Woche zählt nicht). */
export function sichtWochen(startDay: string, weekStartOf: (d: string) => string, addDays: (d: string, n: number) => string): { vorher: string[]; test: string[]; ende: string } {
  const m = weekStartOf(startDay);
  const ab = addDays(m, 7);
  const vorher = Array.from({ length: SICHTBARKEIT_WOCHEN }, (_, i) => addDays(m, -7 * (SICHTBARKEIT_WOCHEN - i)));
  const test = Array.from({ length: SICHTBARKEIT_WOCHEN }, (_, i) => addDays(ab, 7 * i));
  return { vorher, test, ende: addDays(ab, 7 * SICHTBARKEIT_WOCHEN) };
}

export function werteSichtbarkeitAus(
  arme: Record<SichtArm, string[]>,
  vorherWochen: string[],
  testWochen: string[],
  vorhanden: Set<string>,
  woche: (montag: string, articleId: string) => SichtWoche
): SichtAuswertung {
  const vw = vorherWochen.filter((m) => vorhanden.has(m));
  const tw = testWochen.filter((m) => vorhanden.has(m));
  const imp = (w: SichtWoche) => w.adImpressions + w.organicImpressions;
  const sold = (w: SichtWoche) => w.adSold + w.organicSold;
  const ergebnisse: SichtArmErgebnis[] = (Object.keys(arme) as SichtArm[]).map((arm) => {
    const ids = arme[arm];
    const vorher = summeSicht(ids.flatMap((id) => vw.map((m) => woche(m, id))));
    const nachher = summeSicht(ids.flatMap((id) => tw.map((m) => woche(m, id))));
    return {
      arm,
      artikel: ids.length,
      vorher,
      nachher,
      aenderung: {
        impressionen: rel(imp(vorher), imp(nachher), vw.length, tw.length),
        klicks: rel(vorher.adClicks, nachher.adClicks, vw.length, tw.length),
        verkaeufe: rel(sold(vorher), sold(nachher), vw.length, tw.length),
        gebuehr: rel(vorher.adFees, nachher.adFees, vw.length, tw.length),
      },
      gegenVergleich: null,
    };
  });
  const v = ergebnisse.find((e) => e.arm === "vergleich")!;
  const diff = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
  for (const e of ergebnisse) {
    if (e.arm === "vergleich") continue;
    e.gegenVergleich = {
      impressionen: diff(e.aenderung.impressionen, v.aenderung.impressionen),
      klicks: diff(e.aenderung.klicks, v.aenderung.klicks),
      verkaeufe: diff(e.aenderung.verkaeufe, v.aenderung.verkaeufe),
    };
  }
  return { vorherWochen: vw, testWochen, vorhandeneTestWochen: tw, arme: ergebnisse };
}
