import { AMPEL_GRENZEN, type QuotenFacts } from "../forecast/ampel";
import { purchaseTone, type MonthPlan } from "../orders/plan";

/**
 * Leitplanken als Bullet-Graph-Daten (COCKPIT_V2_KONZEPT §5), neu aus der EÜR und dem Forecast-Monatsplan (Controlling-Ampel, FORECAST_CONTROLLING_02_12.md §6).
 * Die alten Planwerte vom 13.10. (Arbeitsgrenze, Gewinnkorridor, Warenbudget 980 €) sind weg: sie widersprachen dem Forecast, der 2026 über 25.000 € WILL.
 * Umsatz gegen die Grenze und das Jahresergebnis zeigt der Forecast, nicht das Cockpit.
 */
export type BandTone = "neutral" | "good" | "warn" | "crit";

export interface BulletBand {
  from: number;
  to: number;
  tone: BandTone;
  label: string;
}

export interface BulletMarker {
  value: number;
  label: string;
}

export interface BulletGuardrail {
  key: "wareneinkauf" | "gebuehren" | "einkaufMonat";
  title: string;
  /** Ist-Wert; null = keine Datenbasis (leerer Zustand). */
  value: number | null;
  unit: "€" | "%";
  /** Achsen-Maximum (>= groesste Marke/Band). */
  axisMax: number;
  axisMin: number;
  bands: BulletBand[];
  markers: BulletMarker[];
  /** Status des Ist-Werts, ausgewertet gegen die Baender. */
  tone: BandTone;
  /** Eine Zeile Klartext zur Datenbasis -- IMMER sichtbar. */
  basisHinweis: string;
  /** Leerer Zustand, wenn value === null. */
  emptyHinweis?: string;
}

export interface ControllingFacts {
  quoten: QuotenFacts | null;
  /** Einkauf des laufenden Monats laut Purchase-Tabelle und der Monatsplan des Forecasts; null ohne Plan. */
  einkaufMonat: { spent: number; plan: MonthPlan | null; recordCount: number } | null;
}

export const NO_CONTROLLING: ControllingFacts = { quoten: null, einkaufMonat: null };

function toneFor(value: number, bands: BulletBand[]): BandTone {
  const hit = bands.find((b) => value >= b.from && value < b.to) ?? bands[bands.length - 1];
  return hit?.tone ?? "neutral";
}

function quoteBullet(key: "wareneinkauf" | "gebuehren", title: string, value: number | null, monate: string | null, g: { gruen: number; gelb: number }, hinweis: string): BulletGuardrail {
  const bands: BulletBand[] = [
    { from: 0, to: g.gruen, tone: "good", label: `bis ${g.gruen} %` },
    { from: g.gruen, to: g.gelb, tone: "warn", label: `${g.gruen} bis ${g.gelb} %` },
    { from: g.gelb, to: Number.POSITIVE_INFINITY, tone: "crit", label: `über ${g.gelb} %` },
  ];
  return {
    key,
    title,
    value,
    unit: "%",
    axisMin: 0,
    axisMax: Math.max(50, (value ?? 0) * 1.1),
    bands,
    markers: [
      { value: g.gruen, label: "Grün bis" },
      { value: g.gelb, label: "Gelb bis" },
    ],
    tone: value === null ? "neutral" : toneFor(value, bands),
    basisHinweis: monate === null || value === null ? hinweis : `${monate} zusammen (EÜR, rollierend drei Monate). ${hinweis}`,
    emptyHinweis: "Keine abgeschlossenen EÜR-Monate.",
  };
}

export function buildGuardrails(facts: ControllingFacts): BulletGuardrail[] {
  const q = facts.quoten;
  const out: BulletGuardrail[] = [
    quoteBullet("wareneinkauf", "Wareneinkauf-Quote", q?.weQuote ?? null, q?.weMonate ?? null, AMPEL_GRENZEN.wareneinkauf, "Gelb heißt prüfen: Einkaufspreise und -quellen, Rot: Gegenmaßnahme beschließen."),
    quoteBullet("gebuehren", "Gebühren-Quote", q?.zQuote ?? null, q?.zMonate ?? null, AMPEL_GRENZEN.gebuehren, "Gebühren und Übrige (Zeile 60 der EÜR) in Prozent vom Umsatz. Ohne die Angebotsmonate Dezember bis März, in denen die eBay-Aktion die Quote senkt."),
  ];

  const e = facts.einkaufMonat;
  const plan = e?.plan ?? null;
  const toDate = plan ? plan.purchase * plan.share : null;
  const spent = e && e.recordCount > 0 ? e.spent : null;
  const bands: BulletBand[] = toDate
    ? [
        { from: 0, to: toDate * 0.9, tone: "good", label: "im Plan" },
        { from: toDate * 0.9, to: toDate * 1.1, tone: "warn", label: "am Plan" },
        { from: toDate * 1.1, to: Number.POSITIVE_INFINITY, tone: "crit", label: "über Plan" },
      ]
    : [];
  out.push({
    key: "einkaufMonat",
    title: "Einkauf laufender Monat gegen Plan",
    value: spent,
    unit: "€",
    axisMin: 0,
    axisMax: Math.max(plan?.purchase ?? 0, (spent ?? 0) * 1.1, 1) * 1.1,
    bands,
    markers: plan && toDate !== null ? [{ value: toDate, label: `Plan bis Tag ${plan.day}` }, { value: plan.purchase, label: "Plan Monat" }] : [],
    tone: spent === null || toDate === null ? "neutral" : purchaseTone(spent, toDate),
    basisHinweis: plan
      ? `Einkäufe laut LEC (Billbee-Abgleich, erst seit 21.11.2026 erfasst) gegen den Wareneinkauf des ${plan.source === "budget" ? "Budgets" : "Forecast-Monatsplans"}, anteilig bis heute.`
      : "Kein Monatsplan im Forecast für diesen Monat.",
    emptyHinweis: "Noch keine Einkäufe erfasst.",
  });
  return out;
}
