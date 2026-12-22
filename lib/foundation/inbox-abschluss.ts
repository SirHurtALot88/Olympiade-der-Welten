/**
 * POSTFACH-MELDUNG „X hat zugestimmt“ (Chris 22.12., Stempel `abschlussBestaetigung`, Doku `docs/regeln/abschluss-bestaetigung.md`).
 * Eine Meldung je offener Bestätigung, abgeleitet aus dem Stand (kein eigener Zustand). Ungelesen ist sie eine rote Pflicht-Meldung
 * („Weiter“ führt erst hierher), gelesen bleibt sie gelb unter „Handeln“, bis bestätigt, abgebrochen oder verfallen. Kein React.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";
import { gelesenIdsFuer, inboxBesitzerFuerTeam } from "@/lib/foundation/inbox-gelesen";
import { offeneBestaetigungenFuer } from "@/lib/market/abschluss-bestaetigung";
import { vereinsName } from "@/lib/market/ausland-direktkauf";

export const ABSCHLUSS_QUELLE = "abschluss_bestaetigung";

type Eingabe = { saveId: string; gameState: GameState; team: Team; controlMode: string; createdAt: string };

export function buildAbschlussMeldungen(input: Eingabe): GameInboxItem[] {
  if (input.controlMode !== "manual") return [];
  const { gameState, team } = input;
  const offene = offeneBestaetigungenFuer(gameState, team.teamId);
  if (offene.length === 0) return [];
  const gelesen = gelesenIdsFuer(gameState, inboxBesitzerFuerTeam(gameState, team.teamId));
  return offene.map((offen) => {
    const itemId = `${ABSCHLUSS_QUELLE}:${input.saveId}:${team.teamId}:${offen.art}:${offen.id}`;
    const name = gameState.players.find((p) => p.id === offen.playerId)?.name ?? "Spieler";
    const weg =
      offen.art === "angebot"
        ? `von ${vereinsName(gameState, offen.angebot.verkaeuferTeamId)} zu ${vereinsName(gameState, offen.angebot.kaeuferTeamId)}`
        : `zu ${team.name}`;
    return {
      itemId,
      saveId: input.saveId,
      seasonId: gameState.season.id,
      matchday: gameState.matchdayState.matchdayId,
      teamId: team.teamId,
      playerId: offen.playerId,
      category: "transfer" as const,
      severity: gelesen.has(itemId) ? ("warning" as const) : ("critical" as const),
      title: `${name} hat zugestimmt`,
      description: `Der Wechsel ${weg} ist noch nicht fest. Ohne Antwort verfällt er am Ende des Transferfensters.`,
      ctaLabel: "Zum Spieler",
      targetView: "playerProfile",
      targetParams: { team: team.teamId, player: offen.playerId, playerId: offen.playerId, abschlussArt: offen.art, abschlussId: offen.id },
      status: "open" as const,
      createdAt: input.createdAt,
      source: ABSCHLUSS_QUELLE,
    };
  });
}
