export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";
import {
  buildTeamControlSettingsMap,
  deriveChrisFrankyTeamIdsFromSettings,
} from "@/lib/foundation/team-control-settings";
import { resolveFoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/**
 * LEICHTE UEBERSICHT FUER DIE STARTSEITE (30.11., docs/design/neues-spiel-modern-30-11.md).
 *
 * Nur LESEN. Die Startseite braucht Liste, aktiven Spielstand und den Importstatus, aber keinen vollen Spielstand: der Weg ueber
 * `GET /api/singleplayer-state` materialisiert den ganzen aktiven Stand (ein Megabyte und mehr) nur fuer eine Namenszeile. Hier
 * wird genau eine Datei geladen (der aktive Spielstand, fuer Besitzer und Importbericht), alle anderen Zeilen bleiben Zusammenfassungen.
 * Geschrieben wird weiterhin nur ueber die vorhandenen Routen (`POST /api/singleplayer-state`, `POST /api/new-game`,
 * `POST /api/singleplayer-state/season-start-reset`), dort laufen Besitz- und Raumpruefungen.
 */
export async function GET() {
  const ownerId = await resolveSessionOwnerId();
  const persistence = createPersistenceService();
  const menschenJeSave = persistence.countHumanTeamsBySave?.() ?? {};
  const saves = persistence.listSaves().map((save) => ({
    saveId: save.saveId,
    name: save.name,
    status: save.status,
    createdAt: save.createdAt,
    updatedAt: save.updatedAt,
    createdBy: save.createdBy ?? null,
    scenarioMeta: save.scenarioMeta,
    menschenTeams: menschenJeSave[save.saveId] ?? 0,
    saveMode: resolveFoundationSaveMode(save),
  }));

  const aktiv = persistence.getActiveSave(ownerId);
  let aktivDetail: {
    saveId: string;
    chris: string[];
    franky: string[];
    ramona: string[];
    kiAnzahl: number;
    teamAnzahl: number;
    saisonId: string;
    spieltag: string;
    spieltagAnzahl: number;
  } | null = null;
  let importStatus: {
    spieler: number;
    teams: number;
    gemappt: number;
    warnungen: Array<{ type: string; message: string }>;
  } | null = null;

  if (aktiv) {
    const gs = aktiv.gameState;
    const einstellungen = buildTeamControlSettingsMap(gs.teams, gs.seasonState?.teamControlSettings);
    const { chrisTeamIds, frankyTeamIds, ramonaTeamIds } = deriveChrisFrankyTeamIdsFromSettings(gs.teams, einstellungen);
    aktivDetail = {
      saveId: aktiv.saveId,
      chris: chrisTeamIds,
      franky: frankyTeamIds,
      ramona: ramonaTeamIds,
      kiAnzahl: gs.teams.length - chrisTeamIds.length - frankyTeamIds.length - ramonaTeamIds.length,
      teamAnzahl: gs.teams.length,
      saisonId: gs.season?.id ?? "",
      spieltag: gs.matchdayState?.matchdayId ?? "",
      spieltagAnzahl: gs.season?.matchdayIds?.length ?? 0,
    };
    const bericht = gs.mappingReport;
    if (bericht) {
      importStatus = {
        spieler: bericht.importedPlayerCount,
        teams: bericht.teamCount,
        gemappt: bericht.matchedRosterCount,
        warnungen: (bericht.warnings ?? []).map((w) => ({ type: String(w.type), message: String(w.message) })),
      };
    }
  }

  return NextResponse.json({
    activeSaveId: aktiv?.saveId ?? null,
    saves,
    aktiv: aktivDetail,
    importStatus,
  });
}
