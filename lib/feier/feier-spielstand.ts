/**
 * ERINNERUNGSFOTOS AUS DEM SPIELSTAND (29.11., docs/design/saisonende-feier-bau-29-11.md).
 *
 * Zwei Wege zum SELBEN Datensatz, damit die Feier gleich aussieht, bevor und nachdem der Saisonabschluss sie ins Archiv schreibt:
 *   1. Beim Saisonabschluss (`createSeasonSnapshot`, vor dem Kaderumbau der neuen Saison): `erinnerungsfotosFuerSnapshot`.
 *   2. Direkt nach dem letzten Spieltag, bevor es einen Schnappschuss gibt (die Feier oeffnet sich von selbst): `baueErinnerungsfotosLive`.
 * Beide lesen Tabelle, Kader und Punkte aus denselben Quellen (`seasonState.standings`, `gameState.rosters`, `buildSeasonPointsLedger`).
 */
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { playoffErgebnisFuer } from "@/lib/season/auf-abstieg";
import type { GameState, SeasonSnapshotTeamRecord } from "@/lib/data/olyDataTypes";
import { feierAktiv } from "@/lib/feier/feier-regel";
import type { ErinnerungsFoto, FeierKaderSpieler, FeierTabellenZeile } from "@/lib/feier/feier-typen";
import { baueErinnerungsfotos } from "@/lib/feier/erinnerungsfoto";
import { getStaticPortraitUrl } from "@/lib/data/mediaAssets";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { buildSeasonPointsLedger, type SeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { saisonNummer } from "@/lib/foundation/transfer-window-zuordnung";
import { getLeagueLevel } from "@/lib/season/league-history";

/** `/portraits/abc.jpg` -> `abc`. */
function portraitStamm(pfad: string | null | undefined): string | null {
  // Nur echte Dateien unter /portraits/: eine API-Adresse endet auf die Spieler-Id, dazu gibt es kein Bild.
  if (!pfad || !pfad.startsWith("/portraits/")) return null;
  const datei = pfad.split("?")[0]!.split("/").pop() ?? "";
  const stamm = datei.replace(/\.[a-z0-9]+$/i, "");
  return stamm.length > 0 ? stamm : null;
}

/** Die Kader der Saison: wer am Saisonende im Kader steht, mit seinen Player Points aus dem Punkte-Buch. */
export function feierKaderFuer(gameState: GameState, ledger: SeasonPointsLedger): (teamId: string) => FeierKaderSpieler[] {
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeTeam = new Map<string, FeierKaderSpieler[]>();
  for (const eintrag of gameState.rosters) {
    const spieler = spielerNachId.get(eintrag.playerId);
    if (!spieler) continue;
    const summe = ledger.playerSummariesByPlayerId.get(eintrag.playerId);
    const liste = jeTeam.get(eintrag.teamId) ?? [];
    liste.push({
      playerId: eintrag.playerId,
      name: spieler.name,
      portraitStamm:
        portraitStamm(spieler.portraitUrl) ?? portraitStamm(spieler.portraitPath) ?? portraitStamm(getStaticPortraitUrl(spieler.id)),
      pp: Math.round((summe?.totalPoints ?? 0) * 10) / 10,
      einsaetze: summe?.appearances ?? 0,
    });
    jeTeam.set(eintrag.teamId, liste);
  }
  return (teamId) => jeTeam.get(teamId) ?? [];
}

/** Die Endtabelle der laufenden Saison aus `seasonState.standings` (Liga-lokaler Rang, wie der Schnappschuss ihn einfriert). */
export function feierTabelleAusStandings(gameState: GameState): FeierTabellenZeile[] {
  return gameState.teams.map((team) => {
    const standing = gameState.seasonState.standings?.[team.teamId] ?? null;
    return {
      teamId: team.teamId,
      teamCode: team.shortCode,
      teamName: team.name,
      // Ohne Liga-Trennung (aelterer Spielstand) gibt es nur eine Tabelle: sie gilt als Liga 1.
      liga: getLeagueLevel(ligaDerSaisonVon(gameState, team.teamId)) ?? 1,
      rank: standing?.rank ?? null,
      points: standing?.points ?? null,
    };
  });
}

/** Dieselbe Tabelle aus den eingefrorenen Zeilen des Schnappschusses (Liga der ABGESCHLOSSENEN Saison, nicht der Folgesaison). */
export function feierTabelleAusSchnappschuss(zeilen: readonly SeasonSnapshotTeamRecord[]): FeierTabellenZeile[] {
  return zeilen.map((z) => ({
    teamId: z.teamId,
    teamCode: z.teamCode,
    teamName: z.teamName,
    liga: getLeagueLevel(z.leagueTier) ?? 1,
    rank: z.rank,
    points: z.points,
  }));
}

function menschlicheTeams(gameState: GameState): string[] {
  const manuell = getManualControlTeamIds(gameState);
  return gameState.teams.filter((t) => manuell.has(t.teamId)).map((t) => t.teamId);
}

/** Beim Saisonabschluss: die Fotos fuer den Schnappschuss. Leer, wenn die Feier-Regel in dieser Saison aus ist. */
export function erinnerungsfotosFuerSnapshot(
  gameState: GameState,
  seasonId: string,
  endtabelle: readonly SeasonSnapshotTeamRecord[],
  ledger: SeasonPointsLedger,
): ErinnerungsFoto[] {
  // IDEMPOTENT: liegen fuer diese Saison schon Fotos im Archiv, bleiben sie, wie sie sind (auch bei einem spaeteren Neubau des Schnappschusses).
  const vorhanden = gameState.seasonState.seasonSnapshots?.find((s) => s.seasonId === seasonId)?.erinnerungsfotos;
  if (vorhanden && vorhanden.length > 0) return vorhanden;
  if (!feierAktiv(gameState) || gameState.season.id !== seasonId) return [];
  return baueErinnerungsfotos({
    saison: seasonId,
    nr: saisonNummer(seasonId),
    tabelle: feierTabelleAusSchnappschuss(endtabelle),
    kader: feierKaderFuer(gameState, ledger),
    menschlicheTeamIds: menschlicheTeams(gameState),
    playoff: playoffErgebnisFuer(gameState, seasonId),
  });
}

/** Direkt nach dem letzten Spieltag, noch ohne Schnappschuss: dieselben Fotos live aus dem Spielstand. */
export function baueErinnerungsfotosLive(gameState: GameState): ErinnerungsFoto[] {
  if (!feierAktiv(gameState)) return [];
  const seasonId = gameState.season.id;
  return baueErinnerungsfotos({
    saison: seasonId,
    nr: saisonNummer(seasonId),
    tabelle: feierTabelleAusStandings(gameState),
    kader: feierKaderFuer(gameState, buildSeasonPointsLedger(gameState, seasonId)),
    menschlicheTeamIds: menschlicheTeams(gameState),
    playoff: playoffErgebnisFuer(gameState, seasonId),
  });
}
