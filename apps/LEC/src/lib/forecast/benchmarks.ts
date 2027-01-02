import { eur0, MONTHS, pct1, signed } from "./format";
import type { Adjustment, Model, Row, Settings, Year } from "./model";

/**
 * Vergleichswerte zu den Hebeln (Chris, 01.12.2026: „mir fehlen die Benchmarks bei Wareneinkauf-Quote und Gebühren im Vergleich zum Vorjahr,
 * damit ich besser einschätzen kann, ob das möglich ist“). Zu jedem Hebel kommen Referenzen aus der echten EÜR (Vorjahr, 2026 bis jetzt,
 * letzte zwölf Monate) und eine Einschätzung: vorsichtig, machbar oder ambitioniert.
 */
export interface Ref {
  label: string;
  text: string;
}
export type Verdict = "vorsichtig" | "machbar" | "ambitioniert";
export interface LeverBench {
  refs: Ref[];
  verdict: Verdict | null;
  /** Ein Satz zur Einschätzung. */
  note: string;
}

/** Umsatz der Vorjahre laut EÜR (docs/enterich-cards/STEUER_UND_UMSATZGRENZE.md). 2025 und 2026 kommen aus den Monatsdaten. */
export const HIST_UMSATZ: Record<number, number> = { 2023: 19849.34, 2024: 24707.5 };

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const quote = (rows: Row[], k: "WE" | "Z"): number => {
  const u = sum(rows.map((r) => r.U));
  return u ? (sum(rows.map((r) => r[k])) / u) * 100 : 0;
};
const sumU = (rows: Row[]) => sum(rows.map((r) => r.U));
const growth = (a: number, b: number) => (b ? (a / b - 1) * 100 : 0);

type QuotaKey = "qWE26" | "qWE27" | "qWE28" | "qZ26" | "qZ27" | "qZ28";
const QUOTA: Record<QuotaKey, "WE" | "Z"> = { qWE26: "WE", qWE27: "WE", qWE28: "WE", qZ26: "Z", qZ27: "Z", qZ28: "Z" };

/** Display-Käufe des Jahres aus dem Set-Kalender (Anpassungen mit tag "display", Chris 02.01.2027) in Prozent vom Jahresumsatz. */
export function displayAnteil(model: Model, adj: Adjustment[], year: Year): number {
  const u = sumU(model.rows[year]);
  if (!u) return 0;
  const d = adj.filter((a) => a.on && a.tag === "display" && a.t === "Wareneinkauf" && a.mode === "abs" && a.from.startsWith(`${year}-`)).reduce((x, a) => x + a.v, 0);
  return (d / u) * 100;
}

export function leverBench(model: Model, s: Settings, key: keyof Settings, year: Year, adj: Adjustment[] = []): LeverBench | null {
  const ist = model.rows[2026].filter((r) => r.ist);
  const last6 = ist.slice(-6);
  const py25 = model.py[2026];
  // Für die Quoten gilt ein Jahresfenster (Dezember 2025 bis jetzt): der August (Rechnungen zu spät gebucht) und der November (nachgebucht) gleichen sich darin aus.
  const last12 = [py25[11], ...ist].slice(-12);
  if (!ist.length) return null;

  if (key in QUOTA) {
    const k = QUOTA[key as QuotaKey];
    const refs: { label: string; v: number }[] = [];
    if (year === 2026) refs.push({ label: "Dezember 2025", v: quote([py25[11]], k) });
    refs.push({ label: "2025", v: quote(py25, k) }, { label: "2026 bis jetzt", v: quote(ist, k) }, { label: "letzte 12 Monate", v: quote(last12, k) });
    // Stehen die Displays als eigene Anpassungen drin, ist die Quote nur der Rest: verglichen wird Quote plus Displays.
    const disp = k === "WE" ? displayAnteil(model, adj, year) : 0;
    const v = s[key] + disp;
    const mid = (quote(ist, k) + quote(last12, k)) / 2;
    const diff = v - mid;
    const verdict: Verdict = diff < -2.5 ? "ambitioniert" : diff <= 0.5 ? "machbar" : "vorsichtig";
    const l6 = quote(last12, k);
    const what = k === "WE" ? "Wareneinkauf" : "Gebühren und Übrige";
    const vorne = disp > 0 ? `${what} ${pct1(s[key])} plus Displays ${pct1(disp)} = ${pct1(v)}` : `${what} ${pct1(v)}`;
    const note = `${vorne}: ${Math.abs(v - l6).toFixed(1).replace(".", ",")} Pkt ${v <= l6 ? "unter" : "über"} den letzten 12 Monaten (${pct1(l6)}), ${Math.abs(v - quote(ist, k)).toFixed(1).replace(".", ",")} Pkt ${v <= quote(ist, k) ? "unter" : "über"} dem Schnitt 2026 (${pct1(quote(ist, k))}).`;
    return { refs: refs.map((r) => ({ label: r.label, text: pct1(r.v) })), verdict, note };
  }

  if (key === "g27" || key === "g28") {
    const py11 = sumU(py25.slice(0, ist.length));
    const g26 = growth(sumU(ist), py11);
    const g25 = growth(sumU(py25), HIST_UMSATZ[2024]);
    const g24 = growth(HIST_UMSATZ[2024], HIST_UMSATZ[2023]);
    const refs: { label: string; v: number }[] = [
      { label: `2026 gegen 2025 (bis ${MONTHS[ist.length - 1]})`, v: g26 },
      { label: "2025 gegen 2024", v: g25 },
      { label: "2024 gegen 2023", v: g24 },
    ];
    let run: number | null = null;
    if (key === "g27") {
      const total26 = sumU(model.rows[2026]);
      run = growth((sumU(last6) / last6.length) * 12, total26);
      refs.push({ label: "Lauf letzte 6 Monate", v: run });
    }
    const v = s[key];
    const top = Math.max(g26, g25, run ?? -100);
    const verdict: Verdict = v > top + 3 ? "ambitioniert" : v >= top - 3 ? "machbar" : "vorsichtig";
    const note =
      key === "g27"
        ? `${pct1(v)} Wachstum: 2026 lag gegen 2025 bei ${signed(g26, (x) => pct1(x))}; der Lauf der letzten 6 Monate (Ø ${eur0(sumU(last6) / last6.length)} je Monat) wäre ${signed(run ?? 0, (x) => pct1(x))} gegen 2026.`
        : `${pct1(v)} Wachstum: 2026 gegen 2025 ${signed(g26, (x) => pct1(x))}, 2025 gegen 2024 ${signed(g25, (x) => pct1(x))}.`;
    return { refs: refs.map((r) => ({ label: r.label, text: signed(r.v, (x) => pct1(x)) })), verdict, note };
  }

  if (key === "u26") {
    const avg = sumU(ist) / ist.length;
    const avg6 = sumU(last6) / last6.length;
    const refs = [
      { label: "Dezember 2025", v: py25[11].U },
      { label: "Ø Monat 2026", v: avg },
      { label: "Ø letzte 6 Monate", v: avg6 },
    ];
    const v = s.u26;
    const hi = Math.max(...refs.map((r) => r.v));
    const lo = Math.min(...refs.map((r) => r.v));
    const verdict: Verdict = v > hi * 1.08 ? "ambitioniert" : v >= lo * 0.9 ? "machbar" : "vorsichtig";
    return { refs: refs.map((r) => ({ label: r.label, text: eur0(r.v) })), verdict, note: `${eur0(v)} je Forecast-Monat gegen Ø ${eur0(avg6)} der letzten 6 Monate.` };
  }
  return null;
}
