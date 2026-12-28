/**
 * DIE EINE STELLE, die aus einer Spieltags-Kennung die Spieltags-Nummer liest. Rein.
 *
 * Saison 1 schreibt `matchday-5`, ab Saison 2 `season-3-matchday-5`: nur die Zahl am ENDE ist der Spieltag. Wer selbst mit einem
 * Muster sucht, liest leicht die Saisonnummer (28.12.) oder eine Form, die es nicht gibt. Wächter: `tests/spieltag-kennung.test.ts`.
 */
import { istPlayoffSpieltagId } from "@/lib/season/playoff-spielstand";

/** Nummer des Spieltags; `null` ohne Zahl und bei Playoff-Spieltagen (`…-playoff-3-r1` hat keine Spieltags-Nummer). */
export function spieltagNummer(matchdayId: string | null | undefined): number | null {
  if (istPlayoffSpieltagId(matchdayId)) return null;
  const treffer = matchdayId?.match(/(\d+)\s*$/);
  return treffer ? Number(treffer[1]) : null;
}

/** Anzeige eines Spieltags aus seiner Kennung, z. B. „ST 5“ oder „Spieltag 5“. Nie die rohe Kennung. */
export function spieltagText(matchdayId: string, vorsatz = "ST"): string {
  if (istPlayoffSpieltagId(matchdayId)) return "Playoff";
  const nr = spieltagNummer(matchdayId);
  return nr != null ? `${vorsatz} ${nr}` : matchdayId;
}
