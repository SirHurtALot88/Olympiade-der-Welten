/**
 * PFLICHT-MELDUNG „SUCHPROFIL FERTIG“ (Chris, 22.12.: „inbox benachrichtigung als blocker wenn ein scout in seinem gebiet alles erscoutet
 * hat bzw den gewünschten wert erreicht hat / der auftrag beendet ist“).
 *
 * Der Spieltagslauf (`laufeScoutKraft`) merkt je Profil EINMAL, dass alles Passende bis zum Ziel bekannt ist (oder nichts passt). Hier wird
 * daraus je Spieltag eine Meldung je Team: ungelesen `critical` (hält die Leertaste an, Muster `inbox-ausfall-pflicht.ts`), gelesen `info`.
 * „So weiterlaufen lassen“ heißt: gelesen, weiter; dasselbe Profil meldet sich nicht noch einmal. Nur manuell geführte Teams.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";
import { gelesenIdsFuer, inboxBesitzerFuerTeam } from "@/lib/foundation/inbox-gelesen";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutAuftragStand, scoutProfilSignatur } from "@/lib/scouting/scout-auftraege";
import { auftragTitel } from "@/lib/scouting/scout-auftraege-ansicht";

export const SCOUT_FERTIG_QUELLE = "scout_fertig";

type Eingabe = { saveId: string; gameState: GameState; team: Team; controlMode: string; createdAt: string };

export function buildScoutFertigMeldungen(input: Eingabe): GameInboxItem[] {
  const { gameState, team } = input;
  if (input.controlMode !== "manual" || !scoutKraftAktivFuer(gameState)) return [];
  const fertig = gameState.seasonState.scoutWissen?.fertig?.[team.teamId];
  if (!fertig) return [];

  const jeLauf = new Map<string, string[]>();
  for (const auftrag of scoutAuftragStand(gameState, team.teamId).auftraege) {
    const eintrag = fertig[auftrag.id];
    if (!eintrag || eintrag.saisonId !== gameState.season.id || eintrag.sig !== scoutProfilSignatur(auftrag)) continue;
    const titel = auftragTitel(gameState, auftrag);
    const ergebnis =
      eintrag.grund === "leer" ? "kein passender Spieler" : auftrag.ziel === "halb" ? "alle Passenden mindestens halb bekannt" : "alle Passenden ganz bekannt";
    jeLauf.set(eintrag.schluessel, [...(jeLauf.get(eintrag.schluessel) ?? []), `„${titel}“: ${ergebnis}`]);
  }

  const gelesen = gelesenIdsFuer(gameState, inboxBesitzerFuerTeam(gameState, team.teamId));
  // Vor dem ersten Spieltag gibt es noch keinen Spieltagslauf: dann gilt der Lauf vor dem Draft als der aktuelle.
  const aktuell = gameState.seasonState.scoutWissen?.gelaufen ?? `${gameState.season.id}:vor-draft`;
  return [...jeLauf].flatMap(([schluessel, zeilen]) => {
    const itemId = `scout_fertig:${input.saveId}:${team.teamId}:${schluessel}`;
    // Gelesenes bleibt nur bis zum nächsten Spieltag stehen.
    if (gelesen.has(itemId) && schluessel !== aktuell) return [];
    return [
      {
        itemId,
        saveId: input.saveId,
        seasonId: gameState.season.id,
        matchday: gameState.matchdayState.matchdayId,
        teamId: team.teamId,
        category: "task" as const,
        severity: gelesen.has(itemId) ? ("info" as const) : ("critical" as const),
        title: zeilen.length === 1 ? "Scouting: ein Suchprofil ist fertig" : `Scouting: ${zeilen.length} Suchprofile sind fertig`,
        description: `${zeilen.join(". ")}. Ändere das Profil oder verteile die Punkte um. Lässt du es so, halten deine Scouts das Wissen frisch und nutzen freie Punkte anderswo.`,
        ctaLabel: "Profil ändern",
        targetView: "scoutingCenterV2",
        targetParams: { team: team.teamId },
        status: "open" as const,
        createdAt: input.createdAt,
        source: SCOUT_FERTIG_QUELLE,
      },
    ];
  });
}
