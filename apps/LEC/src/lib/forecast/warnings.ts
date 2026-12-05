import { DATA_NOTES } from "./defaults";
import { eur0, MONTHS, pct1, signed } from "./format";
import { budgetRows, totals, type BudgetYear, type Model, type Settings, type Year } from "./model";

export type Severity = "crit" | "warn" | "info" | "ok";
export interface Warning {
  id: string;
  sev: Severity;
  title: string;
  detail: string;
  chips: string[];
}

const dec1 = (n: number): string => signed(n, (v) => v.toFixed(1).replace(".", ","));
const ORDER: Record<Severity, number> = { crit: 0, warn: 1, info: 2, ok: 3 };

/**
 * Warnungen: Ist gegen Budget und Vorjahr, Ziele, Einmaleffekte und Datenqualität. Reine Funktion über das Modell.
 * `vorlaeufig` / `abgeleitet` sind die Monate mit diesem Status (Datenqualität).
 */
export function buildWarnings(model: Model, budget: BudgetYear, s: Settings, quality: { vorlaeufig: string[]; abgeleitet: string[] }): Warning[] {
  const w: Warning[] = [];
  const cur = model.rows[2026];
  const ist = cur.filter((r) => r.ist);
  const pi = model.py[2026].slice(0, ist.length);
  const bud = budgetRows(budget);

  const neg = ist.filter((r) => r.E < 0).map((r) => MONTHS[r.m]);
  const pneg = pi.filter((r) => r.E < 0).length;
  w.push({
    id: "minus",
    sev: neg.length >= 3 ? "warn" : neg.length ? "info" : "ok",
    title: `${neg.length} von ${ist.length} Ist-Monaten im Minus`,
    detail: neg.length ? `Betroffen: ${neg.join(", ")}. Ziel: jeder Monat im Plus. Nebenkosten-Quartale und Display-Käufe drücken einzelne Monate.` : "Alle Ist-Monate im Plus.",
    chips: [`Ist ${neg.length}`, `Vorjahr ${pneg}`, "Budget 0"],
  });

  const last = ist.slice(-3).map((r) => ({ m: MONTHS[r.m], q: r.U ? (r.WE / r.U) * 100 : 0 }));
  const bq = totals(bud).weq;
  const over = last.filter((x) => x.q > bq + 5);
  w.push({
    id: "we-quote-monat",
    sev: over.length ? "warn" : "ok",
    title: over.length ? `Wareneinkauf-Quote über Budget: ${over.map((x) => `${x.m} ${pct1(x.q)}`).join(", ")}` : "Wareneinkauf-Quote der letzten 3 Monate im Rahmen",
    detail: `Budget ${pct1(bq)}. Letzte Ist-Monate: ${last.map((x) => `${x.m} ${pct1(x.q)}`).join(" · ")}.`,
    chips: [`Budget ${pct1(bq)}`],
  });

  const tI = totals(ist);
  const tB = totals(bud.slice(0, ist.length));
  const tP = totals(pi);
  const dv = tB.U ? ((tI.U - tB.U) / tB.U) * 100 : 0;
  w.push({
    id: "umsatz-ytd",
    sev: dv < -5 ? "crit" : dv < -2 ? "warn" : "ok",
    title: `Umsatz bis Ende ${MONTHS[ist.length - 1] ?? "–"}: ${dec1(dv)} % gegen Budget`,
    detail: `Gegen das Vorjahr ${dec1(tP.U ? ((tI.U - tP.U) / tP.U) * 100 : 0)} %.`,
    chips: [`Ist ${eur0(tI.U)}`, `Budget ${eur0(tB.U)}`, `Vorjahr ${eur0(tP.U)}`],
  });

  const fc = totals(cur).U;
  const luft = fc - s.ziel26;
  const restU = fc - tI.U;
  w.push({
    id: "schwelle",
    sev: luft < 0 ? "crit" : luft < 500 ? "warn" : "ok",
    title: luft < 0 ? `Umsatz 2026 unter dem Ziel von ${eur0(s.ziel26)} (${signed(luft, eur0)})` : `Umsatz 2026 über ${eur0(s.ziel26)} nur mit ${eur0(luft)} Luft`,
    detail: `Gewollt: Regelbesteuerung ab 2027. Dafür müssen die Forecast-Monate mindestens ${eur0(Math.max(0, s.ziel26 - tI.U))} bringen (Forecast ${eur0(restU)}).`,
    chips: [`Forecast ${eur0(fc)}`, `Ziel ${eur0(s.ziel26)}`],
  });

  for (const y of [2027, 2028] as Year[]) {
    const t = totals(model.rows[y]).U;
    const z = y === 2027 ? s.ziel27 : s.ziel28;
    const prev = totals(model.rows[(y - 1) as Year]).U;
    w.push({
      id: `ziel-${y}`,
      sev: t < z * 0.98 ? "warn" : "ok",
      title: t < z * 0.98 ? `Forecast ${y} liegt ${eur0(z - t)} unter dem Ziel` : `Forecast ${y} erreicht das Ziel`,
      detail: `Nötiges Wachstum ${pct1(prev ? (z / prev - 1) * 100 : 0)} gegen ${y - 1}. Eingestellt: ${pct1(y === 2027 ? s.g27 : s.g28)}.`,
      chips: [`Forecast ${eur0(t)}`, `Ziel ${eur0(z)}`],
    });
  }

  const wy = tI.U ? (tI.WE / tI.U) * 100 : 0;
  const wp = tP.U ? (tP.WE / tP.U) * 100 : 0;
  const h2 = ist.slice(5);
  const h2u = h2.reduce((a, r) => a + r.U, 0);
  const h2q = h2u ? (h2.reduce((a, r) => a + r.WE, 0) / h2u) * 100 : 0;
  w.push({
    id: "we-quote-jahr",
    sev: wy > wp + 1 ? "warn" : "ok",
    title: `Wareneinkauf-Quote 2026 bis jetzt: ${pct1(wy)}`,
    detail: `Vorjahr ${pct1(wp)}. Seit Juni liegt sie bei ${pct1(h2q)}, die ersten Monate drücken den Schnitt.`,
    chips: [`Ist ${pct1(wy)}`, `Vorjahr ${pct1(wp)}`],
  });

  w.push({ id: "einmal", sev: "info", title: "Einmaleffekte beim Vorjahresvergleich", detail: DATA_NOTES.einmal, chips: ["bereinigen"] });
  w.push({ id: "nk-q4", sev: "warn", title: "Nebenkosten Q4 2026 noch nicht gebucht", detail: DATA_NOTES.nebenkostenQ4, chips: ["Dezember ca. −350 €"] });
  w.push({ id: "luecke", sev: "warn", title: "Lücke EÜR gegen eBay-Tabelle", detail: DATA_NOTES.luecke, chips: ["Abgleich je Monat"] });
  if (quality.vorlaeufig.length) w.push({ id: "vorlaeufig", sev: "info", title: `Vorläufig: ${quality.vorlaeufig.join(", ")}`, detail: "Einnahmen = Auszahlungen + eBay-Kosten. Die echten Zahlen aus Lexoffice ersetzen sie (Monat bearbeiten).", chips: ["bis die EÜR steht"] });
  if (quality.abgeleitet.length) w.push({ id: "abgeleitet", sev: "info", title: `Abgeleitet: ${quality.abgeleitet.join(", ")}`, detail: "Aus den Jahressummen berechnet, nicht aus der EÜR des Monats.", chips: ["Vorjahr"] });

  return w.sort((a, b) => ORDER[a.sev] - ORDER[b.sev]);
}
