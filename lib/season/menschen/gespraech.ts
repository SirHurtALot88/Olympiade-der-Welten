/**
 * SPUR MENSCHEN, Schritt „gespraech“ nach dem Spieltag: gehört M7 bis M9 (Ansprache, Versprechen, Form lenken).
 * M7a (Ansprache) ist gebaut: lib/morale/ansprache.ts.
 *
 * Regeln für das Paket: rein (neuer Stand oder dieselbe Referenz), vor jeder Wirkung `menschenTeilAktiv(gameState, "<teil>",
 * kontext.matchdayId)` fragen und den Teil in `MENSCHEN_TEILE` (lib/resolve/menschen-regel.ts) eintragen.
 */
import { kiWuerdeAngebotVorlegen } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { anspracheNachSpieltag } from "@/lib/morale/ansprache";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenGespraech: MenschenSchritt = (gameState, kontext) =>
  anspracheNachSpieltag(gameState, {
    matchdayId: kontext.matchdayId,
    naechsterMatchdayId: kontext.naechster ? (gameState.season?.matchdayIds?.[kontext.naechster - 1] ?? null) : null,
    // Immer am Stand vor den Ansprachen gefragt: so rechnet der Vertragsdienst seine Saisonwerte nur einmal.
    legtAngebotVor: (teamId, playerId) => kiWuerdeAngebotVorlegen({ saveId: kontext.saveId, gameState }, teamId, playerId),
  });
