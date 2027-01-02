import type { FoundationMatchdayAutoRunSummary } from "@/lib/foundation/tabs/foundation-page-types";

/**
 * Lehnt der Server die Buchung vor dem Lauf ab (z. B. 409 `kalender_woche_offen`), kommt keine `summary`, nur `blockingReasons`. Ohne diese
 * Übersetzung ging der Grund verloren: die Arena sagte nur „noch nicht gebucht“ (Testspiel 02.01.).
 */
export function abgelehnterSpieltagslauf(antwort: { blockingReasons?: unknown }): FoundationMatchdayAutoRunSummary | null {
  const gruende = Array.isArray(antwort.blockingReasons) ? antwort.blockingReasons.filter((g): g is string => typeof g === "string" && g.length > 0) : [];
  if (gruende.length === 0) return null;
  return { blockingReasons: gruende, steps: [], summary: { standingsApplyAllowed: false } } as unknown as FoundationMatchdayAutoRunSummary;
}
