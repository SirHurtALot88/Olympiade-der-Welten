/**
 * SPUR MENSCHEN, Schritt „gespraech“ nach dem Spieltag: gehört M7 bis M9 (Ansprache, Versprechen, Form lenken).
 * M7a (Ansprache) ist gebaut: lib/morale/ansprache.ts.
 *
 * Regeln für das Paket: rein (neuer Stand oder dieselbe Referenz), vor jeder Wirkung `menschenTeilAktiv(gameState, "<teil>",
 * kontext.matchdayId)` fragen und den Teil in `MENSCHEN_TEILE` (lib/resolve/menschen-regel.ts) eintragen.
 */
import { kiWuerdeAngebotVorlegen } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { antwortRechtVon } from "@/lib/ereignisse/takt";
import { anspracheNachSpieltag } from "@/lib/morale/ansprache";
import { beschwerdenNachSpieltag } from "@/lib/morale/beschwerde";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenGespraech: MenschenSchritt = (gameState, kontext) => {
  const nachBeschwerden = beschwerdenNachSpieltag(gameState, {
    matchdayId: kontext.matchdayId,
    gewertet: kontext.gewertet,
    istKi: (teamId) => {
      const team = gameState.teams.find((t) => t.teamId === teamId);
      return !team || antwortRechtVon(gameState, team) === "ki";
    },
  });
  return anspracheNachSpieltag(nachBeschwerden, {
    matchdayId: kontext.matchdayId,
    naechsterMatchdayId: kontext.naechster ? (gameState.season?.matchdayIds?.[kontext.naechster - 1] ?? null) : null,
    // Immer am Stand vor den Ansprachen gefragt: so rechnet der Vertragsdienst seine Saisonwerte nur einmal.
    legtAngebotVor: (teamId, playerId) => kiWuerdeAngebotVorlegen({ saveId: kontext.saveId, gameState }, teamId, playerId),
  });
};
