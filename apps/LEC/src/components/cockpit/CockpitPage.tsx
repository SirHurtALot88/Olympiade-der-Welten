import type { CockpitViewModel } from "@/lib/cockpit/viewModel";
import type { CostSettingsValues } from "@/lib/pricing/costSettings";
import { BetriebszahlenCard } from "./BetriebszahlenCard";
import { AppShell } from "@/components/shell/AppShell";
import { WindowSwitch } from "./WindowSwitch";
import { KpiRow } from "./KpiRow";
import { BridgeCard } from "./BridgeCard";
import { ControllingCard } from "./ControllingCard";
import { TempoCard } from "./TempoCard";
import { CapitalCard } from "./CapitalCard";
import { SPIEL_NAMEN } from "@/lib/parsing/cardFilter";
import { dateDe, eur } from "./format";
import { GuthabenCard } from "./GuthabenCard";
import { AufEinenBlick } from "./AufEinenBlick";

/** Zusammenbau der Cockpit-Seite (Server Component). Reihenfolge = COCKPIT_V2_KONZEPT §3. */
export function CockpitPage({ vm, costSettings }: { vm: CockpitViewModel; costSettings: CostSettingsValues }) {
  const latestImport = vm.imports.reduce<Date | null>((acc, i) => (i.createdAt && (!acc || i.createdAt > acc) ? i.createdAt : acc), null);
  return (
    <AppShell
      title="Finanzen"
      subtitle={
        <>
          {vm.spiel ? `${SPIEL_NAMEN[vm.spiel]}: ` : ""}{vm.totals.articles.toLocaleString("de-DE")} Kartenartikel · {vm.totals.active.toLocaleString("de-DE")} aktiv · Datenstand{" "}
          {dateDe(latestImport)}
        </>
      }
      topbarRight={<WindowSwitch current={vm.window} spiel={vm.spiel ?? null} />}
      footer={
        <>
          <span className="ck-status">
            {vm.imports.length === 0 ? (
              <span>Noch kein Import — alle Module leer.</span>
            ) : (
              vm.imports.map((i) => (
                <span key={i.kind} title={i.fileName ?? undefined}>
                  <b>{i.label}</b> {dateDe(i.createdAt)}
                  {i.windowFrom && i.windowTo ? ` (${dateDe(i.windowFrom)}–${dateDe(i.windowTo)})` : ""}
                </span>
              ))
            )}
          </span>
          <span>Fixkosten {eur(vm.fixedYearly)}/Jahr aus den aktiven Kostensätzen</span>
        </>
      }
    >
      {vm.spiel && (
        <p className="ck-status" role="note">
          Gefiltert auf {SPIEL_NAMEN[vm.spiel]}: Umsatz, Einkauf und Deckungsbeiträge zählen nur dieses Spiel. Fixkosten, Kapital, Einkaufsplan und Guthaben sind nicht aufgeteilt und gelten für den ganzen Shop.
        </p>
      )}
      <AufEinenBlick vm={vm} />
      <GuthabenCard />
      <KpiRow vm={vm} />

      <div className="ck-grid">
        <BridgeCard bridge={vm.bridge} windowLabel={vm.windowLabel} />
        <ControllingCard guardrails={vm.guardrails} />
      </div>

      <div className="ck-grid">
        <TempoCard bands={vm.bands} />
      </div>

      <div className="ck-grid">
        <CapitalCard capital={vm.capital} />
      </div>

      <details className="ck-card" style={{ marginTop: 14 }}>
        <summary style={{ cursor: "pointer", padding: "12px 16px", fontWeight: 700, fontSize: 13 }}>Betriebszahlen je Jahr · 2022 bis 2026</summary>
        <BetriebszahlenCard settings={costSettings} />
      </details>
    </AppShell>
  );
}
