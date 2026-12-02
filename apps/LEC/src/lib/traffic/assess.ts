/**
 * Was der eBay-Traffic-Bericht fuer ein Angebot bedeutet (Chris, 29.11.): nur zwei Faelle sind eine Aufgabe.
 *  - unsichtbar: seit mindestens 30 Tagen gelistet, in 90 Tagen kein einziger Aufruf -> neu einstellen oder auslisten.
 *  - angesehen, aber nicht gekauft: mindestens 30 Aufrufe, null Verkaeufe -> meist der Preis, sonst Foto/Zustand/Titel.
 * Ein Bericht, der aelter als 100 Tage ist, sagt nichts mehr ueber heute.
 */
import type { TrafficRanks } from "./percentile";

export type TrafficKind = "unsichtbar" | "angesehen" | "laeuft" | "ruhig";

export interface TrafficInput {
  views: number | null;
  impressions: number | null;
  sold: number | null;
  at: Date | null;
  now: Date;
  active: boolean;
  stock: number;
  listedDays: number | null;
  vk: number | null;
  marketValue: number | null;
}

export interface TrafficInfo {
  views: number;
  impressions: number;
  sold: number;
  /** Stand des Berichts (ISO, Tag). */
  at: string;
  kind: TrafficKind;
  /** Aufgabe fuer die Sortiment-Reiter (nur bei Bestand und aktivem Angebot). */
  action: boolean;
  /** Eine Zeile, die sagt, was zu tun ist (oder wie es laeuft). */
  text: string;
  /** Klickrate in Prozent (Aufrufe je Impression), null ohne Impressions. */
  ctr?: number | null;
  /** Conversion in Prozent (Verkäufe je Aufruf), null ohne Aufrufe. */
  conv?: number | null;
  /** Einordnung gegen alle aktiven Artikel mit Traffic-Bericht (siehe percentile.ts). */
  ranks?: TrafficRanks;
}

export const TRAFFIC_MAX_AGE_DAYS = 100;
export const TRAFFIC_MIN_VIEWS = 30;
export const TRAFFIC_MIN_LISTED_DAYS = 30;

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

export function assessTraffic(i: TrafficInput): TrafficInfo | null {
  if (i.views === null || i.sold === null || !i.at) return null;
  if ((i.now.getTime() - i.at.getTime()) / 86_400_000 > TRAFFIC_MAX_AGE_DAYS) return null;
  const imp = i.impressions ?? 0;
  const base = { views: i.views, impressions: imp, sold: i.sold, at: i.at.toISOString().slice(0, 10), ctr: imp > 0 ? Math.round((i.views / imp) * 10000) / 100 : null, conv: i.views > 0 ? Math.round((i.sold / i.views) * 1000) / 10 : null };
  const actionable = i.active && i.stock > 0;
  if (i.views === 0) {
    if (i.listedDays !== null && i.listedDays >= TRAFFIC_MIN_LISTED_DAYS) {
      return { ...base, kind: "unsichtbar", action: actionable, text: "In 90 Tagen kein einziger Aufruf: niemand sieht das Angebot. Neu einstellen (frisch gelistet) oder auslisten." };
    }
    return { ...base, kind: "ruhig", action: false, text: "Noch keine Aufrufe, aber erst kurz gelistet." };
  }
  if (i.sold === 0 && i.views >= TRAFFIC_MIN_VIEWS) {
    let why = "Der Preis liegt am Markt: Foto, Zustand und Titel prüfen.";
    if (i.vk && i.marketValue && i.marketValue > 0 && i.vk > i.marketValue * 1.05) {
      const pct = Math.round((i.vk / i.marketValue - 1) * 100);
      why = `Dein Preis liegt ${pct} % über dem Marktwert (${eur(i.marketValue)}): auf etwa ${eur(i.marketValue)} senken.`;
    }
    return { ...base, kind: "angesehen", action: actionable, text: `${i.views} Aufrufe, kein Verkauf in 90 Tagen. ${why}` };
  }
  const cr = i.views > 0 ? Math.round((i.sold / i.views) * 1000) / 10 : 0;
  return { ...base, kind: "laeuft", action: false, text: `${i.sold} Verkauf${i.sold === 1 ? "" : "e"} aus ${i.views} Aufrufen (${String(cr).replace(".", ",")} %).` };
}
