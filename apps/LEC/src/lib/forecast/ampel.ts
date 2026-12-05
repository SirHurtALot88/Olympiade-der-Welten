import { MONTHS } from "./format";
import { berlinYmd, type EuerMonat } from "./model";

/**
 * Controlling-Ampel aus der EÜR (FORECAST_CONTROLLING_02_12.md §6): Quoten rollierend über drei Monate, nie ein Einzelmonat (späte Rechnungen verschieben
 * einzelne Monate). Eine Quelle für das Cockpit; die Grenzen stehen hier, nicht in der Oberfläche.
 */
export const AMPEL_GRENZEN = {
  /** Wareneinkauf-Quote in % vom Umsatz: Grün bis, Gelb bis, darüber Rot. */
  wareneinkauf: { gruen: 36, gelb: 38 },
  /** Gebühren-Quote (Zeile 60) in % vom Umsatz, ohne Angebotsmonate. */
  gebuehren: { gruen: 35, gelb: 36.5 },
} as const;

/** Angebotsmonate der eBay-Aktion vom 24.11.2026: Dezember 2026 bis März 2027 (Controlling §6). In ihnen liegt die Gebühren-Quote niedriger und wird getrennt gemessen. */
export const istAngebotsmonat = (jahr: number, monat: number): boolean => (jahr === 2026 && monat === 11) || (jahr === 2027 && monat <= 2);

const key = (e: Pick<EuerMonat, "jahr" | "monat">) => e.jahr * 12 + e.monat;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Abgeschlossene EÜR-Monate (Status ist oder vorläufig, nicht der laufende Monat, nicht „abgeleitet“), älteste zuerst. */
function abgeschlossen(euer: EuerMonat[], now: Date | null): EuerMonat[] {
  const t = now ? berlinYmd(now) : null;
  return euer
    .filter((e) => (e.status === "ist" || e.status === "vorlaeufig") && e.umsatz > 0 && (!t || key(e) < t.y * 12 + t.m))
    .sort((a, b) => key(a) - key(b));
}

export interface QuotenFacts {
  /** Monate der Wareneinkauf-Quote, z. B. „Sep, Okt, Nov“. */
  weMonate: string;
  weQuote: number;
  /** Monate der Gebühren-Quote (ohne Angebotsmonate); null, wenn kein Monat übrig ist. */
  zMonate: string | null;
  zQuote: number | null;
}

const last3 = (rows: EuerMonat[]) => rows.slice(-3);
const names = (rows: EuerMonat[]) => rows.map((e) => MONTHS[e.monat]).join(", ");
const quote = (rows: EuerMonat[], k: "wareneinkauf" | "gebuehren") => {
  const u = sum(rows.map((e) => e.umsatz));
  return u > 0 ? (sum(rows.map((e) => e[k])) / u) * 100 : 0;
};

/** Wareneinkauf- und Gebühren-Quote der letzten drei abgeschlossenen EÜR-Monate; null ohne Daten. */
export function euerQuoten(euer: EuerMonat[], now: Date | null): QuotenFacts | null {
  const done = abgeschlossen(euer, now);
  if (!done.length) return null;
  const we = last3(done);
  const ohne = last3(done.filter((e) => !istAngebotsmonat(e.jahr, e.monat)));
  return { weMonate: names(we), weQuote: quote(we, "wareneinkauf"), zMonate: ohne.length ? names(ohne) : null, zQuote: ohne.length ? quote(ohne, "gebuehren") : null };
}

export interface EinkaufSchnitt {
  /** Ø Wareneinkauf (Zeile 27) je Monat. */
  proMonat: number;
  /** z. B. „Jan–Nov 2026“. */
  label: string;
}

/** Ø Wareneinkauf je Monat laut EÜR im jüngsten EÜR-Jahr, bis zum letzten abgeschlossenen Monat. Ersetzt den festen Planwert 782 €. */
export function euerEinkaufSchnitt(euer: EuerMonat[], now: Date | null): EinkaufSchnitt | null {
  const done = abgeschlossen(euer, now);
  if (!done.length) return null;
  const jahr = done[done.length - 1].jahr;
  const rows = done.filter((e) => e.jahr === jahr);
  return { proMonat: sum(rows.map((e) => e.wareneinkauf)) / rows.length, label: `${MONTHS[rows[0].monat]}–${MONTHS[rows[rows.length - 1].monat]} ${jahr}` };
}
