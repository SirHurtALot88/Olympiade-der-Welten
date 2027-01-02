"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_ADJUSTMENTS, DEFAULT_SETTINGS, QUICK_TILES, SCENARIOS } from "@/lib/forecast/defaults";
import { eur0, euerStand, MONTHS, pct1, signed } from "@/lib/forecast/format";
import { FACTOR_MAX, FACTOR_MIN, POSTEN, YEARS, adjustmentEffect, budgetRows, buildModel, defaultBudget, flatFactors, freezeBudget, metricValue, monthShares, patternBase, totals, type Adjustment, type BudgetYear, type Factors, type Metric, type Row, type Settings, type Year } from "@/lib/forecast/model";
import type { ForecastData } from "@/lib/forecast/store";
import type { HochrechnungDaten } from "@/lib/forecast/hochrechnungLoad";
import { HochrechnungKasten } from "./HochrechnungKasten";
import { liquiditaetAusModell, type UstRegel } from "@/lib/tax/zahlung";
import { buildWarnings } from "@/lib/forecast/warnings";
import { leverBench } from "@/lib/forecast/benchmarks";

const sgn1 = (n: number) => signed(n, (v) => v.toFixed(1).replace(".", ","));
const cls = (n: number) => (n > 0.5 ? "pos" : n < -0.5 ? "neg" : "");
const r2 = (n: number) => Math.round(n * 100) / 100;
const METRICS: [Metric, string][] = [
  ["U", "Umsatz"],
  ["E", "Gewinn"],
  ["M", "Marge nach Gebühren"],
  ["Q", "Waren-Quote"],
];

type Lever = { key: keyof Settings; label: string; step: number; min: number; max: number; fmt: (n: number) => string; unit: string; hint?: string };
const PV_LEVER: Lever = { key: "qPV", label: "Porto und Verpackung (% vom Umsatz)", step: 0.5, min: 5, max: 20, fmt: pct1, unit: "+0,5 Pkt", hint: "fällt je Sendung an, wächst mit dem Umsatz" };
const LEVERS: Record<Year, Lever[]> = {
  2026: [
    { key: "u26", label: "Umsatz je Forecast-Monat", step: 100, min: 500, max: 4000, fmt: eur0, unit: "+100 €" },
    { key: "qWE26", label: "Wareneinkauf Dezember", step: 1, min: 5, max: 50, fmt: pct1, unit: "+1 Pkt" },
    { key: "qZ26", label: "Gebühren und Übrige Dezember", step: 1, min: 15, max: 45, fmt: pct1, unit: "+1 Pkt" },
    PV_LEVER,
  ],
  2027: [
    { key: "g27", label: "Umsatzwachstum", step: 1, min: 0, max: 25, fmt: pct1, unit: "+1 Pkt" },
    { key: "qWE27", label: "Wareneinkauf-Quote", step: 1, min: 25, max: 50, fmt: pct1, unit: "+1 Pkt" },
    { key: "qZ27", label: "Gebühren und Übrige", step: 0.5, min: 25, max: 42, fmt: pct1, unit: "+0,5 Pkt" },
    PV_LEVER,
  ],
  2028: [
    { key: "g28", label: "Umsatzwachstum", step: 1, min: 0, max: 25, fmt: pct1, unit: "+1 Pkt" },
    { key: "qWE28", label: "Wareneinkauf-Quote", step: 1, min: 25, max: 50, fmt: pct1, unit: "+1 Pkt" },
    { key: "qZ28", label: "Gebühren und Übrige", step: 0.5, min: 25, max: 42, fmt: pct1, unit: "+0,5 Pkt" },
    PV_LEVER,
  ],
};
const MORE: Lever[] = [
  { key: "vstWE", label: "USt ab 2027: Einkauf mit Rechnung (Händler, Displays), Rest privat = § 25a", step: 1, min: 0, max: 100, fmt: pct1, unit: "" },
  { key: "diff", label: "USt ab 2027: Differenzbesteuerung in zwei Töpfen (1 = an, 0 = 19 % auf alles)", step: 1, min: 0, max: 1, fmt: (n) => (n >= 0.5 ? "an" : "aus"), unit: "" },
  { key: "vstZ", label: "USt ab 2027: Gebühren mit Vorsteuer (eBay, Billbee, Lexware)", step: 5, min: 0, max: 100, fmt: pct1, unit: "" },
  { key: "vstR", label: "USt ab 2027: Betriebskosten (Porto eingeschlossen) mit Vorsteuer", step: 5, min: 0, max: 100, fmt: pct1, unit: "" },
  { key: "entnahme", label: "USt ab 2027: Entnahmen je Monat (Sammlung, netto)", step: 10, min: 0, max: 500, fmt: eur0, unit: "" },
  { key: "auf", label: "Nebenkosten-Aufschlag je Jahr (feste Kosten steigen ab 2027 um diesen Betrag je Jahr)", step: 10, min: 0, max: 500, fmt: eur0, unit: "" },
  { key: "aktion", label: "eBay-Aktion: Ersparnis je Monat", step: 5, min: 0, max: 400, fmt: eur0, unit: "" },
  { key: "aktionM", label: "Aktionsmonate in 2027", step: 1, min: 0, max: 6, fmt: (n) => `${n} Mon.`, unit: "" },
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

export function ForecastPage({ data, hochrechnung = null, grenzen = {} }: { data: ForecastData; hochrechnung?: HochrechnungDaten | null; grenzen?: Record<string, number> }) {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings>(data.settings);
  const [adj, setAdj] = useState<Adjustment[]>(data.adjustments);
  const [fak, setFak] = useState<Factors>(data.faktoren);
  // Die Zahlungsregel (Voranmeldung, Dauerfristverlängerung) wird auf /steuer gewählt und hier nur gelesen.
  const [ustRegel] = useState<UstRegel>(data.ustRegel);
  const [budget, setBudget] = useState<BudgetYear | null>(data.budget);
  const [year, setYear] = useState<Year>(2027);
  const [metric, setMetric] = useState<Metric>("U");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [save, setSave] = useState<"" | "speichert" | "gespeichert" | "fehler">("");
  const first = useRef(true);
  /** Stand beim Öffnen der Seite: Vergleichswert für „gegen Stand beim Öffnen“ und Ziel von „Änderungen verwerfen“. */
  const [start] = useState(() => ({ settings: data.settings, adj: data.adjustments, fak: data.faktoren }));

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
  const toggleOpen = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Stellschrauben, Monatsgewichtung und Anpassungen speichern, kurz nach der letzten Änderung.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSave("speichert");
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/forecast/szenario", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ settings, adjustments: adj, faktoren: fak }) });
        setSave(r.ok ? "gespeichert" : "fehler");
      } catch {
        setSave("fehler");
      }
    }, 700);
    return () => clearTimeout(t);
  }, [settings, adj, fak]);

  const model = useMemo(() => buildModel(data.euer, settings, adj, fak, new Date()), [data.euer, settings, adj, fak]);
  const baseModel = useMemo(() => buildModel(data.euer, start.settings, start.adj, start.fak, new Date()), [data.euer, start]);
  const bud = useMemo(() => budget ?? defaultBudget(model.py[2026], settings.ziel26, model.baseFix, settings.qPV), [budget, model, settings.ziel26, settings.qPV]);
  const plan = useMemo(() => budgetRows(bud), [bud]);
  const effect = useMemo(() => adjustmentEffect(data.euer, settings, adj, fak, new Date()), [data.euer, settings, adj, fak]);
  const quality = useMemo(() => {
    const name = (e: { jahr: number; monat: number }) => `${MONTHS[e.monat]} ${e.jahr}`;
    return { vorlaeufig: data.euer.filter((e) => e.status === "vorlaeufig").map(name), abgeleitet: data.euer.filter((e) => e.status === "abgeleitet").map(name) };
  }, [data.euer]);
  // Zahlung der Umsatzsteuer im Fälligkeitsmonat (Liquidität); die Ergebnisrechnung bleibt nach Entstehung.
  const liq = useMemo(() => liquiditaetAusModell(model.rows, ustRegel), [model, ustRegel]);
  const warns = useMemo(() => buildWarnings(model, bud, settings, quality), [model, bud, settings, quality]);

  const T26 = totals(model.rows[2026]);
  const T27 = totals(model.rows[2027]);
  const T28 = totals(model.rows[2028]);
  // Kopfzeile: das laufende Berichtsjahr. Ist 2026 vollständig eingetragen, rückt 2027 nach vorn.
  const headYear: Year = model.rows[2026].every((r) => r.ist) ? 2027 : 2026;
  const TH = headYear === 2026 ? T26 : T27;
  const zielH = headYear === 2026 ? settings.ziel26 : settings.ziel27;
  const dStart27 = T27.E - totals(baseModel.rows[2027]).E;
  const changed = JSON.stringify([settings, adj, fak]) !== JSON.stringify([start.settings, start.adj, start.fak]);
  const cur = model.rows[year];
  const pyc = model.py[year];
  const T = totals(cur);
  const P = totals(pyc);
  const open2 = warns.filter((w) => (w.sev === "crit" || w.sev === "warn") && !done.has(w.id)).length;

  const setNum = (k: keyof Settings, v: number) => setSettings((s) => ({ ...s, [k]: r2(v) }));
  const stepLever = (l: Lever, dir: 1 | -1) => setNum(l.key, Math.min(l.max, Math.max(l.min, settings[l.key] + dir * l.step)));
  const stepEffect = (l: Lever): number => {
    const up = buildModel(data.euer, { ...settings, [l.key]: settings[l.key] + l.step }, adj, fak, new Date());
    return totals(up.rows[year]).E - T.E;
  };
  // Quote in Euro je Monat (Chris, 07.12.): 2026 auf den Umsatz je Forecast-Monat, 2027/28 auf den Durchschnittsmonat des Jahres.
  const monatsUmsatz = year === 2026 ? settings.u26 : T.U / 12;
  const euroJeMonat = (l: Lever): string | null => {
    if (/^q(WE|Z)\d\d$/.test(l.key) || l.key === "qPV") return `${eur0((settings[l.key] / 100) * monatsUmsatz)} / Mon.`;
    if (l.key === "g27" || l.key === "g28") return `Ø ${eur0(monatsUmsatz)} / Mon.`;
    return null;
  };
  const patchAdj = (i: number, p: Partial<Adjustment>) => setAdj((a) => a.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const tileOn = (tag: string) => adj.some((a) => a.tag === tag && a.on);
  function toggleTile(tag: string) {
    setAdj((list) => {
      const mine = list.filter((a) => a.tag === tag);
      if (!mine.length) return [...list, ...DEFAULT_ADJUSTMENTS.filter((a) => a.tag === tag).map((a) => ({ ...a, on: true }))];
      const on = !mine.some((a) => a.on);
      return list.map((a) => (a.tag === tag ? { ...a, on } : a));
    });
  }
  function scenario(name: keyof typeof SCENARIOS) {
    setSettings((s) => ({ ...s, ...SCENARIOS[name] }));
  }
  const activeScenario = (["vorsichtig", "plan", "ehrgeizig"] as const).find((n) => Object.entries(SCENARIOS[n]).every(([k, v]) => settings[k as keyof Settings] === v)) ?? null;

  const glKey: "gl27" | "gl28" = year === 2028 ? "gl28" : "gl27";
  const setFactor = (m: number, f: number) => {
    if (year === 2026) return;
    setFak((x) => ({ ...x, [year]: x[year].map((v, i) => (i === m ? r2(Math.min(FACTOR_MAX, Math.max(FACTOR_MIN, f)) * 1000) / 1000 : v)) }));
  };
  const resetWeights = () => {
    if (year === 2026) return;
    setFak((x) => ({ ...x, [year]: Array(12).fill(1) }));
    setSettings((s) => ({ ...s, [glKey]: 0 }));
  };
  const weightPreset = (kind: "muster" | "gleich" | "start") => {
    if (year === 2026) return;
    setSettings((s) => ({ ...s, [glKey]: kind === "gleich" ? 100 : kind === "start" ? 40 : 0 }));
    setFak((x) => ({ ...x, [year]: Array.from({ length: 12 }, (_, m) => (kind === "start" && m < 6 ? 1.1 : 1)) }));
  };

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
  function discard() {
    setSettings(start.settings);
    setAdj(start.adj.map((a) => ({ ...a })));
    setFak({ 2027: [...start.fak[2027]], 2028: [...start.fak[2028]] });
  }
  function reset() {
    setSettings(DEFAULT_SETTINGS);
    setAdj(DEFAULT_ADJUSTMENTS.map((a) => ({ ...a })));
    setFak(flatFactors());
  }

  const shares = year === 2026 ? [] : monthShares(patternBase(model.baseU, settings), settings[glKey], fak[year]);

  /** „Ist bis Nov“, „Forecast“ oder „Ist“: aus den Monatszeilen abgeleitet, nie fest. */
  const yearTag = (rows: Row[]): string => {
    const n = rows.filter((r) => r.ist).length;
    return n === 0 ? "Forecast" : n === 12 ? "Ist" : `Ist bis ${MONTHS[n - 1]}`;
  };

  const hint = (r: Row, y: Year): string => {
    const h: string[] = [];
    if (y === 2026) {
      if (r.m === 0) h.push("Nebenkosten Q1");
      if (r.m === 3) h.push("Nebenkosten Q2");
      if (r.m === 6) h.push("Miete");
      if (r.m === 9) h.push("Display");
      if (r.m === 10) h.push("Display-Erstattung");
      if (r.m === 11 && !r.ist) h.push("Q4-Nebenkosten offen");
    }
    if (r.laufend) h.push("läuft: Ist bis heute plus Plan");
    else if (r.vorlaeufig) h.push("vorläufig");
    if (y === 2026 && r.m === 11 && settings.aktionDez26 >= 0.5 && !r.ist) h.push("eBay-Aktion");
    if (y === 2027 && r.m < settings.aktionM) h.push("eBay-Aktion");
    return h.join(" · ");
  };

  const agg = (rows: Row[]) => ({ U: rows.reduce((a, r) => a + r.U, 0), WE: rows.reduce((a, r) => a + r.WE, 0), Z: rows.reduce((a, r) => a + r.Z, 0), E: rows.reduce((a, r) => a + r.E, 0), ist: rows.every((r) => r.ist) });
  type Line = { id: string; label: string; hint?: string; kind: "y" | "q" | "m"; U: number; E: number; M: number; dPy: number; dBud: number | null; ist: boolean };
  const lines: Line[] = [];
  for (const y of YEARS) {
    const a = model.rows[y];
    const b = model.py[y];
    const mk = (id: string, label: string, kind: Line["kind"], x: ReturnType<typeof agg>, p: ReturnType<typeof agg>, pl: ReturnType<typeof agg> | null): Line => ({ id, label, kind, U: x.U, E: x.E, M: x.U ? ((x.U - x.WE - x.Z) / x.U) * 100 : 0, dPy: p.U ? ((x.U - p.U) / p.U) * 100 : 0, dBud: pl && pl.U ? ((x.U - pl.U) / pl.U) * 100 : null, ist: x.ist });
    lines.push(mk(`y${y}`, `${y} (${yearTag(a)})`, "y", agg(a), agg(b), y === 2026 ? agg(plan) : null));
    if (!open.has(`y${y}`)) continue;
    for (let q = 0; q < 4; q++) {
      lines.push(mk(`q${y}${q}`, `Q${q + 1}`, "q", agg(a.slice(q * 3, q * 3 + 3)), agg(b.slice(q * 3, q * 3 + 3)), y === 2026 ? agg(plan.slice(q * 3, q * 3 + 3)) : null));
      if (!open.has(`q${y}${q}`)) continue;
      for (let i = 0; i < 3; i++) lines.push({ ...mk(`m${y}${q * 3 + i}`, MONTHS[q * 3 + i], "m", agg([a[q * 3 + i]]), agg([b[q * 3 + i]]), y === 2026 ? agg([plan[q * 3 + i]]) : null), hint: hint(a[q * 3 + i], y) });
    }
  }
  const allIds = YEARS.flatMap((y) => [`y${y}`, ...[0, 1, 2, 3].map((q) => `q${y}${q}`)]);
  const allOpen = allIds.every((id) => open.has(id));

  return (
    <div className="fc">
      {hochrechnung && <HochrechnungKasten daten={hochrechnung} euer={data.euer} settings={settings} adjustments={adj} faktoren={fak} ustRegel={ustRegel} grenzen={grenzen} onUebernehmen={setAdj} />}
      <div className="sticky">
        <div className="row nowrap">
          <span className="savestate" aria-live="polite">{save === "speichert" ? "speichert …" : save === "gespeichert" ? "gespeichert" : save === "fehler" ? "Speichern fehlgeschlagen" : ""}</span>
          <div className="spacer" />
          <div className="seg" role="group" aria-label="Szenario">
            {(["vorsichtig", "plan", "ehrgeizig"] as const).map((n) => <button key={n} type="button" className={activeScenario === n ? "on" : ""} onClick={() => scenario(n)}>{n === "vorsichtig" ? "Worst" : n === "plan" ? "Mid" : "Best"}</button>)}
          </div>
        </div>
        <div className="sum">
          <span><small>Umsatz {headYear}</small><b className="num">{eur0(TH.U)}</b></span>
          <span><small>Gewinn {headYear}</small><b className={`num ${cls(TH.E)}`}>{eur0(TH.E)}</b></span>
          <span>{headYear === 2026 ? <><small>2027 / 28</small><b className="num">{eur0(T27.U)} / {eur0(T28.U)}</b></> : <><small>2028</small><b className="num">{eur0(T28.U)}</b></>}</span>
          {changed && <span className={`pill ${dStart27 >= 0 ? "p-good" : "p-crit"}`}>{signed(dStart27, eur0)} Gewinn 2027 gegen Stand beim Öffnen</span>}
          <span className={`pill ${TH.U >= zielH ? "p-good" : "p-warn"}`}>Ziel {headYear} {eur0(zielH)} {signed(TH.U - zielH, eur0)}</span>
        </div>
      </div>

      <div className="grid">
        <div className="left">
          <div className="card">
            <h3>Hebel <span className="r">für {year}</span></h3>
            <div className="chiprow" role="group" aria-label="Jahr">
              {YEARS.map((y) => <button key={y} type="button" className={`chip${y === year ? " on" : ""}`} onClick={() => setYear(y)}>{y}</button>)}
            </div>
            {LEVERS[year].map((l) => {
              const e = stepEffect(l);
              const bn = leverBench(model, settings, l.key, year, adj);
              const geld = euroJeMonat(l);
              return (
                <div key={l.key} className="lever">
                  <div className="nm">{l.label}</div>
                  <div className="ef"><b className={cls(e)}>{signed(e, eur0)}</b> Gewinn {year} je {l.unit}</div>
                  <div className="step">
                    <button type="button" aria-label={`${l.label} weniger`} onClick={() => stepLever(l, -1)}>−</button>
                    <output>
                      {l.fmt(settings[l.key])}
                      {geld && <small title={year === 2026 ? `bei ${eur0(monatsUmsatz)} Umsatz je Forecast-Monat` : `im Durchschnittsmonat ${year} (${eur0(monatsUmsatz)} Umsatz)`}>{geld}</small>}
                    </output>
                    <button type="button" aria-label={`${l.label} mehr`} onClick={() => stepLever(l, 1)}>+</button>
                  </div>
                  {l.hint && <div className="bench"><span className="benchnote">{l.hint}</span></div>}
                  {bn && (
                    <div className="bench" title={bn.note}>
                      {bn.refs.map((r) => <span key={r.label} className="pill">{r.label} {r.text}</span>)}
                      {bn.verdict && <span className={`pill ${bn.verdict === "machbar" ? "p-good" : bn.verdict === "ambitioniert" ? "p-warn" : "p-mkt"}`}>{bn.verdict}</span>}
                      <span className="benchnote">{bn.note}</span>
                    </div>
                  )}
                </div>
              );
            })}
            <details className="more">
              <summary>Mehr Hebel (Steuer, Nebenkosten, Aktion)</summary>
              {MORE.map((l) => {
                // Aktionsmonate kommen aus dem Aktionsende in den Einstellungen (eine Quelle mit den Bestellungen), Regler nur ohne Enddatum.
                const fest = l.key === "aktionM" && data.aktionMAusEinstellung !== null;
                return (
                  <div key={l.key} className="lever">
                    <div className="nm">{l.label}</div>
                    <div className="step">
                      <button type="button" aria-label={`${l.label} weniger`} disabled={fest} onClick={() => stepLever(l, -1)}>−</button>
                      <output>{l.fmt(settings[l.key])}</output>
                      <button type="button" aria-label={`${l.label} mehr`} disabled={fest} onClick={() => stepLever(l, 1)}>+</button>
                    </div>
                    {fest && <div className="benchnote">aus dem Aktionsende in den Einstellungen (Karte „eBay-Gebühren: Aktion und Anzeigen“)</div>}
                  </div>
                );
              })}
            </details>
            <div className="btnrow">
              <button type="button" className="btn" disabled={!changed} onClick={discard}>Änderungen verwerfen</button>
              <button type="button" className="btn" onClick={reset} title="Alle Hebel, Anpassungen und die Monatsgewichtung auf die Vorgaben">Vorgaben</button>
              <button type="button" className="btn pri" onClick={freeze} title="Friert den aktuellen Forecast 2026 als Budget ein, gegen das die Ist-Monate verglichen werden.">{budget ? "Budget neu festschreiben" : "Als Budget festschreiben"}</button>
              {budget && <button type="button" className="btn" onClick={unfreeze} title="Zurück zum Vorschlag (Ziel nach Vorjahresmuster).">Budget zurücksetzen</button>}
            </div>
          </div>

          <div className="card">
            <h3>Monatsgewichtung <span className="r">{year === 2026 ? "nur 2027 und 2028" : `Jahressumme ${year} bleibt gleich`}</span></h3>
            {year === 2026 ? (
              <p className="note pad">2026 ist {yearTag(model.rows[2026]).toLowerCase()}. Wähle oben 2027 oder 2028, um die Monate anders zu gewichten.</p>
            ) : (
              <div className="pad">
                <div className="quick">
                  <button type="button" className="chip" onClick={() => weightPreset("muster")}>Vorjahresmuster</button>
                  <button type="button" className="chip" onClick={() => weightPreset("gleich")}>Gleichmäßig</button>
                  <button type="button" className="chip" onClick={() => weightPreset("start")} title="Glättung 40 % und die ersten sechs Monate 10 % stärker">Starker Start</button>
                  <button type="button" className="chip" onClick={resetWeights}>Zurücksetzen</button>
                </div>
                <div className="lever flat">
                  <div className="nm">Glättung</div>
                  <div className="ef">0 % = Muster von 2026, 100 % = alle Monate gleich. Hebt die schwachen ersten Monate an, senkt die starken.</div>
                  <div className="step">
                    <button type="button" aria-label="Glättung weniger" onClick={() => setNum(glKey, Math.max(0, settings[glKey] - 10))}>−</button>
                    <output>{Math.round(settings[glKey])} %</output>
                    <button type="button" aria-label="Glättung mehr" onClick={() => setNum(glKey, Math.min(100, settings[glKey] + 10))}>+</button>
                  </div>
                </div>
                <div className="lever flat">
                  <div className="nm">Muster bereinigen</div>
                  <div className="ef">Der Januar 2026 war schwach, im September waren zwei Wochen Urlaub. Als Vorbild für {year} gilt hier ein Normalwert (0 = echter Wert).</div>
                  <div className="step">
                    <span>Jan</span>
                    <button type="button" aria-label="Januar-Normalwert weniger" onClick={() => setNum("musterJan", Math.max(0, settings.musterJan - 100))}>−</button>
                    <output>{eur0(settings.musterJan)}</output>
                    <button type="button" aria-label="Januar-Normalwert mehr" onClick={() => setNum("musterJan", settings.musterJan + 100)}>+</button>
                  </div>
                  <div className="step">
                    <span>Sep</span>
                    <button type="button" aria-label="September-Normalwert weniger" onClick={() => setNum("musterSep", Math.max(0, settings.musterSep - 100))}>−</button>
                    <output>{eur0(settings.musterSep)}</output>
                    <button type="button" aria-label="September-Normalwert mehr" onClick={() => setNum("musterSep", settings.musterSep + 100)}>+</button>
                  </div>
                </div>
                <div className="gw">
                  {cur.map((r, m) => {
                    const f = fak[year][m];
                    const maxU = Math.max(...cur.map((x) => x.U), 1);
                    return (
                      <div key={m} className={`gm${Math.abs(f - 1) > 0.001 ? " mod" : ""}`}>
                        <div className="gbar"><i style={{ height: `${Math.max(4, (r.U / maxU) * 100)}%` }} /></div>
                        <b>{MONTHS[m]}</b>
                        <span className="num">{eur0(r.U)}</span>
                        <small className="num">{pct1(shares[m] * 100)}{Math.abs(f - 1) > 0.001 ? ` · ${signed((f - 1) * 100, (v) => v.toFixed(0))} %` : ""}</small>
                        <div className="gbtn">
                          <button type="button" aria-label={`${MONTHS[m]} schwächer`} onClick={() => setFactor(m, f / 1.05)}>▼</button>
                          <button type="button" aria-label={`${MONTHS[m]} stärker`} onClick={() => setFactor(m, f * 1.05)}>▲</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="note">▲ und ▼ ändern einen Monat um 5 %. Die anderen Monate gleichen anteilig aus, die Jahressumme ändert sich nicht.</p>
              </div>
            )}
          </div>

          <div className="card adj">
            <h3>Schnell-Anpassungen <span className="r">ein Tipp = an oder aus</span></h3>
            <div className="quick">
              {QUICK_TILES.map((q) => <button key={q.tag} type="button" className={`chip${tileOn(q.tag) ? " on" : ""}`} title={q.desc} onClick={() => toggleTile(q.tag)}>{tileOn(q.tag) ? "✓ " : ""}{q.title}</button>)}
            </div>
            {QUICK_TILES.filter((q) => tileOn(q.tag)).map((q) => <div key={q.tag} className="adjline"><span className="st ist" /><div>{q.title}<small>{q.desc}</small></div></div>)}
            <details className="more">
              <summary>Alle Anpassungen bearbeiten ({adj.length})</summary>
              <div className="pad">
                <div className="tablewrap">
                  <table>
                    <thead><tr><th>An</th><th>Treiber</th><th>Art</th><th className="r">Wert</th><th>von</th><th>bis</th><th>Notiz</th><th /></tr></thead>
                    <tbody>
                      {adj.map((a, i) => (
                        <tr key={i} className={a.on ? "" : "off"}>
                          <td><input type="checkbox" checked={a.on} aria-label="aktiv" onChange={(e) => patchAdj(i, { on: e.target.checked })} /></td>
                          <td><select value={a.t} aria-label="Treiber" onChange={(e) => patchAdj(i, { t: e.target.value as Adjustment["t"] })}>{POSTEN.map((p) => <option key={p} value={p}>{p === "Fixkosten" ? "Betriebskosten" : p}</option>)}</select></td>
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
                  <button type="button" className="btn" onClick={() => setAdj((x) => [...x, { on: true, t: "Umsatz", mode: "pct", v: 5, from: "2027-01", to: "2027-12", note: "neue Anpassung" }])}>+ eigene Anpassung</button>
                  <span className="note">Ist-Monate sind gesperrt. „€ je Monat“ addiert, „Prozent“ verändert den Monatswert.</span>
                </div>
                <div className="eff">
                  <h4>Wirkung der aktiven Anpassungen</h4>
                  <div className="tablewrap">
                    <table>
                      <thead><tr><th>Jahr</th><th className="r">Umsatz</th><th className="r">Gewinn</th><th className="r">Gewinn gesamt</th></tr></thead>
                      <tbody>
                        {YEARS.map((y) => (
                          <tr key={y}><td><b>{y}</b></td><td className={`r num ${cls(effect[y].dU)}`}>{signed(effect[y].dU, eur0)}</td><td className={`r num ${cls(effect[y].dE)}`}>{signed(effect[y].dE, eur0)}</td><td className="r num">{eur0(effect[y].E)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </details>
          </div>
        </div>

        <div className="right">
          <div className="card">
            <h3>Jahresübersicht <span className="r"><button type="button" className="chip small" onClick={() => setOpen(allOpen ? new Set() : new Set(allIds))}>{allOpen ? "Alles zuklappen" : "Alles aufklappen"}</button></span></h3>
            <div className="kpis">
              <div><small>Umsatz {year}</small><b className="num">{eur0(T.U)}</b>{delta("Vorjahr", T.U, P.U, true)}</div>
              <div title="Rohertrag (DB I) = Umsatz − Wareneinkauf (Zeile 27). Darunter die Waren-Quote: Wareneinkauf ÷ Umsatz.">
                <small>Rohertrag (DB I)</small>
                <b className="num">{eur0(T.U - T.WE)}</b>
                {dpp(`${pct1(100 - T.weq)} · Vorjahr`, 100 - T.weq, 100 - P.weq, true)}
              </div>
              <div title="Marge nach Einkauf und Gebühren = Umsatz − Wareneinkauf (Zeile 27) − Gebühren und Übrige (Zeile 60: eBay-Gebühren, Anzeigen, Billbee, Lexware, Konto). Porto und Verpackung stehen in der EÜR bei den Betriebskosten. Nicht dasselbe wie der DB II im Dashboard und in den Bestellungen: dort ist Porto schon abgezogen und Billbee, Lexware und Konto fehlen.">
                <small>Marge nach Einkauf und Gebühren</small>
                <b className="num">{eur0(T.U - T.WE - T.Z)}</b>
                {dpp(`${pct1(T.mar)} · Vorjahr`, T.mar, P.mar, true)}
              </div>
              <div title={`Gewinn (Ergebnis vor Umsatzsteuer) = Marge nach Einkauf und Gebühren − Betriebskosten (Raum, Telefon, Versicherung, Porto/Verpackung, AfA, Beratung, Zinsen).${T.PV > 0 ? ` In den Forecast-Monaten davon Porto und Verpackung ${eur0(T.PV)} (${pct1(settings.qPV)} vom Umsatz, wächst mit dem Umsatz).` : ""}`}>
                <small>Gewinn</small>
                <b className={`num ${cls(T.E)}`}>{eur0(T.E)}</b>
                {delta("Vorjahr", T.E, P.E, true)}
              </div>
              <div title="Gewinn nach der Umsatzsteuer-Zahllast (ab 2027)."><small>Gewinn nach USt</small><b className="num">{eur0(T.En)}</b><span className="pill">{T.Zl > 0 ? `Zahllast ${eur0(T.Zl)}` : "keine USt"}</span></div>
            </div>
            <div className="seg segmetric" role="group" aria-label="Kennzahl im Diagramm">{METRICS.map(([k, l]) => <button key={k} type="button" className={k === metric ? "on" : ""} onClick={() => setMetric(k)}>{l}</button>)}</div>
            <div className="pad" style={{ paddingBottom: 4 }}><Chart cur={cur} py={pyc} plan={year === 2026 ? plan : null} metric={metric} year={year} /></div>
            <div className="tablewrap">
              <table className="tree">
                <thead><tr><th>Zeitraum</th><th className="r">Umsatz</th><th className="r hide-s">Δ Vorjahr</th><th className="r hide-s">Δ Budget</th><th className="r" title="Gewinn vor Umsatzsteuer">Gewinn</th><th className="r hide-s" title="(Umsatz − Wareneinkauf − Gebühren und Übrige) ÷ Umsatz">Marge %</th></tr></thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.id} className={`${l.kind}${l.kind !== "m" ? " tap" : ""}${open.has(l.id) ? " open" : ""}`} onClick={l.kind !== "m" ? () => toggleOpen(l.id) : undefined}>
                      <td>{l.kind !== "m" ? <span className="caret" aria-hidden="true">▶</span> : <span className={`st ${l.ist ? "ist" : ""}`} />}{l.label}{l.hint ? <small className="hintx"> {l.hint}</small> : null}</td>
                      <td className="r num">{eur0(l.U)}</td>
                      <td className={`r num hide-s ${cls(l.dPy)}`}>{signed(l.dPy, (v) => v.toFixed(0))} %</td>
                      <td className={`r num hide-s ${l.dBud === null ? "" : cls(l.dBud)}`}>{l.dBud === null ? "–" : `${signed(l.dBud, (v) => v.toFixed(0))} %`}</td>
                      <td className={`r num ${cls(l.E)}`}>{eur0(l.E)}</td>
                      <td className="r num hide-s">{pct1(l.M)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3>Umsatzsteuer: Zahlung und offene Schuld <span className="r">{year}</span></h3>
            <div className="tablewrap">
              <table className="tree">
                <thead><tr><th>Monat</th><th className="r" title="Zahllast nach Entstehung (Monat des Umsatzes), wie in Gewinn nach USt.">Zahllast entstanden</th><th className="r" title="Was im Monat tatsächlich ans Finanzamt geht.">USt-Zahlung</th><th className="r" title="Seit Anfang 2027 entstanden minus gezahlt: das Geld, das noch auf dem Konto liegen muss.">Noch offen</th></tr></thead>
                <tbody>
                  {MONTHS.map((mn, m) => (
                    <tr key={mn}>
                      <td>{mn}</td>
                      <td className="r num">{eur0(liq.entstanden[year][m])}</td>
                      <td className={`r num ${liq.zahlung[year][m] ? "neg" : ""}`}>{liq.zahlung[year][m] ? eur0(liq.zahlung[year][m]) : "–"}</td>
                      <td className="r num">{eur0(liq.offen[year][m])}</td>
                    </tr>
                  ))}
                  <tr className="y"><td><b>{year}</b></td><td className="r num"><b>{eur0(liq.entstanden[year].reduce((a, b) => a + b, 0))}</b></td><td className="r num"><b>{eur0(liq.zahlung[year].reduce((a, b) => a + b, 0))}</b></td><td className="r num"><b>{eur0(liq.offen[year][11])}</b></td></tr>
                </tbody>
              </table>
            </div>
            <p className="note pad">{year === 2026 ? "Bis 31.12.2026 Kleinunternehmer, keine Umsatzsteuer." : year === 2028 && liq.ueberhang ? `Die Zahlung für das 4. Quartal 2028 (${eur0(liq.ueberhang)}) fällt erst 2029 an. ` : ""}Der Kontostand ist hier nicht geführt: „Noch offen“ ist die Steuer, die schon entstanden, aber noch nicht gezahlt ist.</p>
          </div>

          <div className="card">
            <h3>Warnungen <span className="r">{open2} offen</span></h3>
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
        </div>
      </div>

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
                  <small>{pct1(share)} vom Ziel · nötiges Wachstum gegen {y - 1}: {sgn1(need)} % · {t >= z ? "erreicht" : `es fehlen ${eur0(z - t)}`}</small>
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
  // Vorbelegt mit dem jüngsten eingetragenen Monat; die Jahre reichen von 2025 bis 2028 (Ist-Monate 2027 und 2028 ersetzen dort den Plan).
  const latest = euer.reduce<Euer | null>((a, e) => (!a || e.jahr * 12 + e.monat > a.jahr * 12 + a.monat ? e : a), null);
  const [jahr, setJahr] = useState(latest?.jahr ?? 2026);
  const [monat, setMonat] = useState(latest?.monat ?? 0);
  const found = euer.find((e) => e.jahr === jahr && e.monat === monat);
  const counts = (y: number) => euer.filter((e) => e.jahr === y).length;
  return (
    <div className="card">
      <h3>EÜR-Zahlen und Datenstand</h3>
      <div className="pad">
        {[2025, 2026, 2027, 2028].filter((y) => y <= 2026 || counts(y) > 0).map((y) => (
          <div key={y} className="src"><b>EÜR {y}</b><span className="pill p-good">{counts(y)} Monate</span><span className="full">{euerStand(euer, y)}</span></div>
        ))}
        <div className="src"><b>Lexoffice-Anbindung</b><span className="pill p-mkt">geplant</span><span className="full">Erst EÜR-Zahlen von Hand eintragen, später Export oder Schnittstelle</span></div>
        <div className="grp">Monat eintragen oder ändern</div>
        <div className="euer-form">
          <label>Jahr<select value={jahr} onChange={(e) => setJahr(Number(e.target.value))}>{[2025, 2026, 2027, 2028].map((y) => <option key={y}>{y}</option>)}</select></label>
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
