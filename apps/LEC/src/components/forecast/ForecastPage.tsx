"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_ADJUSTMENTS, DEFAULT_SETTINGS } from "@/lib/forecast/defaults";
import { eur0, MONTHS, pct1, signed } from "@/lib/forecast/format";
import { POSTEN, YEARS, adjustmentEffect, budgetRows, buildModel, defaultBudget, freezeBudget, metricValue, totals, type Adjustment, type BudgetYear, type Metric, type Row, type Settings, type Year } from "@/lib/forecast/model";
import type { ForecastData } from "@/lib/forecast/store";
import { buildWarnings } from "@/lib/forecast/warnings";

const sgn1 = (n: number) => signed(n, (v) => v.toFixed(1).replace(".", ","));
const cls = (n: number) => (n > 0.0001 ? "pos" : n < -0.0001 ? "neg" : "");
const METRICS: [Metric, string][] = [
  ["U", "Umsatz"],
  ["E", "Ergebnis"],
  ["M", "Marge"],
  ["Q", "Waren-Quote"],
];

type SliderDef = { group: string } | { key: keyof Settings; label: string; min: number; max: number; step: number; fmt: (n: number) => string; hint?: string };
const SLIDERS: SliderDef[] = [
  { group: "Forecast-Monate 2026" },
  { key: "u26", label: "Umsatz je Forecast-Monat", min: 1000, max: 3500, step: 50, fmt: eur0, hint: "Dezember: Chris hofft auf 2.000 €, Vorjahr 1.634 €" },
  { key: "qWE26", label: "Wareneinkauf", min: 10, max: 45, step: 0.5, fmt: pct1, hint: "Dezember ohne Pack, ca. 400 €" },
  { key: "qZ26", label: "Gebühren und Übrige", min: 20, max: 40, step: 0.5, fmt: pct1, hint: "Januar bis November Ist: 34 %" },
  { group: "2027" },
  { key: "g27", label: "Umsatzwachstum 2027", min: 0, max: 20, step: 0.1, fmt: pct1 },
  { key: "qWE27", label: "Wareneinkauf-Quote 2027", min: 30, max: 45, step: 0.5, fmt: pct1, hint: "Juni bis November 2026: 33 %" },
  { key: "qZ27", label: "Gebühren und Übrige 2027", min: 30, max: 38, step: 0.5, fmt: pct1, hint: "Januar bis November 2026: 34 %" },
  { key: "ust27", label: "Umsatzsteuer-Quote 2027", min: 0, max: 10, step: 0.1, fmt: pct1, hint: "von Umsatz minus Gebühren" },
  { group: "2028" },
  { key: "g28", label: "Umsatzwachstum 2028", min: 0, max: 20, step: 0.1, fmt: pct1 },
  { key: "qWE28", label: "Wareneinkauf-Quote 2028", min: 30, max: 45, step: 0.5, fmt: pct1, hint: "Ziel Marge 31 %" },
  { key: "qZ28", label: "Gebühren und Übrige 2028", min: 30, max: 38, step: 0.5, fmt: pct1 },
  { key: "ust28", label: "Umsatzsteuer-Quote 2028", min: 0, max: 10, step: 0.1, fmt: pct1 },
  { group: "Kosten" },
  { key: "auf", label: "Nebenkosten-Aufschlag je Jahr", min: 0, max: 400, step: 10, fmt: eur0, hint: "Annahme, mit dem Haushaltsbudget abgleichen" },
  { key: "aktion", label: "eBay-Aktion: Ersparnis je Monat", min: 0, max: 300, step: 5, fmt: eur0, hint: "Dezember bis März" },
  { key: "aktionM", label: "Aktionsmonate in 2027", min: 0, max: 6, step: 1, fmt: (n) => `${n} Mon.`, hint: "Januar bis März" },
];

function delta(label: string, now: number, ref: number, higherGood: boolean) {
  const d = ref ? ((now - ref) / Math.abs(ref)) * 100 : 0;
  const good = higherGood ? d >= 0 : d <= 0;
  return <span className={`pill ${Math.abs(d) < 1 ? "" : good ? "p-good" : "p-crit"}`}>{label} {sgn1(d)} %</span>;
}
function dpp(label: string, now: number, ref: number, higherGood: boolean) {
  const d = now - ref;
  const good = higherGood ? d >= 0 : d <= 0;
  return <span className={`pill ${Math.abs(d) < 0.3 ? "" : good ? "p-good" : "p-crit"}`}>{label} {sgn1(d)} Pkt</span>;
}

function Chart({ cur, py, plan, metric, year }: { cur: Row[]; py: Row[]; plan: Row[] | null; metric: Metric; year: Year }) {
  const W = 900, H = 300, pl = 58, pr = 14, pt = 16, pb = 30;
  const iw = W - pl - pr, ih = H - pt - pb;
  const f = metric === "U" || metric === "E" ? eur0 : pct1;
  const vals = [...cur, ...py, ...(plan ?? [])].map((r) => metricValue(r, metric));
  let mx = Math.max(...vals, 1), mn = Math.min(0, ...vals);
  const raw = (mx - mn) / 5, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), nn = raw / mag;
  const step = (nn <= 1 ? 1 : nn <= 2 ? 2 : nn <= 5 ? 5 : 10) * mag;
  mx = Math.ceil(mx / step) * step;
  mn = Math.floor(mn / step) * step;
  const y = (v: number) => pt + ih - ((v - mn) / (mx - mn)) * ih;
  const x0 = (m: number) => pl + (iw / 12) * (m + 0.5);
  const bw = (iw / 12) * 0.46;
  const ticks: number[] = [];
  for (let v = mn; v <= mx + 1e-9; v += step) ticks.push(v);
  const line = (arr: Row[], col: string, dash: string) => (
    <g>
      <polyline fill="none" stroke={col} strokeWidth={2} strokeDasharray={dash} points={arr.map((r, m) => `${x0(m)},${y(metricValue(r, metric))}`).join(" ")} />
      {arr.map((r, m) => <circle key={m} cx={x0(m)} cy={y(metricValue(r, metric))} r={3} fill={col} />)}
    </g>
  );
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Monatsverlauf Ist, Forecast, Vorjahr und Budget">
        <defs>
          <pattern id="fc-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--accent-soft)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--accent)" strokeWidth={2} />
          </pattern>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={pl - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--faint)">{f(v)}</text>
          </g>
        ))}
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} stroke="var(--border)" />
        {cur.map((r, m) => {
          const v = metricValue(r, metric);
          return (
            <g key={m}>
              <rect x={x0(m) - bw / 2} y={Math.min(y(v), y(0))} width={bw} height={Math.max(Math.abs(y(v) - y(0)), 1)} rx={3} fill={r.ist ? "var(--accent)" : "url(#fc-hatch)"} stroke="var(--accent)" strokeWidth={r.ist ? 0 : 1.2} />
              <text x={x0(m)} y={H - 10} textAnchor="middle" fontSize={11} fill="var(--muted)">{MONTHS[m]}</text>
            </g>
          );
        })}
        {line(py, "var(--market)", "5 4")}
        {plan && line(plan, "var(--good)", "2 4")}
      </svg>
      <div className="legend">
        <span><i style={{ background: "var(--accent)" }} />Ist</span>
        <span><i style={{ background: "var(--accent-soft)", border: "1px solid var(--accent)" }} />Forecast</span>
        <span><i style={{ background: "var(--market)" }} />Vorjahr ({year - 1})</span>
        {plan && <span><i style={{ background: "var(--good)" }} />Budget</span>}
      </div>
    </>
  );
}

export function ForecastPage({ data }: { data: ForecastData }) {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings>(data.settings);
  const [adj, setAdj] = useState<Adjustment[]>(data.adjustments);
  const [budget, setBudget] = useState<BudgetYear | null>(data.budget);
  const [year, setYear] = useState<Year>(2026);
  const [metric, setMetric] = useState<Metric>("U");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [save, setSave] = useState<"" | "speichert" | "gespeichert" | "fehler">("");
  const first = useRef(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("lec-forecast-done");
      // Gemerkte Häkchen erst nach dem Laden lesen, sonst passt das Server-HTML nicht zum Browser.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setDone(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ohne Speicher: Häkchen gelten nur für diese Sitzung */
    }
  }, []);
  function toggleDone(id: string) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem("lec-forecast-done", JSON.stringify([...next]));
      } catch {
        /* siehe oben */
      }
      return next;
    });
  }

  // Stellschrauben und Anpassungen speichern, kurz nach der letzten Änderung.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSave("speichert");
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/forecast/szenario", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ settings, adjustments: adj }) });
        setSave(r.ok ? "gespeichert" : "fehler");
      } catch {
        setSave("fehler");
      }
    }, 700);
    return () => clearTimeout(t);
  }, [settings, adj]);

  const model = useMemo(() => buildModel(data.euer, settings, adj), [data.euer, settings, adj]);
  const bud = useMemo(() => budget ?? defaultBudget(model.py[2026], settings.ziel26, model.baseFix), [budget, model, settings.ziel26]);
  const plan = useMemo(() => budgetRows(bud), [bud]);
  const effect = useMemo(() => adjustmentEffect(data.euer, settings, adj), [data.euer, settings, adj]);
  const quality = useMemo(() => {
    const name = (e: { jahr: number; monat: number }) => `${MONTHS[e.monat]} ${e.jahr}`;
    return { vorlaeufig: data.euer.filter((e) => e.status === "vorlaeufig").map(name), abgeleitet: data.euer.filter((e) => e.status === "abgeleitet").map(name) };
  }, [data.euer]);
  const warns = useMemo(() => buildWarnings(model, bud, settings, quality), [model, bud, settings, quality]);

  const cur = model.rows[year];
  const pyc = model.py[year];
  const T = totals(cur);
  const P = totals(pyc);
  const PL = year === 2026 ? totals(plan) : null;
  const ziel = year === 2026 ? settings.ziel26 : year === 2027 ? settings.ziel27 : settings.ziel28;
  const open = warns.filter((w) => (w.sev === "crit" || w.sev === "warn") && !done.has(w.id)).length;

  const setNum = (k: keyof Settings, v: number) => setSettings((s) => ({ ...s, [k]: v }));
  const patchAdj = (i: number, p: Partial<Adjustment>) => setAdj((a) => a.map((x, n) => (n === i ? { ...x, ...p } : x)));

  async function post(url: string, body: unknown): Promise<boolean> {
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      return r.ok;
    } catch {
      return false;
    }
  }
  async function freeze() {
    const b = freezeBudget(model.rows[2026]);
    if (await post("/api/forecast/budget", { budget: b })) setBudget(b);
  }
  async function unfreeze() {
    if (await post("/api/forecast/budget", { budget: null })) setBudget(null);
  }
  function reset() {
    setSettings(DEFAULT_SETTINGS);
    setAdj(DEFAULT_ADJUSTMENTS.map((a) => ({ ...a })));
  }

  const hint = (r: Row): string => {
    const h: string[] = [];
    if (year === 2026) {
      if (r.m === 0) h.push("Nebenkosten Q1");
      if (r.m === 3) h.push("Nebenkosten Q2");
      if (r.m === 6) h.push("Miete");
      if (r.m === 9) h.push("Display");
      if (r.m === 10) h.push("vorläufig, Display-Erstattung");
      if (r.m === 11) h.push("Q4-Nebenkosten offen");
    }
    if (year === 2027 && r.m < settings.aktionM) h.push("eBay-Aktion");
    return h.join(" · ");
  };

  return (
    <div className="fc">
      <div className="fc-bar">
        <div className="seg" role="tablist" aria-label="Jahr">
          {YEARS.map((y) => <button key={y} type="button" className={y === year ? "on" : ""} onClick={() => setYear(y)}>{y}</button>)}
        </div>
        <div className="spacer" />
        <span className="savestate" aria-live="polite">{save === "speichert" ? "speichert …" : save === "gespeichert" ? "gespeichert" : save === "fehler" ? "Speichern fehlgeschlagen" : ""}</span>
        <button type="button" className="btn" onClick={reset}>Zurücksetzen</button>
        {budget && <button type="button" className="btn" onClick={unfreeze} title="Zurück zum Vorschlag (Ziel nach Vorjahresmuster).">Budget zurücksetzen</button>}
        <button type="button" className="btn pri" onClick={freeze} title="Friert den aktuellen Forecast 2026 als Budget ein, gegen das die Ist-Monate verglichen werden.">{budget ? "Budget neu festschreiben" : "Forecast 2026 als Budget festschreiben"}</button>
      </div>

      <section className="grid-kpi">
        <div className="card kpi"><div className="lab">Umsatz {year}</div><div className="val num">{eur0(T.U)}</div>
          <div className="chips">{delta("vs Vorjahr", T.U, P.U, true)}<span className={`pill ${T.U >= ziel ? "p-good" : "p-warn"}`}>Ziel {eur0(ziel)} · {signed(T.U - ziel, eur0)}</span></div></div>
        <div className="card kpi"><div className="lab">Ergebnis vor Umsatzsteuer</div><div className="val num">{eur0(T.E)}</div>
          <div className="chips">{delta("vs Vorjahr", T.E, P.E, true)}{PL ? delta("vs Budget", T.E, PL.E, true) : <span className="pill">{pct1(T.U ? (T.E / T.U) * 100 : 0)} vom Umsatz</span>}</div></div>
        <div className="card kpi"><div className="lab">Marge (Umsatz − Waren − Gebühren)</div><div className="val num">{pct1(T.mar)}</div>
          <div className="chips">{dpp("vs Vorjahr", T.mar, P.mar, true)}{PL ? dpp("vs Budget", T.mar, PL.mar, true) : <span className="pill">Ziel 2028: 31 %</span>}</div></div>
        <div className="card kpi"><div className="lab">Wareneinkauf-Quote</div><div className="val num">{pct1(T.weq)}</div>
          <div className="chips">{dpp("vs Vorjahr", T.weq, P.weq, false)}{PL && dpp("vs Budget", T.weq, PL.weq, false)}</div></div>
        <div className="card kpi"><div className="lab">Ergebnis nach Umsatzsteuer</div><div className="val num">{eur0(T.En)}</div>
          <div className="chips"><span className={`pill ${T.Zl > 0 ? "p-mkt" : ""}`}>Zahllast {eur0(T.Zl)}</span>{year === 2026 ? <span className="pill">Kleinunternehmer, keine USt</span> : <span className="pill">Rücklage ca. {eur0(T.Zl / 12)} im Monat</span>}</div></div>
      </section>

      <section className="row2">
        <div className="card">
          <h3>Monatsverlauf <span className="r"><span className="seg" style={{ boxShadow: "none" }}>{METRICS.map(([k, l]) => <button key={k} type="button" className={k === metric ? "on" : ""} onClick={() => setMetric(k)}>{l}</button>)}</span></span></h3>
          <div className="pad" style={{ paddingBottom: 4 }}><Chart cur={cur} py={pyc} plan={year === 2026 ? plan : null} metric={metric} year={year} /></div>
        </div>
        <div className="card wcard">
          <h3>Warnungen <span className="r">{open} offen</span></h3>
          <div className="warns">
            {warns.map((w) => (
              <div key={w.id} className={`w ${w.sev}${done.has(w.id) ? " done" : ""}`}>
                <b>{w.title}</b>
                <p>{w.detail}</p>
                <div className="chips">{w.chips.map((c) => <span key={c} className="pill">{c}</span>)}</div>
                {w.sev !== "ok" && <div className="acts"><button type="button" className="mini" onClick={() => toggleDone(w.id)}>{done.has(w.id) ? "Wieder öffnen" : "Abgeglichen"}</button></div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="row3">
        <div className="card">
          <h3>Stellschrauben <span className="r">der Forecast rechnet sofort neu</span></h3>
          <div className="pad">
            {SLIDERS.map((s, i) =>
              "group" in s ? (
                <div key={i} className="grp">{s.group}</div>
              ) : (
                <div key={s.key} className="sl">
                  <label htmlFor={`fc-${s.key}`}>{s.label}</label>
                  <input id={`fc-${s.key}`} type="range" min={s.min} max={s.max} step={s.step} value={settings[s.key]} onChange={(e) => setNum(s.key, Number(e.target.value))} />
                  <output>{s.fmt(settings[s.key])}</output>
                  {s.hint && <div className="hint">{s.hint}</div>}
                </div>
              )
            )}
          </div>
        </div>
        <div className="card adj">
          <h3>Anpassungen (Adjustments) <span className="r">absolut oder in Prozent, je Zeitraum</span></h3>
          <div className="pad">
            <div className="tablewrap">
              <table>
                <thead><tr><th>An</th><th>Treiber</th><th>Art</th><th className="r">Wert</th><th>von</th><th>bis</th><th>Notiz</th><th /></tr></thead>
                <tbody>
                  {adj.map((a, i) => (
                    <tr key={i} className={a.on ? "" : "off"}>
                      <td><input type="checkbox" checked={a.on} aria-label="aktiv" onChange={(e) => patchAdj(i, { on: e.target.checked })} /></td>
                      <td><select value={a.t} aria-label="Treiber" onChange={(e) => patchAdj(i, { t: e.target.value as Adjustment["t"] })}>{POSTEN.map((p) => <option key={p}>{p}</option>)}</select></td>
                      <td><select value={a.mode} aria-label="Art" onChange={(e) => patchAdj(i, { mode: e.target.value as Adjustment["mode"] })}><option value="abs">€ je Monat</option><option value="pct">Prozent</option></select></td>
                      <td className="r"><input type="number" step="1" value={a.v} aria-label="Wert" onChange={(e) => patchAdj(i, { v: Number(e.target.value) })} /></td>
                      <td><input type="month" value={a.from} aria-label="von" onChange={(e) => e.target.value && patchAdj(i, { from: e.target.value })} /></td>
                      <td><input type="month" value={a.to} aria-label="bis" onChange={(e) => e.target.value && patchAdj(i, { to: e.target.value })} /></td>
                      <td><input type="text" value={a.note} aria-label="Notiz" maxLength={200} onChange={(e) => patchAdj(i, { note: e.target.value })} /></td>
                      <td><button type="button" className="mini" onClick={() => setAdj((x) => x.filter((_, n) => n !== i))}>Löschen</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="adj-actions">
              <button type="button" className="btn" onClick={() => setAdj((x) => [...x, { on: true, t: "Umsatz", mode: "pct", v: 5, from: "2027-01", to: "2027-12", note: "neue Anpassung" }])}>+ Anpassung</button>
              <span className="note">Ist-Monate sind gesperrt. Anpassungen wirken nur auf Forecast-Monate. „€ je Monat“ addiert, „Prozent“ verändert den Monatswert.</span>
            </div>
            <div className="eff">
              <h4>Wirkung der aktiven Anpassungen</h4>
              <div className="tablewrap">
                <table>
                  <thead><tr><th>Jahr</th><th className="r">Umsatz</th><th className="r">Ergebnis</th><th className="r">Ergebnis gesamt</th></tr></thead>
                  <tbody>
                    {YEARS.map((y) => (
                      <tr key={y}><td><b>{y}</b></td><td className={`r num ${cls(effect[y].dU)}`}>{signed(effect[y].dU, eur0)}</td><td className={`r num ${cls(effect[y].dE)}`}>{signed(effect[y].dE, eur0)}</td><td className="r num">{eur0(effect[y].E)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <h3>Monate {year}</h3>
        <div className="pad">
          <div className="tablewrap">
            <table>
              <thead>
                <tr><th>Monat</th><th>Status</th><th className="r">Umsatz</th><th className="r">Δ Vorjahr</th>{year === 2026 && <th className="r">Δ Budget</th>}<th className="r">Wareneinkauf</th><th className="r">Quote</th><th className="r">Gebühren/Übrige</th><th className="r">Betriebskosten</th><th className="r">Ergebnis</th><th className="r">Marge</th><th>Hinweis</th></tr>
              </thead>
              <tbody>
                {cur.map((r, m) => {
                  const p = pyc[m];
                  const d = p.U ? ((r.U - p.U) / p.U) * 100 : 0;
                  const db = year === 2026 && plan[m].U ? ((r.U - plan[m].U) / plan[m].U) * 100 : 0;
                  return (
                    <tr key={m}>
                      <td><b>{MONTHS[m]}</b></td>
                      <td><span className={`pill ${r.ist ? "p-good" : ""}`}>{r.ist ? "Ist" : "Forecast"}</span></td>
                      <td className="r num">{eur0(r.U)}</td>
                      <td className={`r num ${cls(d)}`}>{signed(d, (v) => v.toFixed(0))} %</td>
                      {year === 2026 && <td className={`r num ${cls(db)}`}>{signed(db, (v) => v.toFixed(0))} %</td>}
                      <td className="r num">{eur0(r.WE)}</td>
                      <td className="r num">{pct1(r.U ? (r.WE / r.U) * 100 : 0)}</td>
                      <td className="r num">{eur0(r.Z)}</td>
                      <td className="r num">{eur0(r.R)}</td>
                      <td className={`r num ${cls(r.E)}`}><b>{eur0(r.E)}</b></td>
                      <td className="r num">{pct1(metricValue(r, "M"))}</td>
                      <td className="hintcell">{hint(r)}</td>
                    </tr>
                  );
                })}
                <tr className="tot">
                  <td>Summe</td><td /><td className="r num">{eur0(T.U)}</td><td className={`r num ${cls(P.U ? T.U - P.U : 0)}`}>{sgn1(P.U ? ((T.U - P.U) / P.U) * 100 : 0)} %</td>{year === 2026 && <td />}
                  <td className="r num">{eur0(T.WE)}</td><td className="r num">{pct1(T.weq)}</td><td className="r num">{eur0(T.Z)}</td><td className="r num">{eur0(T.R)}</td><td className={`r num ${cls(T.E)}`}>{eur0(T.E)}</td><td className="r num">{pct1(T.mar)}</td><td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="row5">
        <div className="card">
          <h3>Ziele (Umsatz laut EÜR)</h3>
          <div className="pad">
            {([[2026, "ziel26"], [2027, "ziel27"], [2028, "ziel28"]] as [Year, keyof Settings][]).map(([y, k]) => {
              const t = totals(model.rows[y]).U;
              const z = settings[k];
              const prev = y === 2026 ? totals(model.py[2026]).U : totals(model.rows[(y - 1) as Year]).U;
              const need = prev && z ? (z / prev - 1) * 100 : 0;
              const share = z ? Math.min(100, (t / z) * 100) : 0;
              return (
                <div key={y} className="goal">
                  <div className="top"><span>{y}: Forecast {eur0(t)}</span><span>Ziel <input type="number" step={500} value={z} aria-label={`Ziel ${y}`} onChange={(e) => setNum(k, Number(e.target.value) || 0)} /> €</span></div>
                  <div className="bar"><i style={{ width: `${share}%` }} /></div>
                  <small>{pct1(share)} vom Ziel · nötiges Wachstum gegen {y - 1}: {sgn1(need)} % · {t >= z - 50 ? "erreicht" : `es fehlen ${eur0(z - t)}`}</small>
                </div>
              );
            })}
            <small className="faint">Ziel gegen Vorjahr: 5 bis 10 % Wachstum pro Jahr.</small>
          </div>
        </div>
        <EuerCard euer={data.euer} onSaved={() => router.refresh()} post={post} />
      </section>
    </div>
  );
}

type Euer = ForecastData["euer"][number];
const STATUS_LABEL: Record<string, string> = { ist: "echt (EÜR)", vorlaeufig: "vorläufig", abgeleitet: "abgeleitet" };

function EuerCard({ euer, onSaved, post }: { euer: Euer[]; onSaved: () => void; post: (url: string, body: unknown) => Promise<boolean> }) {
  const [jahr, setJahr] = useState(2026);
  const [monat, setMonat] = useState(10);
  const found = euer.find((e) => e.jahr === jahr && e.monat === monat);
  const counts = (y: number) => euer.filter((e) => e.jahr === y).length;
  return (
    <div className="card">
      <h3>EÜR-Zahlen und Datenstand</h3>
      <div className="pad">
        <div className="src"><b>EÜR 2026</b><span className="pill p-good">{counts(2026)} Monate</span><span className="full">Januar bis Oktober echt, danach vorläufig oder Forecast</span></div>
        <div className="src"><b>EÜR 2025</b><span className="pill p-good">{counts(2025)} Monate</span><span className="full">Januar bis November echt, Dezember aus den Jahressummen</span></div>
        <div className="src"><b>Lexoffice-Anbindung</b><span className="pill p-mkt">geplant</span><span className="full">Erst EÜR-Zahlen von Hand eintragen, später Export oder Schnittstelle</span></div>
        <div className="grp">Monat eintragen oder ändern</div>
        <div className="euer-form">
          <label>Jahr<select value={jahr} onChange={(e) => setJahr(Number(e.target.value))}>{[2025, 2026].map((y) => <option key={y}>{y}</option>)}</select></label>
          <label>Monat<select value={monat} onChange={(e) => setMonat(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        </div>
        <EuerForm key={`${jahr}-${monat}-${found ? `${found.umsatz}-${found.wareneinkauf}-${found.gebuehren}-${found.betriebskosten}-${found.status}` : "neu"}`} jahr={jahr} monat={monat} found={found} onSaved={onSaved} post={post} />
      </div>
    </div>
  );
}

function EuerForm({ jahr, monat, found, onSaved, post }: { jahr: number; monat: number; found: Euer | undefined; onSaved: () => void; post: (url: string, body: unknown) => Promise<boolean> }) {
  const s = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));
  const [f, setF] = useState({ umsatz: s(found?.umsatz), wareneinkauf: s(found?.wareneinkauf), gebuehren: s(found?.gebuehren), betriebskosten: s(found?.betriebskosten), status: found?.status ?? "ist", notiz: found?.notiz ?? "" });
  const [msg, setMsg] = useState("");
  const n = (v: string) => Number(v.replace(",", "."));
  const valid = [f.umsatz, f.wareneinkauf, f.gebuehren, f.betriebskosten].every((v) => v.trim() !== "" && Number.isFinite(n(v)));

  async function submit(loeschen: boolean) {
    const ok = await post("/api/forecast/euer", loeschen ? { jahr, monat, loeschen: true } : { jahr, monat, umsatz: n(f.umsatz), wareneinkauf: n(f.wareneinkauf), gebuehren: n(f.gebuehren), betriebskosten: n(f.betriebskosten), status: f.status, notiz: f.notiz || null });
    setMsg(ok ? (loeschen ? "Monat entfernt, er rechnet wieder als Forecast." : "Monat gespeichert.") : "Speichern fehlgeschlagen.");
    if (ok) onSaved();
  }

  return (
    <>
      <div className="euer-form">
        <label>Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Einnahmen (Z12)<input inputMode="decimal" value={f.umsatz} onChange={(e) => setF({ ...f, umsatz: e.target.value })} /></label>
        <label>Wareneinkauf (Z27)<input inputMode="decimal" value={f.wareneinkauf} onChange={(e) => setF({ ...f, wareneinkauf: e.target.value })} /></label>
        <label>Gebühren/Übrige (Z60)<input inputMode="decimal" value={f.gebuehren} onChange={(e) => setF({ ...f, gebuehren: e.target.value })} /></label>
        <label>Betriebskosten (Rest)<input inputMode="decimal" value={f.betriebskosten} onChange={(e) => setF({ ...f, betriebskosten: e.target.value })} /></label>
      </div>
      <div className="adj-actions">
        <button type="button" className="btn pri" disabled={!valid} onClick={() => submit(false)}>{found ? "Monat ändern" : "Monat eintragen"}</button>
        {found && <button type="button" className="btn" onClick={() => submit(true)}>Monat entfernen</button>}
        <span className="note">{msg || "Betriebskosten = Summe aller Ausgaben ohne Wareneinkauf (Z27) und Zeile 60."}</span>
      </div>
    </>
  );
}
