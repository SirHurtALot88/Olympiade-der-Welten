import type { BulletGuardrail } from "@/lib/cockpit/guardrails";
import { Erklaerung } from "@/components/shell/Erklaerung";
import { eur } from "./format";

const fmt = (g: BulletGuardrail, v: number): string => (g.unit === "%" ? `${v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %` : eur(v));

/**
 * Controlling-Ampel als Bullet Graphs (Few): dicker Ist-Balken, duenne Marken, getoente Kontextbaender. Die Werte kommen aus der EÜR (Quoten rollierend
 * drei Monate) und aus dem Forecast-Monatsplan (Einkauf des Monats), die Grenzen aus FORECAST_CONTROLLING_02_12.md §6 -- nichts davon ist hier einstellbar.
 */
export function ControllingCard({ guardrails }: { guardrails: BulletGuardrail[] }) {
  return (
    <section className="ck-card ck-c5" aria-label="Controlling-Ampel">
      <div className="ck-h">
        <h2>Ampel: Quoten und Einkauf</h2>
        <span className="ck-scope">EÜR rollierend 3 Monate · Forecast-Monatsplan</span>
      </div>
      <div className="ck-body">
        {guardrails.map((g) => (
          <Bullet key={g.key} g={g} />
        ))}
        <p className="ck-note">
          Umsatz gegen die 25.000-€-Grenze und das Jahresergebnis stehen im <a href="/forecast">Forecast</a>, nicht hier.
        </p>
      </div>
    </section>
  );
}

function Bullet({ g }: { g: BulletGuardrail }) {
  const span = g.axisMax - g.axisMin || 1;
  const x = (v: number) => Math.max(0, Math.min(100, ((v - g.axisMin) / span) * 100));
  const zero = x(0);
  const value = g.value;
  const markerTitle = g.markers.map((m) => `${m.label} ${fmt(g, m.value)}`).join(" · ");

  return (
    <div className="ck-bullet">
      <div className="ck-bh">
        <b>{g.title}</b>
        <span className={`ck-bv ck-${g.tone}`}>{value === null ? "—" : fmt(g, value)}</span>
      </div>
      <div className="ck-bt" role="img" aria-label={`${g.title}: ${value === null ? "keine Daten" : fmt(g, value)}; ${markerTitle}`} title={markerTitle}>
        {g.bands.map((b, i) => {
          const from = Number.isFinite(b.from) ? b.from : g.axisMin;
          const to = Number.isFinite(b.to) ? b.to : g.axisMax;
          const l = x(from);
          const r = x(to);
          if (r <= l) return null;
          return <span key={i} className={`ck-band ck-${b.tone}`} style={{ left: `${l}%`, width: `${r - l}%` }} title={b.label} />;
        })}
        {value !== null && <span className="ck-ist" style={{ left: `${zero}%`, width: `${Math.max(0, x(value) - zero)}%` }} title={`Ist ${fmt(g, value)}`} />}
        {g.markers.map((m, i) => (
          <span key={m.label} className={`ck-mk${i > 0 ? " ck-thin" : ""}`} style={{ left: `${x(m.value)}%` }} title={`${m.label}: ${fmt(g, m.value)}`} />
        ))}
      </div>
      <div className="ck-bl">
        {g.markers.map((m) => (
          <span key={m.label}>
            <i />
            {m.label} {fmt(g, m.value)}
          </span>
        ))}
      </div>
      {value === null && g.emptyHinweis ? <div className="ck-basis">{g.emptyHinweis}</div> : null}
      <Erklaerung titel="Datenbasis">{g.basisHinweis}</Erklaerung>
    </div>
  );
}
