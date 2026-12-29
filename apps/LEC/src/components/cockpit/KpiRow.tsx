import type { CockpitViewModel } from "@/lib/cockpit/viewModel";
import { eur, eurCents, pct } from "./format";

/**
 * KPI-Leiste (COCKPIT_V2_KONZEPT §4 Module 1–5). Das Tempo je Zeitband steht nur einmal, in der Karte „Tempo“ (keine Mini-Baender mehr in den Kacheln).
 */
export function KpiRow({ vm }: { vm: CockpitViewModel }) {
  const w = vm.current;
  const dbIIPct = w.revenueNetto > 0 ? w.dbII / w.revenueNetto : 0;
  const dbIPct = w.revenueNetto > 0 ? w.dbI / w.revenueNetto : 0;
  const dbIIIPct = w.revenueNetto > 0 ? w.dbIII / w.revenueNetto : 0;
  const gap = vm.ekGap;

  return (
    <section className="ck-kpis" aria-label="Kennzahlen">
      <Tile label="Umsatz" scope={vm.windowLabel} value={eur(w.revenue + (w.versand ?? 0))} sub={`${w.articlesWithSales} Artikel mit Verkauf${(w.versand ?? 0) > 0 ? ` · inkl. ${eur(w.versand ?? 0)} Käuferversand` : ""}`} />

      <Tile label="Verkäufe" scope={vm.windowLabel} value={w.qty.toLocaleString("de-DE")} unit="Stk" sub={`Ø VK ${eurCents(w.qty > 0 ? w.revenue / w.qty : 0)}`} />

      <Tile label="Marge nach Gebühren (DB II)" scope={vm.windowLabel} value={pct(dbIIPct, 1)} sub={`DB I ${pct(dbIPct, 1)} · DB II ${eur(w.dbII)}`}>
        <div className="ck-sub" style={{ marginTop: 8 }}>
          <a href="/sortiment?aufgabe=preis" title="Aktive Artikel mit bekanntem EK, deren Listen-VK unter der Mindestmarge liegt. Die Entscheidung fällt im Sortiment.">
            {vm.unterMindestmarge.toLocaleString("de-DE")} Artikel unter Mindestmarge →
          </a>
        </div>
      </Tile>

      <Tile
        label="Übrig nach allen Kosten (DB III)"
        scope={vm.windowLabel}
        value={eur(w.dbIII)}
        tone={w.qty === 0 ? undefined : w.dbIII >= 0 ? "good" : "crit"}
        sub={`${pct(dbIIIPct, 1)} vom Umsatz · nach Fixkostenanteil ${eur(w.fixedCostShare)}`}
      />

      <Tile
        label="Artikel ohne EK"
        scope="Datenlücke"
        tone="warn"
        value={gap.missingActive.toLocaleString("de-DE")}
        unit="Artikel"
        sub={`${pct(gap.shareOfActive)} der ${gap.activeTotal.toLocaleString("de-DE")} aktiven · ${pct(gap.shareOfRevenue90)} des 90-T-Umsatzes (${eur(gap.revenue90Missing)})${gap.neverBoughtActive > 0 ? ` · ohne ${gap.neverBoughtActive.toLocaleString("de-DE")} noch nie eingekaufte` : ""}`}
      >
        <div className="ck-sub" style={{ marginTop: 8 }}>
          {gap.missingActiveWithSales90.toLocaleString("de-DE")} davon in 90 T verkauft — dort ist jede Marge eine Phantomzahl.
        </div>
      </Tile>
    </section>
  );
}

function Tile({
  label,
  scope,
  value,
  unit,
  sub,
  tone,
  children,
}: {
  label: string;
  scope: string;
  value: string;
  unit?: string;
  sub: string;
  tone?: "good" | "crit" | "warn";
  children?: React.ReactNode;
}) {
  return (
    <div className={`ck-card ck-tile${tone ? ` ck-${tone}` : ""}`}>
      <div className="ck-lab">
        {label} <span style={{ color: "var(--faint)", fontWeight: 500 }}>· {scope}</span>
      </div>
      <div className="ck-val">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      <div className="ck-sub">{sub}</div>
      {children}
    </div>
  );
}
