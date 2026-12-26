/**
 * SPUR MENSCHEN, Schritt „chronik“ nach dem Spieltag (M13, Vereinschronik mitschreiben): sammelt die großen Ereignisse aller
 * Klubs aus schon gebuchten Daten (`lib/chronik/vereins-chronik.ts`). Kein Bildschirm, keine Wirkung auf Wertung oder Geld.
 */
import { chronikFortschreiben, chronikKandidaten } from "@/lib/chronik/vereins-chronik";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenChronik: MenschenSchritt = (gameState, kontext) =>
  menschenTeilAktiv(gameState, "chronik", kontext.matchdayId)
    ? chronikFortschreiben(gameState, chronikKandidaten(gameState, kontext))
    : gameState;
