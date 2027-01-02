import { istArenaZeile } from "@/lib/resolve/resolve-preview-submission";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";

/**
 * DAS ANGESCHAUTE SPIEL BLEIBT STEHEN (02.01.) — reine Entscheidungslogik, kein React.
 *
 * Nach dem Spiel sprang die Arena nach rund einer halben Minute vom Endstand zurueck auf „Arena laedt“: eine Eingabe hatte sich geaendert
 * (im Zeitfahren die gespeicherten Zurufe), der Server rechnete den Spieltag neu, und seine Zwischen-Antwort kannte das Spiel noch nicht.
 * Die Buehne nahm sie trotzdem und baute die Arena ab.
 *
 * Regel: Eine Disziplin, die der Spieler schon angesehen hat, behaelt ihr Spiel, bis der Server wieder eines dafuer hat. Gilt fuer alle
 * Disziplinen gleich (Duell und Vierergruppe), nur innerhalb desselben Spieltags. Gebucht wird weiterhin, was der Server fertig gerechnet
 * hat (`decideResolvePreviewToBook`).
 */
export type GehalteneVorschau = {
  preview: LegacyMatchdayResolvePreview | null;
  /** Disziplinen, deren Spiel aus der vorherigen Antwort stammt: ihre Zahlen sind bis zur naechsten Antwort vorlaeufig. */
  gehalten: string[];
};

export function halteAngeschauteSpiele(input: {
  bisher: LegacyMatchdayResolvePreview | null;
  neu: LegacyMatchdayResolvePreview | null;
  angeschaut: ReadonlySet<string>;
  spieltag: { saveId: string; seasonId: string; matchdayId: string };
}): GehalteneVorschau {
  const { bisher, neu, angeschaut, spieltag } = input;
  const passt = (preview: LegacyMatchdayResolvePreview) =>
    preview.saveId === spieltag.saveId && preview.seasonId === spieltag.seasonId && preview.matchdayId === spieltag.matchdayId;
  if (!bisher || angeschaut.size === 0 || !passt(bisher) || (neu && !passt(neu))) return { preview: neu, gehalten: [] };

  const hatSpiel = (preview: LegacyMatchdayResolvePreview | null, disciplineId: string) =>
    preview?.disciplinePreviews.find((eintrag) => eintrag.disciplineId === disciplineId)?.teamResults.some(istArenaZeile) ?? false;
  const gehalten = [...angeschaut].filter((id) => hatSpiel(bisher, id) && !hatSpiel(neu, id));
  if (gehalten.length === 0) return { preview: neu, gehalten };
  // Abruf gescheitert oder leer: die ganze bisherige Vorschau bleibt.
  if (!neu) return { preview: bisher, gehalten };

  const alt = new Map(bisher.disciplinePreviews.map((eintrag) => [eintrag.disciplineId, eintrag]));
  const vorhanden = new Set(neu.disciplinePreviews.map((eintrag) => eintrag.disciplineId));
  return {
    preview: {
      ...neu,
      disciplinePreviews: [
        ...neu.disciplinePreviews.map((eintrag) => (gehalten.includes(eintrag.disciplineId) ? alt.get(eintrag.disciplineId)! : eintrag)),
        ...gehalten.filter((id) => !vorhanden.has(id)).map((id) => alt.get(id)!),
      ],
    },
    gehalten,
  };
}
