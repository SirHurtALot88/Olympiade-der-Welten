import { formatNlMoney } from "@/components/foundation/new-look/nl-format";
import { formatNlNumber } from "@/components/foundation/new-look/nl-tones";
import type { ExpectedSellValueEntry } from "@/lib/market/transfermarkt-expected-sell-value";

/**
 * VK-Anzeige der Kader-Portraitkarte (Teams-Ansicht) — DIESELBE Definition wie die
 * "VK-Wert"-Spalte der Spielerliste (`FoundationPlayersTableNewLook.tsx`, Spalte `sellValue`):
 * Brutto-Verkaufspreis (Marktwert × Verkaufsfaktor), NICHT der Netto-Erlös.
 *
 * BEFUND (Chris, Portraitkarte zeigte 30,4 statt Brutto 41,14 oder Netto 12,34 für denselben
 * Spieler): die Karte griff auf `ExpectedSellValueEntry.expectedSellValue` (Netto = Brutto minus
 * Rest-Buyout) zu, während die Spielerliste `grossSalePrice` (Brutto) zeigt — zwei verschiedene
 * Felder DESSELBEN Objekts, macht zwei verschiedene Zahlen für denselben Spieler zur gleichen
 * Zeit. Die konkret gemeldete Zahl 30,4 ließ sich am synchronisierten Spielstand mit KEINEM der
 * beiden Felder exakt reproduzieren (Brutto 41,14 / Buyout 28,80 / Netto 12,34) — das Live-Spiel
 * ist zwischen Screenshot und Sync weitergelaufen (der Buyout hängt am Vertragsjahr-Fortschritt,
 * `resolveElapsedContractSeasonsForBuyout`). Die Rechenkette selbst (erst Marktwert × Faktor,
 * DANN Buyout abziehen) ist aber genau die, die auch hier gilt — siehe
 * `buildTransfermarktSaleFactorBreakdown` (lib/market/transfermarkt-sale-factor.ts) und
 * `resolveTransfermarktSellProceeds` (lib/market/transfermarkt-sell-proceeds.ts).
 *
 * Buyout und Netto bleiben trotzdem sichtbar — nur nicht mehr als Hauptzahl, sondern im Tooltip.
 */
export type TeamsPortraitSellValueDisplay = {
  /** = entry.grossSalePrice — dieselbe Zahl wie `row.sellPreview.grossSalePrice` in der Spielerliste. */
  vkValue: number;
  /** VK minus Marktwert — der Aufschlag/Abschlag des Verkaufsfaktors. `null` ohne Marktwert. */
  vkDeltaVsMarketValue: number | null;
  tooltip: string;
};

export function resolveTeamsPortraitSellValueDisplay(input: {
  entry: Pick<ExpectedSellValueEntry, "grossSalePrice" | "buyoutCost" | "expectedSellValue">;
  marketValue: number | null;
}): TeamsPortraitSellValueDisplay {
  const { entry, marketValue } = input;
  const vkValue = entry.grossSalePrice;
  const vkDeltaVsMarketValue = marketValue != null && Number.isFinite(marketValue) ? vkValue - marketValue : null;

  const tooltip =
    `VK — erwarteter Verkaufspreis = Marktwert × Verkaufsfaktor (Brutto), Hauptzahl der MW-Anzeige, in Klammern VK − MW.` +
    (entry.buyoutCost > 0
      ? ` Rest-Buyout ${entry.buyoutCost.toFixed(2)} C noch offen → Netto bei Verkauf jetzt ${entry.expectedSellValue.toFixed(2)} Mio.`
      : ` Kein offener Buyout mehr — Netto bei Verkauf jetzt entspricht dem Brutto.`);

  return { vkValue, vkDeltaVsMarketValue, tooltip };
}

/**
 * EINE Rechenstelle der MW-Anzeige (Chris, 28.11.: „MW = aktueller VK und in Klammern die Diff zum normalen MW“).
 *
 * Wo bei einem Spieler „MW“ steht, ist die Hauptzahl der aktuelle Verkaufspreis (VK, Brutto, aus
 * `ExpectedSellValueEntry.grossSalePrice`) und dahinter in Klammern VK − Marktwert, gruen bei positiv, rot bei negativ,
 * z. B. „45,1 C (+10,5)“. Die Trainings-Aenderung des MW steht nicht mehr dabei.
 *
 * REGEL FUER FREMDE SPIELER: Marktwert ist immer exakt sichtbar (Scouting-Nebel), der VK gilt nur fuer die eigenen
 * Spieler (Team `humanControlled`). Bei fremden Spielern (und ohne VK-Eintrag, z. B. Free Agents) bleibt die Hauptzahl
 * der Marktwert, ohne Klammer. Alle Anzeigen (Kader-Karte, Liste & Vertraege, Spielerliste, Teamprofil) UND die
 * Sortierung der MW-Spalte lesen diese Funktion — die Sortierung folgt damit der gezeigten Zahl.
 */
export type MwVkAnzeige = {
  /** Die gezeigte Hauptzahl: VK (eigene Spieler mit VK-Eintrag), sonst der Marktwert. */
  zahl: number | null;
  /** VK − MW; `null`, wenn kein VK gezeigt wird oder der Marktwert fehlt. */
  differenz: number | null;
  /** `true`, wenn die Hauptzahl der VK ist. */
  istVk: boolean;
};

export function resolveMwVkAnzeige(input: {
  marketValue: number | null | undefined;
  vkBrutto: number | null | undefined;
  /** Eigener Spieler (VK sichtbar)? Fremde Spieler zeigen den Marktwert. */
  vkSichtbar: boolean;
}): MwVkAnzeige {
  const mw = input.marketValue != null && Number.isFinite(input.marketValue) ? input.marketValue : null;
  const vk = input.vkBrutto != null && Number.isFinite(input.vkBrutto) ? input.vkBrutto : null;
  if (!input.vkSichtbar || vk == null) {
    return { zahl: mw, differenz: null, istVk: false };
  }
  return { zahl: vk, differenz: mw != null ? vk - mw : null, istVk: true };
}

/** Klammertext und Farbklasse der Differenz, z. B. „(+10,5)“; bei |Differenz| < 0,05 nichts (Rauschen). */
export function formatMwVkDifferenz(differenz: number | null | undefined): { delta: string | null; deltaClass: string } {
  if (differenz == null || !Number.isFinite(differenz) || Math.abs(differenz) < 0.05) {
    return { delta: null, deltaClass: "" };
  }
  return {
    delta: `(${differenz > 0 ? "+" : ""}${formatNlNumber(differenz, 1)})`,
    deltaClass: differenz > 0 ? "text-positive" : "text-negative",
  };
}

/** Hauptzahl der Kader-Portraitkarte und der Tabelle „Liste & Vertraege“: VK bzw. (fremd) Marktwert. */
export function buildTeamsPortraitMwValueText(input: {
  marketValue: number | null;
  sellValueDisplay: TeamsPortraitSellValueDisplay | null;
}): string {
  const anzeige = resolveMwVkAnzeige({
    marketValue: input.marketValue,
    vkBrutto: input.sellValueDisplay?.vkValue,
    vkSichtbar: input.sellValueDisplay != null,
  });
  return anzeige.zahl == null ? "—" : formatNlMoney(anzeige.zahl);
}

/** Die farbige Klammer-Differenz VK − MW hinter der Hauptzahl (dieselbe Zahl wie `vkDeltaVsMarketValue`). */
export function buildTeamsPortraitMwDelta(sellValueDisplay: TeamsPortraitSellValueDisplay | null): { delta: string | null; deltaClass: string } {
  return formatMwVkDifferenz(sellValueDisplay?.vkDeltaVsMarketValue);
}
