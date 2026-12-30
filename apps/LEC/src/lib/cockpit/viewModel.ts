import type { SaleWindowKey } from "../parsing/date";
import { buildDashboardViewModel, type ArticleAggregate } from "../dashboard/viewModel";
import type { CostSettingsValues } from "../pricing/costSettings";
import { totalFixedYearly } from "../pricing/costEngine";
import { computeRunRateBands, type RunRateBands } from "./bands";
import { buildBridge, type Bridge } from "./bridge";
import { computeCapital, NO_PURCHASES, type CapitalFacts, type PurchaseFacts } from "./capital";
import { computeEkGap, type EkGap } from "./ekGap";
import { buildGuardrails, NO_CONTROLLING, type BulletGuardrail, type ControllingFacts } from "./guardrails";
import { sumAllWindows, type WindowSums } from "./windowSums";
import type { EinkaufSchnitt } from "../forecast/ampel";

export const WINDOW_OPTIONS: { key: SaleWindowKey; label: string; long: string }[] = [
  { key: "30", label: "30 T", long: "30 Tage" },
  { key: "90", label: "90 T", long: "90 Tage" },
  { key: "365", label: "365 T", long: "365 Tage" },
  { key: "all", label: "Lebenszeit", long: "Lebenszeit" },
];

export const DEFAULT_WINDOW: SaleWindowKey = "90";

export function parseWindowParam(raw: string | string[] | undefined): SaleWindowKey {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return WINDOW_OPTIONS.some((o) => o.key === v) ? (v as SaleWindowKey) : DEFAULT_WINDOW;
}

export interface ImportStatus {
  kind: string;
  label: string;
  createdAt: Date | null;
  windowFrom: Date | null;
  windowTo: Date | null;
  fileName: string | null;
}

export interface CockpitViewModel {
  window: SaleWindowKey;
  windowLabel: string;
  /** Summen des gewaehlten Fensters (inkl. ausgeblendeter Artikel). */
  current: WindowSums;
  bands: RunRateBands;
  bridge: Bridge;
  ekGap: EkGap;
  /** Controlling-Ampel aus EÜR und Forecast-Monatsplan (Quoten rollierend 3 Monate, Einkauf des Monats). */
  guardrails: BulletGuardrail[];
  capital: CapitalFacts;
  fixedYearly: number;
  /** Aktive Artikel mit bekanntem EK, deren Listen-VK unter der Mindestmarge liegt: die Entscheidung faellt im Sortiment (Link), hier nur die Zahl. */
  unterMindestmarge: number;
  imports: ImportStatus[];
  totals: { articles: number; active: number };
  /** Spielfilter (null = alle Spiele). */
  spiel?: import("../parsing/cardFilter").Spiel | null;
}

export interface CockpitInputs {
  aggregates: ArticleAggregate[];
  /** Mit ausgeblendeten Artikeln, nur fuer Shop-Summen. */
  sumAggregates?: ArticleAggregate[];
  costSettings: CostSettingsValues;
  window: SaleWindowKey;
  purchases?: PurchaseFacts;
  imports?: ImportStatus[];
  controlling?: ControllingFacts;
  euerEinkauf?: EinkaufSchnitt | null;
}

/**
 * Baut das Cockpit-View-Model AUF dem bestehenden Dashboard-View-Model auf: `buildDashboardViewModel` liefert die Sortiment-Zeilen (Preis-Status, EK,
 * Marktwert) -- das Cockpit rechnet nur Ableitungen (Baender, Bruecke, Kapital, Ampel) obendrauf. So stimmen beide Seiten per Konstruktion ueberein.
 */
export function buildCockpitViewModel(input: CockpitInputs): CockpitViewModel {
  const { aggregates, costSettings, window } = input;
  const dashboard = buildDashboardViewModel(aggregates, costSettings, input.sumAggregates);
  const sums = sumAllWindows(input.sumAggregates ?? aggregates);
  const bands = computeRunRateBands(sums);

  return {
    window,
    windowLabel: WINDOW_OPTIONS.find((o) => o.key === window)?.long ?? window,
    current: sums[window],
    bands,
    bridge: buildBridge(sums[window]),
    ekGap: computeEkGap(aggregates),
    guardrails: buildGuardrails(input.controlling ?? NO_CONTROLLING),
    capital: computeCapital(aggregates, dashboard.sortiment, input.purchases ?? NO_PURCHASES, input.euerEinkauf ?? null),
    fixedYearly: totalFixedYearly(costSettings),
    unterMindestmarge: dashboard.sortiment.filter((r) => r.active && !r.neverBought && r.priceStatus === "unter_min").length,
    imports: input.imports ?? [],
    totals: { articles: aggregates.length, active: aggregates.filter((a) => a.active).length },
  };
}
