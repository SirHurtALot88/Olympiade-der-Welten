import type { MonthDay } from "@/lib/orders/overview";
import { eur } from "@/lib/orders/view";

const W = 560;
const H = 170;
const L = 38;
const R = 8;
const T = 10;
const B = 22;

/** Monatsverlauf (Desktop): Umsatz je Tag als Balken, kalk. Gewinn als Linie, Plan-Umsatz je Tag gestrichelt. */
export function MonthChart({ days, planPerDay }: { days: MonthDay[]; planPerDay: number | null }) {
  const past = days.filter((d) => !d.future);
  const vals = [...past.map((d) => d.revenue), ...past.map((d) => d.gewinn ?? 0), planPerDay ?? 0];
  const max = niceCeil(Math.max(10, ...vals));
  const min = Math.min(0, ...past.map((d) => d.gewinn ?? 0));
  const lo = min < 0 ? -niceCeil(-min) : 0;
  const y = (v: number) => T + ((max - v) / (max - lo)) * (H - T - B);
  const step = (W - L - R) / days.length;
  const bw = Math.max(3, step * 0.62);
  const x = (i: number) => L + i * step + (step - bw) / 2;
  const cx = (i: number) => L + i * step + step / 2;
  // Negative Achse nur beschriften, wenn sie nicht mit der Null zusammenfällt.
  const ticks = [...(lo < 0 && -lo > 0.15 * (max - lo) ? [lo] : []), 0, max / 2, max];
  const line = past.map((d, i) => (d.gewinn !== null ? `${cx(i).toFixed(1)},${y(d.gewinn).toFixed(1)}` : null));
  const segments: string[][] = [[]];
  for (const p of line) {
    if (p === null) segments.push([]);
    else segments[segments.length - 1].push(p);
  }
  const label = new Set([1, 5, 10, 15, 20, 25, days.length]);
  return (
    <svg className="bst-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Umsatz und kalkulatorischer Gewinn je Tag in diesem Monat">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? "bc-zero" : "bc-grid"} />
          <text x={L - 6} y={y(v) + 3.5} textAnchor="end" className="bc-ax">{Math.round(v)}</text>
        </g>
      ))}
      {days.map((d, i) => {
        const top = y(Math.max(0, d.revenue));
        const h = Math.max(d.future ? 3 : d.revenue > 0 ? 1.5 : 0, y(0) - top);
        return (
          <g key={d.key}>
            <title>{d.future ? `${d.day}.: noch offen` : `${d.day}.: Umsatz ${eur(d.revenue)}, DB II ${d.profit !== null ? eur(d.profit) : "offen"}, kalk. Gewinn ${d.gewinn !== null ? eur(d.gewinn) : "offen"}`}</title>
            <rect x={x(i)} y={d.future ? y(0) - 3 : y(0) - h} width={bw} height={h} rx={1.5} className={d.future ? "bc-fut" : "bc-bar"} />
            <rect x={L + i * step} y={T} width={step} height={H - T - B} fill="transparent" />
            {label.has(d.day) && <text x={cx(i)} y={H - 6} textAnchor="middle" className="bc-ax">{d.day}.</text>}
          </g>
        );
      })}
      {planPerDay !== null && planPerDay > 0 && <line x1={L} x2={W - R} y1={y(planPerDay)} y2={y(planPerDay)} className="bc-plan" />}
      {segments.filter((s) => s.length > 1).map((s, i) => <polyline key={i} points={s.join(" ")} className="bc-gew" />)}
      {segments.filter((s) => s.length === 1).map((s, i) => { const [a, b] = s[0].split(","); return <circle key={i} cx={a} cy={b} r={2.2} className="bc-gew-dot" />; })}
    </svg>
  );
}

function niceCeil(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
