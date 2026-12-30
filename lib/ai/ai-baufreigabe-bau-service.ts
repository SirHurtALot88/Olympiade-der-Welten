import type { GameState } from "@/lib/data/olyDataTypes";
import { kaderSparkurs } from "@/lib/contracts/kader-ersatz";
import { buildAiTeamManagementPreview } from "@/lib/ai/ai-team-management-preview-service";
import { kiBaugeldFuerTeam } from "@/lib/ai/ki-gebaeude-luxus";
import { kiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste-lesen";
import { bauzeitAktiv, bauzeitFuerStufe, bauzeitPasstInSaison, leseGebaeudeBau } from "@/lib/facilities/facility-bauzeit";
import { applyFacilityUpgrade, previewFacilityUpgrade } from "@/lib/facilities/facility-upgrade-service";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { berechneVorstandBudgetStand, lesVorstandZustand } from "@/lib/finance/vorstand-budgetfreigabe";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { createCaptureBatchPersistence } from "@/lib/persistence/capture-batch-persistence";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { baufreigabeWirktFuer } from "@/lib/resolve/vorstand-baufreigabe";

/**
 * KI NUTZT DIE BAUFREIGABE DES KASSENSTURZES (13.12., Konzept `docs/design/vorstand-baufreigabe-konzept-13-12.md`, Abschnitt 7).
 *
 * Direkt nach dem Kassensturz (Spieltag 5, 10, 15) prueft jedes KI-Team (und jedes Menschen-Team mit delegiertem Bereich „Gebaeude“) seine
 * Baufreigabe und baut HOECHSTENS EINE Stufe. Die Wahl kommt aus dem vorhandenen Gebaeude-Plan der KI (`buildAiTeamManagementPreview`, Score nach
 * GM-Vorliebe); bezahlt wird ueber `previewFacilityUpgrade`/`applyFacilityUpgrade`, also mit derselben harten Pruefung wie beim Menschen
 * (Vorstands-Freigabe, Kasse, Bauzeit). Bedingungen:
 *   - nur was nach der Bauzeit noch vor dem letzten Spieltag fertig wird (`bauzeitPasstInSaison`); sonst spart die KI die Freigabe fuer den naechsten Kassensturz auf;
 *   - hat der Kaufplaner Ziele auf der Merkliste, verbaut die KI hoechstens die Haelfte der Saison-Baufreigabe (so baut sie sich den Sommer nicht zu);
 *   - nur Stufen, die sich ueber die Baufreigabe bezahlen lassen (Kosten <= nutzbare Baufreigabe), nie aus dem Transfertopf.
 * Menschen ohne Delegation bleiben unberuehrt. Die Bitten im Vorstandsgespraech (PR 2) gehoeren nicht hierher.
 */

export type KiBaufreigabeBauErgebnis = {
  teamsGeprueft: number;
  gebaut: Array<{ teamId: string; facilityId: FacilityId; vonStufe: number; aufStufe: number; kosten: number }>;
  aufgespart: string[];
  uebersprungenMensch: number;
};

/** Welche Stufe baut das Team? Rein auf dem Spielstand; `null`, wenn nichts passt. Fuer Tests und Messskripte exportiert. */
export function waehleKiBauAusBaufreigabe(
  gameState: GameState,
  teamId: string,
): { facilityId: FacilityId; kosten: number } | { aufsparen: true } | null {
  // KADER_ERSATZ, Notbremse: im Sparkurs wird nicht gebaut.
  if (kaderSparkurs(gameState, teamId)) return null;
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  if (!stand.gedeckelt || stand.bau.nutzbar < 0.1) return null;
  const plan = buildAiTeamManagementPreview(gameState, teamId)?.buildingPlan ?? [];
  const merklisteZiele = kiMerklisteFuerTeam(gameState, teamId).length > 0;
  const freigabeGrenze = merklisteZiele ? Math.min(stand.bau.nutzbar, Math.max(0, 0.5 * stand.bau.gesamt - stand.bau.verbaut)) : stand.bau.nutzbar;
  // Gebaeude als Luxus (Stempel `geldVerteilung`): erst der Kader und ein Puffer.
  const grenze = Math.min(freigabeGrenze, kiBaugeldFuerTeam(gameState, teamId) ?? Number.POSITIVE_INFINITY);
  const kandidaten = plan
    .filter((row) => row.action === "upgrade_existing" || row.action === "build_new")
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  let passtNurNichtInSaison = false;
  for (const row of kandidaten) {
    if (row.cost <= 0 || row.cost > grenze + 1e-9) continue;
    if (leseGebaeudeBau(gameState, teamId, row.buildingType) != null) continue;
    if (bauzeitAktiv(gameState) && !bauzeitPasstInSaison(gameState, bauzeitFuerStufe(row.currentLevel + 1))) {
      passtNurNichtInSaison = true;
      continue;
    }
    return { facilityId: row.buildingType, kosten: row.cost };
  }
  return passtNurNichtInSaison ? { aufsparen: true } : null;
}

/** Hat das Team an GENAU diesem Spieltag einen Kassensturz mit Freigabe gebucht? */
function hatNeueFreigabe(gameState: GameState, teamId: string, matchdayId: string): boolean {
  const t = lesVorstandZustand(gameState, teamId).baufreigabe?.termine ?? [];
  return t.some((e) => e.matchdayId === matchdayId && e.betrag > 0);
}

export function bauKiAusBaufreigabeBeiKassensturz(input: { saveId: string; matchdayId: string; persistence?: PersistenceService }): KiBaufreigabeBauErgebnis {
  const basePersistence = input.persistence ?? createPersistenceService();
  const ergebnis: KiBaufreigabeBauErgebnis = { teamsGeprueft: 0, gebaut: [], aufgespart: [], uebersprungenMensch: 0 };
  const seed = basePersistence.getSaveById(input.saveId);
  if (!seed || !baufreigabeWirktFuer(seed.gameState, input.matchdayId)) return ergebnis;
  const deferred = createCaptureBatchPersistence({ delegate: basePersistence, saveId: input.saveId, seed });
  const persistence = deferred.persistence;
  let save: PersistedSaveGame = seed;
  const kontrolle = buildTeamControlSettingsMap(save.gameState.teams, save.gameState.seasonState.teamControlSettings);

  for (const team of save.gameState.teams) {
    // Nur Teams, die an diesem Termin etwas bekommen haben, oder die aus frueherer Freigabe noch etwas offen haben, werden geprueft.
    if (!hatNeueFreigabe(save.gameState, team.teamId, input.matchdayId)) continue;
    const einstellung = kontrolle[team.teamId];
    const modus = einstellung?.controlMode ?? "manual";
    const delegiert = modus === "manual" && isBereichDelegiert(einstellung, "gebaeude");
    if (modus !== "ai" && !delegiert) {
      ergebnis.uebersprungenMensch += 1;
      continue;
    }
    ergebnis.teamsGeprueft += 1;
    const wahl = waehleKiBauAusBaufreigabe(save.gameState, team.teamId);
    if (!wahl) continue;
    if ("aufsparen" in wahl) {
      ergebnis.aufgespart.push(team.teamId);
      continue;
    }
    const vorschau = previewFacilityUpgrade(save, team.teamId, wahl.facilityId);
    if (!vorschau.ok || !vorschau.confirmToken) continue;
    const angewendet = applyFacilityUpgrade(save, team.teamId, wahl.facilityId, vorschau.confirmToken, undefined, persistence);
    if (!angewendet.applied) continue;
    save = angewendet.save ?? persistence.getSaveById(save.saveId) ?? save;
    ergebnis.gebaut.push({ teamId: team.teamId, facilityId: wahl.facilityId, vonStufe: vorschau.currentLevel ?? 0, aufStufe: vorschau.nextLevel ?? 0, kosten: vorschau.upgradeCost ?? wahl.kosten });
  }

  deferred.flush();
  return ergebnis;
}
