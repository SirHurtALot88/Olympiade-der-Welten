/**
 * Töpfe je Bestandsstück für die Differenzbesteuerung ab 01.01.2027 (Konzept docs/enterich-cards/DIFFERENZBESTEUERUNG_KONZEPT_08_12.md).
 * Nur reine Regeln, keine Datenbank.
 *
 * Regeln von Chris (08.12.2026, Stichtag neu gefasst 12.12.2026: „es ist ALLES § 25a außer die, die noch NIE verkauft wurden von damals,
 * und die, die NEU eingestellt werden, gültig ab heute … und alle Bestandskarten, die wir einkaufen, sind privat, außer ich sage was anderes“):
 * - Stichtag 31.12.2026: vorgemerkt „von privat gekauft“ → § 25a; ab 12.12.2026 neu eingestellt → Topf 19 (Display-Ware, auch wenn
 *   schon etwas davon verkauft ist); 0 Verkäufe → Topf 19 (Display); alles andere → Topf § 25a (Nachkäufe von privat). Die frühere
 *   Ausnahme „ältere Edition / Set unbekannt → 19“ (08.12.) gilt NICHT mehr.
 * - EK-Regel (13.12.2026): neu eingestellt mit EK über 0 = privat gekauft → § 25a (Stichtag und Vorschlag ab 01.01.2027).
 * - Ab 01.01.2027: neu in LEC eingelesene Artikel ohne EK zuerst Topf 19 (Display-Ware); jeder Zugang wird von Chris bestätigt.
 * - Nachkauf eines bekannten Artikels (über Cardmarket) → § 25a, außer Chris gibt ausdrücklich 19 % an.
 * - Abgang: zuerst Topf 19, im Topf das älteste Los zuerst.
 * - Billbee kennt nur eine Steuerart je Bestellung: nur §-25a-Stücke → Differenzbesteuerung, sonst Regelbesteuerung (auch gemischt).
 */

export type Topf = "19" | "25a";
export type Herkunft = "stichtag" | "neu" | "nachkauf" | "nachkauf_19" | "hand" | "neu_ek";

/** Billbee `VatMode`: 0 = Umsatzsteuer ausweisen (Regelbesteuerung), 4 = Differenzbesteuerung (Billbee-SDK VatModeEnum). */
export const VAT_MODE_REGEL = 0;
export const VAT_MODE_DIFF = 4;
export type VatMode = typeof VAT_MODE_REGEL | typeof VAT_MODE_DIFF;

export const vatModeLabel = (m: number | null | undefined): string =>
  m === VAT_MODE_REGEL ? "Regelbesteuerung (19 %)" : m === VAT_MODE_DIFF ? "Differenzbesteuerung (§ 25a)" : m === 1 ? "Kleinunternehmer" : m == null ? "nicht gesetzt" : `Steuermodus ${m}`;


export type StichtagGrund = "display" | "neu" | "neu_ek" | "nachkauf" | "privat" | "ust";

/** Ab diesem Berliner Tag neu eingestellte Artikel sind Display-Ware (Topf 19), auch wenn bis zum Stichtag schon etwas verkauft ist (Chris 12.12.2026). */
export const DISPLAY_NEU_AB = "2026-12-12";
export const STICHTAG_GRUND: Record<StichtagGrund, string> = {
  display: "nie verkauft (Display-Ware)",
  neu: "neu eingestellt ab 12.12.2026 (Display-Ware)",
  nachkauf: "schon verkauft: Nachkauf von privat",
  privat: "von privat gekauft (vorgemerkt)",
  neu_ek: "mit EK eingetragen: privat gekauft",
  ust: "mit USt-Rechnung (von Hand)",
};

/**
 * Regel 13.12.2026 (Chris): „neue Artikel, die importiert werden und einen EK haben, sind auch § 25a“ (privat gekauft, Display erst ab
 * Januar 2027). Ein EK über 0 bei einem neu eingestellten Artikel heißt deshalb: privat gekauft. Abschaltbar, falls Display-Karten doch
 * einen EK tragen (dann wieder nur der Haken).
 */
export const NEU_MIT_EK_IST_PRIVAT = true;
const hatEk = (ek: number | null | undefined): boolean => NEU_MIT_EK_IST_PRIVAT && ek != null && ek > 0;

/**
 * Topf am Stichtag 31.12.2026 mit Grund (Regel 12.12.2026, EK-Regel 13.12.2026). `angelegt` = Berliner Tag, an dem der Artikel in LEC
 * angelegt wurde. `ust` = von Hand auf 19 % gestellt („außer ich sage was anderes“), geht allem vor.
 */
export function stichtagTopf(soldEver: number, privat = false, angelegt: string | null = null, ek: number | null = null, ust = false): { topf: Topf; grund: StichtagGrund } {
  if (ust) return { topf: "19", grund: "ust" };
  // Vorgemerkt „von privat gekauft“ (Chris 09.12.): auch ein neuer Artikel ohne Verkauf ist dann keine Display-Ware.
  if (privat) return { topf: "25a", grund: "privat" };
  // EK-Regel (Chris 27.12.2026): ein eingetragener EK heißt privat gekauft = § 25a, auch bei nie verkauftem Altbestand.
  if (angelegt != null && angelegt >= DISPLAY_NEU_AB) return hatEk(ek) ? { topf: "25a", grund: "neu_ek" } : { topf: "19", grund: "neu" };
  if (soldEver <= 0) return hatEk(ek) ? { topf: "25a", grund: "neu_ek" } : { topf: "19", grund: "display" };
  return { topf: "25a", grund: "nachkauf" };
}

/** Topf eines Bestandszugangs ab 01.01.2027 (Vorschlag; Chris bestätigt jeden Zugang, Topf-Pflicht). */
export function topfFuerZugang(z: { neuerArtikel: boolean; ausdruecklich19?: boolean; privat?: boolean; ek?: number | null }): { topf: Topf; herkunft: Herkunft } {
  if (z.neuerArtikel && z.ausdruecklich19) return { topf: "19", herkunft: "neu" };
  if (z.neuerArtikel && z.privat) return { topf: "25a", herkunft: "hand" };
  if (z.neuerArtikel && hatEk(z.ek)) return { topf: "25a", herkunft: "neu_ek" };
  if (z.neuerArtikel) return { topf: "19", herkunft: "neu" };
  if (z.ausdruecklich19) return { topf: "19", herkunft: "nachkauf_19" };
  return { topf: "25a", herkunft: "nachkauf" };
}

export interface StichtagArtikel {
  id: string;
  name: string;
  stock: number;
  soldEver: number;
  ek: number | null;
  /** Erscheinungsdatum des Sets (nur Anzeige); null = unbekannt. */
  setDatum?: string | null;
  /** Berliner Tag der Anlage in LEC (JJJJ-MM-TT); ab 12.12.2026 = Display-Ware. */
  angelegt?: string | null;
  /** Vorgemerkt „von privat gekauft“ (Topf § 25a, auch ohne Verkauf). */
  privat?: boolean;
  /** Von Hand auf 19 % gestellt (mit USt-Rechnung gekauft). */
  ust?: boolean;
}

export interface StichtagZeile extends StichtagArtikel {
  topf: Topf;
  grund: StichtagGrund;
}

export interface StichtagPlan {
  rows: StichtagZeile[];
  summe: Record<Topf, { artikel: number; stueck: number; ekWert: number }>;
  /** Artikel je Grund. */
  gruende: Record<StichtagGrund, number>;
}

/** Einteilung des Bestands am Stichtag (nur Artikel mit Bestand). */
export function planStichtag(articles: StichtagArtikel[]): StichtagPlan {
  const summe: StichtagPlan["summe"] = { "19": { artikel: 0, stueck: 0, ekWert: 0 }, "25a": { artikel: 0, stueck: 0, ekWert: 0 } };
  const gruende: StichtagPlan["gruende"] = { display: 0, neu: 0, neu_ek: 0, nachkauf: 0, privat: 0, ust: 0 };
  const rows: StichtagZeile[] = [];
  for (const a of articles) {
    if (a.stock <= 0) continue;
    const { topf, grund } = stichtagTopf(a.soldEver, a.privat === true, a.angelegt ?? null, a.ek, a.ust === true);
    gruende[grund]++;
    rows.push({ ...a, topf, grund });
    summe[topf].artikel++;
    summe[topf].stueck += a.stock;
    summe[topf].ekWert += (a.ek ?? 0) * a.stock;
  }
  for (const t of ["19", "25a"] as const) summe[t].ekWert = Math.round(summe[t].ekWert * 100) / 100;
  return { rows, summe, gruende };
}

export interface LotLike {
  id: string;
  topf: Topf | string;
  rest: number;
  ekBrutto: number | null;
  am: Date;
}

export interface Zuteilung {
  lotId: string | null;
  topf: Topf;
  qty: number;
  ek: number | null;
}

/**
 * Stücke eines Verkaufs den Losen zuteilen: zuerst Topf 19, im Topf das älteste Los zuerst. Reichen die Lose nicht (Bestand in Billbee
 * und Lose laufen auseinander), zählt der Rest als Topf 19 ohne Los: lieber zu viel Steuer als zu wenig.
 * Verändert die Lose nicht; gibt die Zuteilung und die neuen Reste zurück.
 */
export function teileZu(lots: readonly LotLike[], qty: number): { zuteilung: Zuteilung[]; rest: Map<string, number> } {
  const order = [...lots].filter((l) => l.rest > 0).sort((a, b) => (a.topf === b.topf ? a.am.getTime() - b.am.getTime() : a.topf === "19" ? -1 : 1));
  const rest = new Map(lots.map((l) => [l.id, l.rest]));
  const zuteilung: Zuteilung[] = [];
  let offen = Math.max(0, Math.round(qty));
  for (const l of order) {
    if (offen === 0) break;
    const take = Math.min(offen, rest.get(l.id) ?? 0);
    if (take <= 0) continue;
    rest.set(l.id, (rest.get(l.id) ?? 0) - take);
    zuteilung.push({ lotId: l.id, topf: l.topf === "25a" ? "25a" : "19", qty: take, ek: l.ekBrutto });
    offen -= take;
  }
  if (offen > 0) zuteilung.push({ lotId: null, topf: "19", qty: offen, ek: null });
  return { zuteilung, rest };
}

/** Steuerart einer Bestellung aus der Zuteilung aller Positionen: nur § 25a → Differenzbesteuerung, sonst Regelbesteuerung. */
export function steuerartFuer(zuteilung: readonly Zuteilung[]): VatMode {
  return zuteilung.length > 0 && zuteilung.every((z) => z.topf === "25a") ? VAT_MODE_DIFF : VAT_MODE_REGEL;
}

/** Bestand je Topf eines Artikels aus seinen Losen. */
export function bestandJeTopf(lots: readonly Pick<LotLike, "topf" | "rest">[]): Record<Topf, number> {
  const out: Record<Topf, number> = { "19": 0, "25a": 0 };
  for (const l of lots) out[l.topf === "25a" ? "25a" : "19"] += Math.max(0, l.rest);
  return out;
}
