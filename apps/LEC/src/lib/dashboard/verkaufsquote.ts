/**
 * Verkaufsquote nach Einstelldauer (Chris, 15.12.2026): Wie viel Prozent der Artikel verkaufen sich in den ersten 30/60/90/180/365 Tagen
 * nach dem Einstellen? Grundlage, um neue Artikel einzuordnen und zu entscheiden, ab wann ein Artikel als Ladenhüter hinterfragt wird.
 *
 * Einstelldatum: exakt aus dem Kampagnenbericht (`ebayListedAt`, nur aktive Angebote). Für alle übrigen Angebote (auch ausverkaufte
 * und beendete) wird es aus der eBay-Artikelnummer geschätzt: Die Nummern wachsen mit der Zeit, deshalb liefert die Kurve
 * Artikelnummer → Einstelldatum der exakt bekannten Angebote (monoton geglättet) für jede andere Nummer ein Datum. Gilt die Nummer vor
 * oder nach dem bekannten Bereich, bleibt das Datum offen. Hatte ein Artikel mehrere Angebote, zählt das älteste (kleinste Nummer).
 *
 * Quote für X Tage: von allen Artikeln, die seit mindestens X Tagen eingestellt sind, der Anteil mit einem Verkauf in den ersten
 * X Tagen. Jüngere Artikel zählen nicht mit (sonst sähe die Quote schlechter aus, als sie ist). Nichts wird gelöscht oder ausgefiltert:
 * ausgeblendete, ausgelistete und ausgelaufene Artikel zählen mit (Chris, 14.12.); nur Nicht-Karten (Privatverkäufe) fehlen.
 */

export const TAG_MS = 86_400_000;
export const FENSTER = [30, 60, 90, 180, 365] as const;
/** Ein Verkauf bis so viele Tage VOR dem Einstelldatum gilt als Rundungsfehler der Schätzung (zählt als Tag 0). */
export const TOLERANZ_TAGE = 3;

export interface QuoteArtikel {
  id: string;
  /** Preis je Verkaufseinheit (eBay-Preis, sonst Billbee-VK, sonst mittlerer Verkaufspreis); null = unbekannt. */
  preis: number | null;
  /** Exakter Angebotsstart laut Kampagnenbericht. */
  startExakt: Date | null;
  /** Alle bekannten eBay-Artikelnummern dieses Artikels. */
  itemIds: string[];
  /** Verkaufszeitpunkte (beliebige Reihenfolge). */
  verkaeufe: Date[];
}

export interface KurvenPunkt {
  itemId: number;
  ms: number;
}

const ITEM_RE = /^\d{9,14}$/;

/** Monotone Glättung (Pool Adjacent Violators) der bekannten Punkte, nach Artikelnummer sortiert. */
export function baueKurve(punkte: KurvenPunkt[]): KurvenPunkt[] {
  const sorted = [...punkte].sort((a, b) => a.itemId - b.itemId);
  const bloecke: { sum: number; n: number; ids: number[] }[] = [];
  for (const p of sorted) {
    bloecke.push({ sum: p.ms, n: 1, ids: [p.itemId] });
    while (bloecke.length > 1) {
      const b = bloecke[bloecke.length - 1];
      const a = bloecke[bloecke.length - 2];
      if (a.sum / a.n <= b.sum / b.n) break;
      bloecke.splice(bloecke.length - 2, 2, { sum: a.sum + b.sum, n: a.n + b.n, ids: [...a.ids, ...b.ids] });
    }
  }
  const out: KurvenPunkt[] = [];
  for (const b of bloecke) for (const id of b.ids) out.push({ itemId: id, ms: b.sum / b.n });
  return out;
}

/** Datum zur Artikelnummer aus der Kurve (linear zwischen den Nachbarn); null außerhalb des bekannten Bereichs. */
export function datumAusKurve(kurve: KurvenPunkt[], itemId: number): number | null {
  if (kurve.length < 2) return null;
  if (itemId < kurve[0].itemId || itemId > kurve[kurve.length - 1].itemId) return null;
  let lo = 0;
  let hi = kurve.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (kurve[mid].itemId <= itemId) lo = mid;
    else hi = mid;
  }
  const a = kurve[lo];
  const b = kurve[hi];
  if (b.itemId === a.itemId) return a.ms;
  return a.ms + ((itemId - a.itemId) / (b.itemId - a.itemId)) * (b.ms - a.ms);
}

/** Mittlerer und 90-%-Fehler der Schätzung in Tagen, gemessen, indem jeder exakte Punkt aus der Kurve genommen und geschätzt wird (jeder 1 von `schritt`). */
export function kurvenFehler(punkte: KurvenPunkt[], schritt = 1): { median: number; p90: number; n: number } | null {
  const sorted = [...punkte].sort((a, b) => a.itemId - b.itemId);
  const fehler: number[] = [];
  for (let i = 1; i < sorted.length - 1; i += schritt) {
    const ohne = sorted.filter((_, j) => j !== i);
    const kurve = baueKurve(ohne);
    const ms = datumAusKurve(kurve, sorted[i].itemId);
    if (ms !== null) fehler.push(Math.abs(ms - sorted[i].ms) / TAG_MS);
  }
  if (fehler.length === 0) return null;
  fehler.sort((a, b) => a - b);
  const q = (p: number) => fehler[Math.min(fehler.length - 1, Math.floor(p * fehler.length))];
  return { median: q(0.5), p90: q(0.9), n: fehler.length };
}

export type StartQuelle = "exakt" | "geschaetzt";

export interface ArtikelVerlauf {
  id: string;
  preis: number | null;
  startMs: number;
  quelle: StartQuelle;
  /** Tage vom Einstellen bis zum ersten Verkauf (0 bei Verkauf am Einstelltag), null = nie verkauft. */
  tageBisVerkauf: number | null;
}

export interface Zuordnung {
  verlaeufe: ArtikelVerlauf[];
  ohneDatum: number;
  verkaufVorStart: number;
  exakt: number;
  geschaetzt: number;
}

/** Einstelldatum und Tage bis zum ersten Verkauf je Artikel. */
export function ordneZu(artikel: QuoteArtikel[], kurve: KurvenPunkt[]): Zuordnung {
  const verlaeufe: ArtikelVerlauf[] = [];
  let ohneDatum = 0;
  let verkaufVorStart = 0;
  let exakt = 0;
  let geschaetzt = 0;
  for (const a of artikel) {
    const ids = a.itemIds.filter((x) => ITEM_RE.test(x)).map(Number);
    const kleinste = ids.length ? Math.min(...ids) : null;
    const geschaetztMs = kleinste !== null ? datumAusKurve(kurve, kleinste) : null;
    const exaktMs = a.startExakt ? a.startExakt.getTime() : null;
    // Das exakte Datum gilt für das aktuelle Angebot; ein älteres Angebot (kleinere Nummer) lag davor.
    let startMs: number | null = null;
    let quelle: StartQuelle = "exakt";
    if (exaktMs !== null && (geschaetztMs === null || exaktMs <= geschaetztMs)) startMs = exaktMs;
    else if (geschaetztMs !== null) {
      startMs = geschaetztMs;
      quelle = "geschaetzt";
    }
    if (startMs === null) {
      ohneDatum++;
      continue;
    }
    const verk = a.verkaeufe.map((d) => d.getTime()).sort((x, y) => x - y);
    if (verk.length && verk[0] < startMs - TOLERANZ_TAGE * TAG_MS) {
      // Verkauf vor dem Einstelldatum: Das Datum stimmt nicht (älteres Angebot unbekannt), der Artikel zählt nicht mit.
      verkaufVorStart++;
      continue;
    }
    const erster = verk.length ? verk[0] : null;
    if (quelle === "exakt") exakt++;
    else geschaetzt++;
    verlaeufe.push({
      id: a.id,
      preis: a.preis,
      startMs,
      quelle,
      tageBisVerkauf: erster === null ? null : Math.max(0, Math.floor((erster - startMs) / TAG_MS)),
    });
  }
  return { verlaeufe, ohneDatum, verkaufVorStart, exakt, geschaetzt };
}

export interface QuoteZelle {
  /** Artikel, die seit mindestens X Tagen eingestellt sind. */
  basis: number;
  verkauft: number;
  /** Anteil 0..1, null ohne Basis. */
  quote: number | null;
}

export function quote(verlaeufe: ArtikelVerlauf[], tage: number, nowMs: number): QuoteZelle {
  let basis = 0;
  let verkauft = 0;
  for (const v of verlaeufe) {
    if (v.startMs > nowMs - tage * TAG_MS) continue;
    basis++;
    if (v.tageBisVerkauf !== null && v.tageBisVerkauf < tage) verkauft++;
  }
  return { basis, verkauft, quote: basis ? verkauft / basis : null };
}

/** Von den Artikeln, die nach `bis` Tagen noch nicht verkauft waren (und seit mindestens `dann` Tagen eingestellt sind): Anteil, der bis `dann` Tage doch verkauft wurde. */
export function spaeteQuote(verlaeufe: ArtikelVerlauf[], bis: number, dann: number, nowMs: number): QuoteZelle {
  let basis = 0;
  let verkauft = 0;
  for (const v of verlaeufe) {
    if (v.startMs > nowMs - dann * TAG_MS) continue;
    if (v.tageBisVerkauf !== null && v.tageBisVerkauf < bis) continue;
    basis++;
    if (v.tageBisVerkauf !== null && v.tageBisVerkauf < dann) verkauft++;
  }
  return { basis, verkauft, quote: basis ? verkauft / basis : null };
}

export interface Preisklasse {
  key: string;
  label: string;
  /** Untergrenze einschließlich, Obergrenze ausschließlich (EUR). */
  von: number;
  bis: number;
}

export const PREISKLASSEN: Preisklasse[] = [
  { key: "bis5", label: "bis 4,99 €", von: 0, bis: 5 },
  { key: "5bis15", label: "5 bis 14,99 €", von: 5, bis: 15 },
  { key: "ab15", label: "ab 15 €", von: 15, bis: Infinity },
];

export const PREISKLASSEN_FEIN: Preisklasse[] = [
  { key: "bis3", label: "bis 2,99 €", von: 0, bis: 3 },
  { key: "3bis5", label: "3 bis 4,99 €", von: 3, bis: 5 },
  { key: "5bis10", label: "5 bis 9,99 €", von: 5, bis: 10 },
  { key: "10bis15", label: "10 bis 14,99 €", von: 10, bis: 15 },
  { key: "15bis30", label: "15 bis 29,99 €", von: 15, bis: 30 },
  { key: "ab30", label: "ab 30 €", von: 30, bis: Infinity },
];

export interface QuoteZeile {
  key: string;
  label: string;
  artikel: number;
  /** Je Fenster (FENSTER) eine Zelle. */
  zellen: QuoteZelle[];
  /** Median der Tage bis zum ersten Verkauf unter den verkauften Artikeln, null ohne Verkauf. */
  medianTage: number | null;
}

function zeile(key: string, label: string, vs: ArtikelVerlauf[], nowMs: number): QuoteZeile {
  const tage = vs.map((v) => v.tageBisVerkauf).filter((t): t is number => t !== null).sort((a, b) => a - b);
  return {
    key,
    label,
    artikel: vs.length,
    zellen: FENSTER.map((t) => quote(vs, t, nowMs)),
    medianTage: tage.length ? tage[Math.floor((tage.length - 1) / 2)] : null,
  };
}

export interface VerkaufsquoteErgebnis {
  gesamt: QuoteZeile;
  /** Nur Artikel mit exaktem Datum (Gegenprobe zur Schätzung). */
  nurExakt: QuoteZeile;
  preis: QuoteZeile[];
  preisFein: QuoteZeile[];
  ohnePreis: number;
  jahre: QuoteZeile[];
  /** Späte Verkäufe: nach X Tagen unverkauft → bis Y Tage doch verkauft. */
  spaet: { bis: number; dann: number; zelle: QuoteZelle; preis: { label: string; zelle: QuoteZelle }[] }[];
  zuordnung: Omit<Zuordnung, "verlaeufe">;
}

const SPAET: [number, number][] = [
  [90, 180],
  [180, 365],
  [365, 548],
  [365, 730],
];

export function berechneVerkaufsquote(artikel: QuoteArtikel[], kurve: KurvenPunkt[], now: Date): VerkaufsquoteErgebnis {
  const nowMs = now.getTime();
  const z = ordneZu(artikel, kurve);
  const vs = z.verlaeufe;
  const inKlasse = (k: Preisklasse) => vs.filter((v) => v.preis !== null && v.preis >= k.von && v.preis < k.bis);
  const jahre = [...new Set(vs.map((v) => new Date(v.startMs).getUTCFullYear()))].sort();
  const { verlaeufe: _v, ...zuordnung } = z;
  return {
    gesamt: zeile("alle", "Alle Artikel", vs, nowMs),
    nurExakt: zeile("exakt", "Nur exaktes Einstelldatum", vs.filter((v) => v.quelle === "exakt"), nowMs),
    preis: PREISKLASSEN.map((k) => zeile(k.key, k.label, inKlasse(k), nowMs)),
    preisFein: PREISKLASSEN_FEIN.map((k) => zeile(k.key, k.label, inKlasse(k), nowMs)),
    ohnePreis: vs.filter((v) => v.preis === null).length,
    jahre: jahre.map((j) => zeile(String(j), `eingestellt ${j}`, vs.filter((v) => new Date(v.startMs).getUTCFullYear() === j), nowMs)),
    spaet: SPAET.map(([bis, dann]) => ({
      bis,
      dann,
      zelle: spaeteQuote(vs, bis, dann, nowMs),
      preis: PREISKLASSEN.map((k) => ({ label: k.label, zelle: spaeteQuote(inKlasse(k), bis, dann, nowMs) })),
    })),
    zuordnung,
  };
}
