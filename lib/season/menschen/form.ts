/**
 * SPUR MENSCHEN, Schritt „form“ nach dem Spieltag (M9a): KI-Klubs und delegiertes Training setzen die Formwoche für den
 * nächsten Spieltag, nach denselben Regeln wie der Mensch. Die übrigen Hebel wirken direkt in der Form-Fortschreibung
 * (lib/morale/form-lenken.ts).
 */
import { kiFormwochenSetzen } from "@/lib/morale/formwoche";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenForm: MenschenSchritt = (gameState, kontext) =>
  kontext.naechster == null ? gameState : kiFormwochenSetzen(gameState);
