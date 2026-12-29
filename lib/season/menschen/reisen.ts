/** SPUR MENSCHEN, Schritt „reisen“ nach dem Spieltag (28.12.): Auswärtsfahrten bezahlen, am Blockende den Reisetopf zurückzahlen. */
import { bucheReisen, zahleReisetopfAus } from "@/lib/reisen/reisen-buch";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenReisen: MenschenSchritt = (gameState, kontext) =>
  zahleReisetopfAus(bucheReisen(gameState, kontext.matchdayId), {
    matchdayId: kontext.matchdayId,
    gewertet: kontext.gewertet,
    letzter: kontext.naechster == null,
  });
