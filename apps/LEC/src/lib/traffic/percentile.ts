import type { TrafficInfo } from "./assess";

/**
 * Einordnung des Traffics gegen die anderen Artikel (Chris, 02.12.2026): „Top 10 %“ oder „nur 63 %“ im Verhältnis zu allen anderen,
 * damit man sieht, ob ein Artikel kaum angesehen wird. Verglichen werden alle aktiven Artikel mit frischem Traffic-Bericht.
 * Platz 1 ist der beste; bei gleichen Werten gilt die Mitte der Gruppe, damit viele Nullen niemanden nach oben schieben.
 */
export interface RankPos {
  /** Platz (1 = bester). */
  rank: number;
  /** Anzahl der verglichenen Artikel. */
  of: number;
  /** „Top x %“: Platz geteilt durch Anzahl, auf ganze Prozent gerundet (1 bis 100). */
  top: number;
}
/**
 * Sterne je Artikel (Chris, 02.12.2026): aus der (organischen) Klickrate (40 %) und Conversion (60 %), jeweils als Platz gegen alle anderen aktiven Artikel.
 * Wert = Mittel aus (100 minus Top-Prozent), 0 bis 99. Ab 80 fünf Sterne, ab 60 vier, ab 40 drei, ab 20 zwei, sonst einer.
 * Ohne Klickrate oder Conversion (zu wenige Aufrufe) gibt es keine Sterne.
 */
export function starsFromRanks(r: { ctr: RankPos | null; conv: RankPos | null } | undefined): { value: 1 | 2 | 3 | 4 | 5; score: number } | null {
  if (!r?.ctr || !r.conv) return null;
  const score = Math.round((0.4 * (100 - r.ctr.top) + 0.6 * (100 - r.conv.top)) * 10) / 10;
  const value = score >= 80 ? 5 : score >= 60 ? 4 : score >= 40 ? 3 : score >= 20 ? 2 : 1;
  return { value, score };
}

export interface TrafficRanks {
  impressions: RankPos | null;
  views: RankPos | null;
  ctr: RankPos | null;
  conv: RankPos | null;
}

/** Conversion zählt erst ab so vielen Aufrufen, darunter ist sie Zufall. */
export const CONV_MIN_VIEWS = 10;

/** Absteigend sortiert: wie viele Werte sind größer, wie viele gleich. */
function countsDesc(sorted: number[], v: number): { better: number; equal: number } {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] > v) lo = mid + 1;
    else hi = mid;
  }
  const better = lo;
  hi = sorted.length;
  let l2 = lo;
  while (l2 < hi) {
    const mid = (l2 + hi) >> 1;
    if (sorted[mid] >= v) l2 = mid + 1;
    else hi = mid;
  }
  return { better, equal: l2 - lo };
}

function makeRanker(values: number[]): (v: number) => RankPos | null {
  const sorted = [...values].sort((a, b) => b - a);
  const of = sorted.length;
  if (of < 2) return () => null;
  return (v) => {
    const { better, equal } = countsDesc(sorted, v);
    const rank = better + (Math.max(equal, 1) + 1) / 2;
    return { rank: Math.round(rank), of, top: Math.min(100, Math.max(1, Math.round((rank / of) * 100))) };
  };
}

/**
 * Klickrate für Rang und Sterne (Review 02.12., T6): die organische. Die gemischte Klickrate misst vor allem, wie stark eBay ein Angebot über Anzeigen
 * ausspielt (84 % der Impressions sind Anzeigen, Klickrate 0,10 % gegen 0,51 % organisch). Ohne organische Zahlen (älterer Bericht) gilt die Gesamtrate.
 */
export function rankCtr(t: Pick<TrafficInfo, "ctr" | "orgCtr">): number | null {
  return t.orgCtr !== undefined ? t.orgCtr : (t.ctr ?? null);
}

/**
 * Hängt die Einordnung an den Traffic jeder AKTIVEN Zeile. Verändert die Zeilen (frisch gebaut, nicht geteilt).
 * Verglichen wird nur gegen Angebote, die bei eBay wirklich laufen (Chris, 02.12.2026: „nur aktive Angebote tracken“, Seller Hub 1.669):
 * beendete und ausgeblendete Artikel stehen nicht im Vergleich und bekommen keine Einordnung und keine Sterne.
 * Nur Zeilen aus dem jüngsten Bericht (Berichtsende gleich dem neuesten) gehen in den Vergleich (T7); Zahlen aus einem älteren Bericht, in dem der
 * Artikel im neuen fehlt, bekommen `stale` und keinen Rang: andere Zeiträume und Zählweisen lassen sich nicht mit den neuen ranken.
 */
export function attachTrafficRanks<T extends { active: boolean; hidden?: boolean; ebayEndedAt?: string | null; ebayActive?: boolean | null; traffic?: TrafficInfo | null }>(rows: T[]): void {
  let latest = "";
  for (const r of rows) if (r.traffic && r.traffic.at > latest) latest = r.traffic.at;
  for (const r of rows) if (r.traffic && r.traffic.at < latest) r.traffic = { ...r.traffic, stale: true };
  const pool = rows.filter((r): r is T & { traffic: TrafficInfo } => r.active && r.ebayActive !== false && r.hidden !== true && !r.ebayEndedAt && !!r.traffic && !r.traffic.stale);
  if (pool.length < 2) return;
  const imp = makeRanker(pool.map((r) => r.traffic.impressions));
  const views = makeRanker(pool.map((r) => r.traffic.views));
  const ctr = makeRanker(pool.map((r) => rankCtr(r.traffic)).filter((v): v is number => v != null));
  const conv = makeRanker(pool.filter((r) => r.traffic.views >= CONV_MIN_VIEWS && r.traffic.conv != null).map((r) => r.traffic.conv as number));
  for (const r of pool) {
    const t = r.traffic;
    const c = rankCtr(t);
    const ranks = {
      impressions: imp(t.impressions),
      views: views(t.views),
      ctr: c != null ? ctr(c) : null,
      conv: t.views >= CONV_MIN_VIEWS && t.conv != null ? conv(t.conv) : null,
    };
    r.traffic = { ...t, ranks, stars: starsFromRanks(ranks) };
  }
}
