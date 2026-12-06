/**
 * AUSRUESTUNG: NACH DEM SPIELTAG (Phase 1a, 22.11.). Ein Aufruf nach dem Buchen eines Spieltags
 * (`legacy-matchday-result-apply-service.ts`, hinter den Siegpraemien):
 *
 *   1. Ruhm und Holztruhen-Gutscheine aus den gebuchten Disziplin-Ergebnissen (`bucheRuhmFuerSpieltag`),
 *   2. Platzierungs-Gutscheine zur Halbzeit und am Saisonende (`buchePlatzierungsGold`; Regel 2: je Liga mit Eisen und Ueberfliegern),
 *   3. eine KI-Runde fuer KI-Teams und delegierte Menschen (Truhen oeffnen, waehlen, Lager halten).
 *
 * Nur Battle-Spielstaende mit aktivem Besitz (Regel-Stempel). Ohne Regel, im Manager-Modus oder bei der Notbremse bleibt der
 * Spielstand EXAKT der, der hereinkam (dieselbe Referenz): Phase 1a veraendert die Wertung nicht.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ruhmRegel2Aktiv } from "@/lib/resolve/ruhm-regel";
import { ausruestungRegelFuer } from "@/lib/ausruestung/ausruestung-regel";
import { kiAusruestungsRunde, ausruestungSpieltDieKi } from "@/lib/ausruestung/ausruestung-ki";
import { bucheRuhmFuerSpieltag, buchePlatzierungsGold } from "@/lib/ausruestung/ausruestung-ruhm";
import { raeumeAusruestungAuf } from "@/lib/ausruestung/ausruestung-ausruesten";

export function bucheAusruestungNachSpieltag(gameState: GameState, matchdayResultId: string, env: Record<string, string | undefined> = process.env): GameState {
  const mr = (gameState.seasonState.matchdayResults ?? []).find((r) => r.id === matchdayResultId);
  if (!mr) return gameState;
  const regel = { ...ausruestungRegelFuer(gameState, mr.matchdayId, env), ruhm2: ruhmRegel2Aktiv(gameState, mr.matchdayId, env) };
  if (!regel.besitz) return gameState;

  // Phase 2: Teile von Spielern, die nicht mehr im Kader stehen (Verkauf, Vertragsende), zurueck ins Lager bzw. zerlegen.
  let aktuell = raeumeAusruestungAuf(gameState);
  aktuell = bucheRuhmFuerSpieltag(aktuell, matchdayResultId, env);
  aktuell = buchePlatzierungsGold(aktuell, env);
  if (!aktuell.ausruestung) return aktuell;
  // Ausruesten fuer den naechsten Spieltag erst, wenn BEIDE Seiten dieses Spieltags gebucht sind: bei der gestaffelten Buchung (D1, dann D2)
  // darf sich die Belegung zwischen den Seiten nicht aendern.
  const seiten = new Set((aktuell.seasonState.disciplineResults ?? []).filter((r) => r.matchdayResultId === matchdayResultId).map((r) => r.disciplineSide));
  const komplett = seiten.has("d1") && seiten.has("d2");
  for (const team of aktuell.teams) {
    if (!ausruestungSpieltDieKi(aktuell, team.teamId)) continue;
    aktuell = kiAusruestungsRunde(aktuell, team.teamId, regel, team.humanControlled, { ausruesten: komplett });
  }
  return aktuell;
}
