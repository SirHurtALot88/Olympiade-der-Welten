/**
 * AUSRUESTUNG: NACH DEM SPIELTAG (Phase 1a, 22.11.). Ein Aufruf nach dem Buchen eines Spieltags
 * (`legacy-matchday-result-apply-service.ts`, hinter den Siegpraemien):
 *
 *   1. Ruhm und Holztruhen-Gutscheine aus den gebuchten Disziplin-Ergebnissen (`bucheRuhmFuerSpieltag`),
 *   2. Platzierungs-Gutscheine zur Halbzeit und am Saisonende (`buchePlatzierungsGold`; Regel 2: je Liga mit Eisen und Ueberfliegern),
 *   3. Truhen-Gutscheine fuer Heldentaten (`ausruestung-helden.ts`, nur neue Spiele mit Saisonkalender),
 *   4. eine KI-Runde fuer KI-Teams und delegierte Menschen (Truhen oeffnen, waehlen, Lager halten).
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
import { bucheHeldenTruhen } from "@/lib/ausruestung/ausruestung-helden";

/**
 * Haelt die Belegung aller Teams fest, wie sie bei der Buchung dieses Spieltags war (Bauplan C4, Review 06.12.): der erste Commit
 * (D1) schreibt, spaetere Commits derselben matchdayResultId nie mehr. Bei Regel „attribute“ steht IMMER ein Eintrag (auch leer =
 * Marker „gebucht, nichts getragen“); nur Teams mit Getragenem tragen Inhalt. Wer in einem vorhandenen Eintrag fehlt, traegt nichts
 * (`belegungsQuelle`). Aufbewahrt werden alle Spieltage der laufenden Saison (jede Anzeige gebuchter Spieltage der Saison liest sie);
 * Schluessel anderer Saisons fallen beim naechsten Schreiben weg. Ohne Regel „attribute“ bleibt der Spielstand dieselbe Referenz.
 */
export function haltBelegungFest(gameState: GameState, matchdayId: string, env: Record<string, string | undefined> = process.env): GameState {
  const a = gameState.ausruestung;
  const saison = gameState.season?.id;
  if (!a || !saison) return gameState;
  const regel = ausruestungRegelFuer(gameState, matchdayId, env);
  if (!regel.besitz || regel.wirkung !== "attribute") return gameState;
  const schluessel = `${saison}|${matchdayId}`;
  if (a.schnappschuss?.[schluessel]) return gameState;
  const stand: NonNullable<typeof a.schnappschuss>[string] = {};
  for (const [teamId, t] of Object.entries(a.teams ?? {})) {
    if (!t.belegung || Object.keys(t.belegung).length === 0 || !(t.getragen ?? []).length) continue;
    stand[teamId] = { belegung: t.belegung, getragen: t.getragen ?? [] };
  }
  const behalten = Object.entries(a.schnappschuss ?? {}).filter(([k]) => k.startsWith(`${saison}|`));
  return { ...gameState, ausruestung: { ...a, schnappschuss: { ...Object.fromEntries(behalten), [schluessel]: stand } } };
}

export function bucheAusruestungNachSpieltag(gameState: GameState, matchdayResultId: string, env: Record<string, string | undefined> = process.env): GameState {
  const mr = (gameState.seasonState.matchdayResults ?? []).find((r) => r.id === matchdayResultId);
  if (!mr) return gameState;
  const regel = { ...ausruestungRegelFuer(gameState, mr.matchdayId, env), ruhm2: ruhmRegel2Aktiv(gameState, mr.matchdayId, env) };
  if (!regel.besitz) return gameState;

  // Phase 2: Teile von Spielern, die nicht mehr im Kader stehen (Verkauf, Vertragsende), zurueck ins Lager bzw. zerlegen.
  let aktuell = haltBelegungFest(raeumeAusruestungAuf(gameState), mr.matchdayId, env);
  aktuell = bucheRuhmFuerSpieltag(aktuell, matchdayResultId, env);
  aktuell = buchePlatzierungsGold(aktuell, env);
  if (!aktuell.ausruestung) return aktuell;
  // Ausruesten fuer den naechsten Spieltag erst, wenn BEIDE Seiten dieses Spieltags gebucht sind: bei der gestaffelten Buchung (D1, dann D2)
  // darf sich die Belegung zwischen den Seiten nicht aendern.
  const seiten = new Set((aktuell.seasonState.disciplineResults ?? []).filter((r) => r.matchdayResultId === matchdayResultId).map((r) => r.disciplineSide));
  const komplett = seiten.has("d1") && seiten.has("d2");
  // Heldentaten (P11) vor der KI-Runde, damit die KI den Gutschein gleich oeffnet. Braucht den ganzen Spieltag (Derby = Tagespunkte).
  if (komplett) aktuell = bucheHeldenTruhen(aktuell, matchdayResultId);
  for (const team of aktuell.teams) {
    if (!ausruestungSpieltDieKi(aktuell, team.teamId)) continue;
    aktuell = kiAusruestungsRunde(aktuell, team.teamId, regel, team.humanControlled, { ausruesten: komplett, env });
  }
  return aktuell;
}
