import type { CapitalFacts } from "@/lib/cockpit/capital";
import { Erklaerung } from "@/components/shell/Erklaerung";
import { dateDe, eur } from "./format";

/** Kapital & Einkaufstempo: was im Regal liegt und wie schnell Neues reinkommt. Das Verkaufstempo zeigt die Karte „Tempo“. */
export function CapitalCard({ capital }: { capital: CapitalFacts }) {
  const c = capital;
  const rows: { label: string; value: number | null; color: string; hint: string; empty?: string }[] = [
    {
      label: "Einkaufstempo LEC",
      value: c.purchasePerMonth,
      color: "var(--ck-s1)",
      hint: "Einkäufe laut Billbee-Abgleich, nur über den erfassten Zeitraum geteilt",
      empty: c.purchaseCoverageDays === null ? "keine Daten" : `erst ${c.purchaseCoverageDays} Tage erfasst`,
    },
    {
      label: c.euerEinkauf ? `Einkauf laut EÜR ${c.euerEinkauf.label}` : "Einkauf laut EÜR",
      value: c.euerEinkauf?.proMonat ?? null,
      color: "var(--faint)",
      hint: "Ø Wareneinkauf (Zeile 27) je Monat aus der EÜR",
    },
  ];
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0));

  return (
    <section className="ck-card ck-c12" aria-label="Kapital und Einkaufstempo">
      <div className="ck-h">
        <h2>Kapital &amp; Einkaufstempo</h2>
        <span className="ck-scope">Bestand (Artikelstamm) · Einkäufe (Billbee-Abgleich) · EÜR</span>
      </div>
      <div className="ck-body">
        {!c.stockImported ? (
          <div className="ck-empty">Kein Billbee-Artikelstamm importiert — Bestand und gebundenes Kapital sind unbekannt.</div>
        ) : (
          <div className="ck-facts">
            <Fact
              label="Gebundenes Kapital (EK)"
              value={eur(c.boundCapitalEk)}
              sub={`${c.articlesWithKnownCapital.toLocaleString("de-DE")} Artikel mit Bestand${c.capitalEstimatedByMarket > 0 ? ` · davon ${eur(c.capitalEstimatedByMarket)} nach Cardmarket-Marktwert, wo der EK fehlt` : ""}`}
            />
            <Fact
              label="Davon nicht bezifferbar"
              value={`${c.articlesStockWithoutEk.toLocaleString("de-DE")}`}
              unit="Artikel"
              sub={`${c.stockUnitsWithoutEk.toLocaleString("de-DE")} Stk auf Lager, weder EK noch Marktwert — fehlt oben`}
              tone="warn"
            />
            <Fact label="Potenzieller Umsatz (VK)" value={eur(c.potentialRevenueVk)} sub={`${c.stockUnits.toLocaleString("de-DE")} Stk × Listen-VK`} />
            <Fact
              label="Reichweite"
              value={c.reachMonths === null ? "—" : c.reachMonths.toLocaleString("de-DE", { maximumFractionDigits: 1 })}
              unit={c.reachMonths === null ? undefined : "Monate"}
              sub="gebundenes Kapital ÷ Wareneinsatz je Monat (365 T, nur Artikel mit EK)"
            />
            <Fact
              label="GMROI"
              value={c.gmroi === null ? "—" : c.gmroi.toLocaleString("de-DE", { maximumFractionDigits: 2 })}
              unit={c.gmroi === null ? undefined : "€ je € Kapital"}
              sub="DB I (365 T) ÷ gebundenes Kapital, Stichtag heute — nur Artikel mit EK"
            />
          </div>
        )}
        {c.stockImported && (
          <Erklaerung titel="Was fehlt in Reichweite und GMROI?">
            Reichweite und GMROI lassen {c.salesWithoutEkArticles.toLocaleString("de-DE")} Artikel mit Verkäufen ohne EK
            {c.salesWithoutEkRevenueShare === null ? "" : ` (${(c.salesWithoutEkRevenueShare * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % des Umsatzes)`} aus. Je mehr EK fehlt, desto besser sehen beide Zahlen aus, als sie sind. Das Kapital ist ein Stichtagswert (heute), der Wareneinsatz ein 365-Tage-Wert. Es gibt keinen belastbaren Vergleichswert für Einzelkarten, deshalb keine Ampel.
          </Erklaerung>
        )}
        <div className="ck-tempo" role="img" aria-label="Einkaufstempo in Euro je Monat">
          {rows.map((r) => (
            <div key={r.label} style={{ display: "contents" }} title={`${r.hint}: ${r.value === null ? (r.empty ?? "keine Daten") : eur(r.value)}`}>
              <div style={{ color: "var(--muted)", fontWeight: 500 }}>{r.label}</div>
              <div className="ck-tt">{r.value !== null && <i style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />}</div>
              <div className="ck-tv">{r.value === null ? (r.empty ?? "keine Daten") : `${eur(r.value)}/Mon`}</div>
            </div>
          ))}
        </div>
        <Erklaerung titel="Wie entsteht das Einkaufstempo?">
          {c.purchaseSince
            ? `Einkäufe sind erst seit ${dateDe(c.purchaseSince)} erfasst (${c.purchaseCoverageDays} Tage); die Monatsrate teilt nur durch diesen Zeitraum. `
            : "Einkäufe liefert noch kein Abgleich — das Einkaufstempo bleibt leer. "}
          Liegt der Einkauf dauerhaft über dem Wareneinsatz der Karte „Tempo“, wächst der Bestand — bei der EÜR mindert jeder Einkauf sofort den Jahresgewinn.
        </Erklaerung>
      </div>
    </section>
  );
}

function Fact({ label, value, unit, sub, tone }: { label: string; value: string; unit?: string; sub: string; tone?: "warn" }) {
  return (
    <div className="ck-fact" style={tone === "warn" ? { borderColor: "var(--warn)" } : undefined}>
      <div className="ck-fl" style={tone === "warn" ? { color: "var(--warn)" } : undefined}>
        {label}
      </div>
      <div className="ck-fv">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      <div className="ck-fs">{sub}</div>
    </div>
  );
}
