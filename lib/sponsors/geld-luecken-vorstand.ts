/**
 * GELD_LUECKEN (28.12., Doku `docs/regeln/geld-rest.md`): wie weit die Vorstandsziele einer abgeschlossenen Saison hinter dem Plan der Geldregel lagen (positiv = weniger
 * gezahlt als geplant, negativ = mehr). Geht in der Folgesaison in den gemeinsamen Topf (TV-Geld und Sponsor), nie je Klub: wer seine Ziele schafft, behaelt den Vorteil.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { geldPlanKostenFuer } from "@/lib/resolve/geld-plan-kosten";
import { EINNAHMEN_FANS, einnahmenFansAktivFuer } from "@/lib/resolve/einnahmen-fans";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { GELD_REST } from "@/lib/sponsors/geld-rest-modell";
import { sponsorLigaVon } from "@/lib/sponsors/sponsor-topf-eingaben";

/** Die geplante Vorstandspraemie je Klub und Liga (ab Saison 2 mit Stempel `geldPlanKosten` der gemessene Wert). */
export function geplanteVorstandPraemie(gameState: GameState): Record<1 | 2, number> {
  const folge = geldPlanKostenFuer(gameState) === "neu" && parseSeasonNumber(gameState.seasonState.seasonId) >= 2;
  if (folge) return GELD_REST.vorstandPraemieFolgeJeTeam;
  return einnahmenFansAktivFuer(gameState) ? EINNAHMEN_FANS.vorstandPraemieSaison1 : GELD_REST.vorstandPraemieJeTeam;
}

/** 0, wenn die Saison nicht nach der Geldregel geplant oder die Ziele nicht abgerechnet wurden. */
export function vorstandAusgleichDerSaison(gameState: GameState): number {
  const seasonId = gameState.seasonState.seasonId;
  if (geldRestFuer(gameState) !== "neu" || gameState.seasonState.geldRestStand?.seasonId !== seasonId) return 0;
  const logs = (gameState.seasonState.objectiveRewardApplyLogs ?? []).filter((log) => log.seasonId === seasonId);
  if (logs.length === 0) return 0;
  const praemie = geplanteVorstandPraemie(gameState);
  const geplant = gameState.teams.reduce((a, t) => a + praemie[sponsorLigaVon(gameState, t.teamId) as 1 | 2], 0);
  const gezahlt = logs.reduce((a, log) => a + Object.values(log.payload.cashDeltaByTeamId ?? {}).reduce((b, w) => b + w, 0), 0);
  return Math.round((geplant - gezahlt) * 10) / 10;
}
