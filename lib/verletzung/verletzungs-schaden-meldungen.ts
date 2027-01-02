/**
 * FOLGESCHADEN im Postfach: eine Meldung, wenn eine Verletzung Werte kostet, eine zweite, wenn die Erholung abgeschlossen ist
 * (eigene Spieler, laufende Saison). Reine Information: haelt keinen Spieltag auf.
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { istSportinvalide } from "@/lib/alter/karriere-aus-lesen";
import { aktuelleSaisonId, aktuellerSpieltag } from "@/lib/ereignisse/buch";
import { punkteZahl, schadenZeilen, verletzungsSchaedenFuer, type SchadenAnsicht } from "@/lib/verletzung/verletzungs-schaden-anzeige";

export const VERLETZUNGS_SCHADEN_QUELLE = "player_verletzungsschaden";

function texte(a: SchadenAnsicht, name: string, fertig: boolean, karriereAus: boolean): { titel: string; text: string } {
  // Nach einem Karriereende kommt nichts zurück: nur nennen, was die Verletzung gekostet hat.
  if (karriereAus) return { titel: `${name}: ${a.titel} kostet Werte`, text: `${schadenZeilen(a)}.` };
  if (fertig) {
    return {
      titel: `${name}: erholt von ${a.titel}`,
      text: `${punkteZahl(a.kommtZurueck)} Punkte sind zurück. Bleibend verloren: ${punkteZahl(a.bleibt)} von ${punkteZahl(a.verloren)} Punkten.${a.potenzial ? ` ${a.potenzial}` : ""}`,
    };
  }
  return {
    titel: `${name}: ${a.titel} kostet Werte`,
    text: `${schadenZeilen(a)}. Davon kommen ${punkteZahl(a.kommtZurueck)} Punkte zurück, ${punkteZahl(a.bleibt)} bleiben verloren. ${a.stand}.`,
  };
}

export function buildVerletzungsSchadenMeldungen(input: { saveId: string; gameState: GameState; teamId: string; createdAt: string }): GameInboxItem[] {
  const { gameState, teamId } = input;
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  const spieltagVon = (matchdayId: string) => (gameState.season.matchdayIds?.indexOf(matchdayId) ?? -1) + 1;
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return gameState.players
    .filter((p) => p.verletzungsSchaeden?.length && imKader.has(p.id))
    .flatMap((player) =>
      verletzungsSchaedenFuer(gameState, player.id, teamId).flatMap((a) => {
        const anlaesse = [
          ...(a.seit.seasonId === saison ? [{ art: "neu", matchdayId: a.seit.matchdayId }] : []),
          ...(a.fertig?.seasonId === saison ? [{ art: "fertig", matchdayId: a.fertig.matchdayId }] : []),
        ];
        return anlaesse.map(({ art, matchdayId }) => {
          const { titel, text } = texte(a, player.name, art === "fertig", istSportinvalide(gameState, player.id));
          return {
            itemId: `verletzungsschaden:${input.saveId}:${a.id}:${art}`,
            saveId: input.saveId,
            seasonId: saison,
            matchday: matchdayId,
            teamId,
            playerId: player.id,
            category: "warning" as const,
            severity: art === "neu" ? ("warning" as const) : ("info" as const),
            title: titel,
            description: text,
            ctaLabel: "Akte öffnen",
            targetView: "playerProfile",
            targetParams: { team: teamId, player: player.id, tab: "career" },
            status: spieltagVon(matchdayId) >= heute - 1 ? ("open" as const) : ("done" as const),
            createdAt: input.createdAt,
            source: VERLETZUNGS_SCHADEN_QUELLE,
          };
        });
      }),
    );
}
