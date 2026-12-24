/**
 * Finanzkonzept V2, Stufe 2 ("Schraube C"): erwarteter Sponsor fuer den Planungs-Forecast der KI.
 *
 * Bisher bekamen alle drei Aufrufer von `planOrganicDraftForTeam` kein `forecast`, der Planer rechnete mit
 * `sponsorIncome = 0` und bremste sponsor-blind. Jetzt: `0,92 x terms.anchor` des laufenden Vertrags (der
 * Anker ist der Erwartungswert der Karte am Startrang; gemessen werden im Median 92 % davon ausgezahlt,
 * docs/design/ki-kaufverhalten-analyse-18-11.md Abschnitt 3). Ohne v3-Terms faellt es auf den
 * Umsatz-Schaetzer (`estimateTeamAnnualRevenue`) zurueck, ohne Vertrag auf 0 (altes Verhalten).
 *
 * KEIN harter Deckel (Chris, 18.11.: der alte Gehaltsdeckel hat die Teams "nur Mist kaufen" lassen): der
 * Wert fuettert nur die weiche Prognose (`projectCashFlow` -> Bleed-Druck im Kauf-/Stop-Nutzen).
 */

import { eigeneEinnahmenLautStand, geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { estimateTeamAnnualRevenue } from "@/lib/finance/loan-service";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { topfPlanungSponsor } from "@/lib/sponsors/sponsor-topf-planung";
import { getSponsorV3Terms } from "@/lib/sponsor/sponsor-v3-offer-service";

/** Gemessene Realisationsquote Auszahlung / Anker (Median ueber 93 Team-Laeufe). */
export const SPONSOR_REALISATION = 0.92;

/** A/B-Schalter: `OLY_KI_FORECAST_SPONSOR=0` laesst den Forecast bei 0 wie vor Finanzkonzept V2. */
export function istSponsorForecastAktiv(): boolean {
  return process.env.OLY_KI_FORECAST_SPONSOR !== "0";
}

/**
 * KI-KAUFPLANUNG (Draft-Adapter, einzige Stelle): wie `erwarteterSponsorFuerPlanung`, unter dem Topf-Stempel aber zusaetzlich mit den vom Topf
 * verdraengten Einnahmen (Tickets, Marketing, Medaillen, erwarteter Farb-Anteil). Die Planung zaehlt diese Posten sonst nirgends. Vorstand-Freigabe und
 * Kreditpruefung rufen bewusst die reine Fassung unten (nur Sponsor), damit nichts doppelt gezaehlt wird.
 */
export function erwarteterSponsorFuerKaufplanung(gameState: GameState, teamId: string): number {
  return gemerktJe("sponsor-kaufplanung", gameState, teamId, () => erwarteterSponsorFuerKaufplanungRoh(gameState, teamId));
}

/**
 * ALLE erwarteten Einnahmen (C je Saison): die Basis von Vorstand, Kreditpruefung, Geldverleiher und KI-Kauf. Mit der Geldregel (GELD_REST, 24.12.) sind das TV-Geld, fester Sponsor
 * UND die eigenen Plan-Einnahmen (Tickets, Marketing, Gebaeude, Medaillen, Farb-Partner, erwartete Boni und Vorstandspraemien), sonst nur der Sponsor wie bisher.
 */
export function erwarteteEinnahmenFuer(gameState: GameState, teamId: string): number {
  return Math.round((erwarteterSponsorFuerPlanung(gameState, teamId) + eigeneEinnahmenLautStand(gameState, teamId)) * 100) / 100;
}

function erwarteterSponsorFuerKaufplanungRoh(gameState: GameState, teamId: string): number {
  if (geldRestStandVon(gameState)) return erwarteteEinnahmenFuer(gameState, teamId);
  const topf = topfPlanungSponsor(gameState, teamId, { mitVerdraengtem: true });
  return topf != null ? topf : erwarteterSponsorFuerPlanung(gameState, teamId);
}

export function erwarteterSponsorFuerPlanung(gameState: GameState, teamId: string): number {
  // SPONSOR-TOPF (24.11.): die Planung rechnet mit der Vorab-Zusage (90 % des vorlaeufigen Grundbetrags, Leistungsteil 0), nach dem Stichtag mit dem Grundbetrag.
  const topf = topfPlanungSponsor(gameState, teamId);
  if (topf != null) return topf;
  const vertrag = getTeamSponsorContract(gameState, teamId);
  const anker = getSponsorV3Terms(vertrag)?.anchor;
  if (typeof anker === "number" && Number.isFinite(anker) && anker > 0) {
    return Math.round(anker * SPONSOR_REALISATION * 100) / 100;
  }
  const umsatz = estimateTeamAnnualRevenue(gameState, teamId);
  return umsatz > 0 ? Math.round(umsatz * 100) / 100 : 0;
}
