"use client";

import type { MonatsWert } from "@/lib/verkaeufe/auswertung";

const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const W = 640;
const H = 210;
const L = 46;
const R = 8;
const T = 10;
const B = 24;
const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
const kurz = (m: string) => `${MONATE[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;

function decke(v: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)));
  const f = v / p;
  return ([1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8].find((s) => f <= s) ?? 10) * p;
}

function Achse({ lo, max, y, format }: { lo: number; max: number; y: (v: number) => number; format: (v: number) => string }) {
  const ticks = [...(lo < 0 ? [lo] : []), 0, max / 2, max];
  return (
    <>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? "vk-null" : "vk-gitter"} />
          <text x={L - 6} y={y(v) + 3.5} textAnchor="end" className="vk-ax">{format(v)}</text>
        </g>
      ))}
    </>
  );
}

/** Umsatz je Monat (Balken) mit „Umsatz nach Kosten“ (Balken davor) und Gewinn als Linie. */
export function VerlaufDiagramm({ werte }: { werte: MonatsWert[] }) {
  const d = werte.slice(-24);
  if (!d.length) return null;
  const max = decke(Math.max(...d.map((w) => w.umsatz), ...d.map((w) => w.gewinn)));
  const lo = Math.min(0, ...d.map((w) => w.gewinn)) < 0 ? -decke(-Math.min(...d.map((w) => w.gewinn))) : 0;
  const y = (v: number) => T + ((max - v) / (max - lo)) * (H - T - B);
  const step = (W - L - R) / d.length;
  const x = (i: number) => L + i * step;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Umsatz, Umsatz nach Kosten und Gewinn je Monat">
      <Achse lo={lo} max={max} y={y} format={eur} />
      {d.map((w, i) => (
        <g key={w.monat}>
          <title>{`${kurz(w.monat)}: Umsatz ${eur(w.umsatz)}, nach Kosten ${eur(w.netto)}, Gewinn ${eur(w.gewinn)}`}</title>
          <rect x={x(i) + step * 0.14} y={y(Math.max(0, w.umsatz))} width={step * 0.72} height={Math.max(0, y(0) - y(Math.max(0, w.umsatz)))} rx={2} className="vk-umsatz" />
          <rect x={x(i) + step * 0.28} y={y(Math.max(0, w.netto))} width={step * 0.44} height={Math.max(0, y(0) - y(Math.max(0, w.netto)))} rx={2} className="vk-netto" />
          <rect x={x(i)} y={T} width={step} height={H - T - B} fill="transparent" />
          {(i % 3 === (d.length - 1) % 3) && <text x={x(i) + step / 2} y={H - 8} textAnchor="middle" className="vk-ax">{kurz(w.monat)}</text>}
        </g>
      ))}
      <polyline className="vk-gewinn" points={d.map((w, i) => `${(x(i) + step / 2).toFixed(1)},${y(w.gewinn).toFixed(1)}`).join(" ")} />
    </svg>
  );
}

/** Umsatz je Kalendermonat, die letzten drei Jahre nebeneinander. */
export function JahresVergleich({ werte }: { werte: MonatsWert[] }) {
  const jahre = [...new Set(werte.map((w) => w.monat.slice(0, 4)))].slice(-3);
  if (!jahre.length) return null;
  const wert = (j: string, m: number) => werte.find((w) => w.monat === `${j}-${String(m + 1).padStart(2, "0")}`)?.umsatz ?? null;
  const max = decke(Math.max(...werte.filter((w) => jahre.includes(w.monat.slice(0, 4))).map((w) => w.umsatz)));
  const y = (v: number) => T + ((max - v) / max) * (H - T - B);
  const step = (W - L - R) / 12;
  const bw = (step * 0.8) / jahre.length;
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Umsatz je Monat im Jahresvergleich">
        <Achse lo={0} max={max} y={y} format={eur} />
        {MONATE.map((name, m) => (
          <g key={name}>
            <title>{`${name}: ${jahre.map((j) => `${j} ${wert(j, m) === null ? "–" : eur(wert(j, m) as number)}`).join(", ")}`}</title>
            {jahre.map((j, k) => {
              const v = wert(j, m);
              return v === null ? null : <rect key={j} x={L + m * step + step * 0.1 + k * bw} y={y(v)} width={bw - 1} height={y(0) - y(v)} className={`vk-jahr${k + (3 - jahre.length)}`} />;
            })}
            <rect x={L + m * step} y={T} width={step} height={H - T - B} fill="transparent" />
            <text x={L + m * step + step / 2} y={H - 8} textAnchor="middle" className="vk-ax">{name}</text>
          </g>
        ))}
      </svg>
      <div className="vk-legende">{jahre.map((j, k) => <span key={j}><i className={`vk-jahr${k + (3 - jahre.length)}`} />{j}</span>)}</div>
    </>
  );
}

/** Material-Quote: Einkauf Cardmarket geteilt durch Umsatz, je Monat. */
export function MaterialQuote({ werte }: { werte: MonatsWert[] }) {
  const d = werte.slice(-24).filter((w) => w.umsatz > 0);
  if (d.length < 2) return null;
  const q = d.map((w) => w.einkauf / w.umsatz);
  const max = Math.max(0.5, Math.ceil(Math.max(...q) * 10) / 10);
  const y = (v: number) => T + ((max - v) / max) * (H - T - B);
  const step = (W - L - R) / d.length;
  const cx = (i: number) => L + i * step + step / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Einkauf in Prozent vom Umsatz je Monat">
      <Achse lo={0} max={max} y={y} format={(v) => `${Math.round(v * 100)} %`} />
      <polyline className="vk-quote" points={q.map((v, i) => `${cx(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} />
      {d.map((w, i) => (
        <g key={w.monat}>
          <title>{`${kurz(w.monat)}: Einkauf ${eur(w.einkauf)} = ${Math.round(q[i] * 100)} % vom Umsatz`}</title>
          <circle cx={cx(i)} cy={y(q[i])} r={2.8} className="vk-punkt" />
          <rect x={L + i * step} y={T} width={step} height={H - T - B} fill="transparent" />
          {(i % 3 === (d.length - 1) % 3) && <text x={cx(i)} y={H - 8} textAnchor="middle" className="vk-ax">{kurz(w.monat)}</text>}
        </g>
      ))}
    </svg>
  );
}
