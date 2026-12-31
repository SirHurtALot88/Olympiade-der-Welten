import type { GameState } from "@/lib/data/olyDataTypes";
import type { MatchdayTeamLineupReadiness } from "@/lib/foundation/matchday-arena-readiness";
import { buildTeamControlSettingsMap, getTeamOwner, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";

/**
 * AUF WEN WARTET DIE ARENA? (25.12., Chris: „wofür soll der screen noch sein? wenn danach eh noch laden kommt“)
 *
 * Nur Menschen halten den Spieltag auf. KI-Klubs stellen beim Abgeben bzw. beim Öffnen der Arena selbst auf: das ist Ladezeit im
 * Vorraum, kein Warten auf jemanden. Die Tafel „Vor dem Anpfiff“ erscheint deshalb nur noch, wenn hier etwas offen ist.
 */
export type OffeneMenschen = {
  /** Eigene Teams (Besitzer des aktiven Teams), deren Einsatzliste noch nicht steht. */
  eigeneTeams: MatchdayTeamLineupReadiness[];
  /** Mitspieler, auf die gewartet wird, je Name einmal. */
  mitspieler: string[];
};

export function ermittleOffeneMenschen(
  gameState: GameState,
  offeneTeams: readonly MatchdayTeamLineupReadiness[],
  eigenesTeamId: string | null | undefined,
): OffeneMenschen {
  const einstellungen = buildTeamControlSettingsMap(gameState.teams ?? [], gameState.seasonState?.teamControlSettings);
  const eigenerBesitzer = eigenesTeamId ? getTeamOwner(einstellungen[eigenesTeamId]) : null;
  // Festgelegt ist fest: eine gesperrte Abgabe wartet auf nichts mehr, auch wenn der Browser die Formkarten-Stände noch nicht
  // nachgeladen hat (sonst blitzt die Tafel direkt nach dem Abgeben auf).
  const festgelegt = new Set(
    (gameState.seasonState?.lineupDrafts ?? [])
      .filter(
        (entwurf) =>
          entwurf.seasonId === gameState.season?.id &&
          entwurf.matchdayId === gameState.matchdayState?.matchdayId &&
          (entwurf.status === "locked" || entwurf.status === "resolved"),
      )
      .map((entwurf) => entwurf.teamId),
  );
  const eigeneTeams: MatchdayTeamLineupReadiness[] = [];
  const mitspieler = new Set<string>();
  for (const team of offeneTeams) {
    const settings = einstellungen[team.teamId];
    if (settings?.controlMode !== "manual" || festgelegt.has(team.teamId)) continue;
    const besitzer = getTeamOwner(settings);
    if (!eigenerBesitzer || besitzer === eigenerBesitzer) {
      eigeneTeams.push(team);
    } else if (!isBereichDelegiert(settings, "einsatzliste")) {
      // Ein Spieltag wartet nie auf einen Mitspieler, dessen Einsatzliste die KI stellt (Chris, 18.11.).
      mitspieler.add(resolveOwnerDisplayLabel(besitzer) ?? team.teamName);
    }
  }
  return { eigeneTeams, mitspieler: [...mitspieler] };
}

/** Wie viele Klubs führt der Besitzer des aktiven Teams selbst (für „1 von 3 Klubs bereit“). */
export function zaehleEigeneKlubs(gameState: GameState, eigenesTeamId: string | null | undefined): number {
  const einstellungen = buildTeamControlSettingsMap(gameState.teams ?? [], gameState.seasonState?.teamControlSettings);
  const besitzer = eigenesTeamId ? getTeamOwner(einstellungen[eigenesTeamId]) : null;
  return Object.values(einstellungen).filter((s) => s.controlMode === "manual" && (!besitzer || getTeamOwner(s) === besitzer)).length;
}

/** „Franky“, „Franky und Ramona“. */
export function namenListe(namen: readonly string[]): string {
  return namen.length <= 1 ? (namen[0] ?? "") : `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
}
