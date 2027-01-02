/** Anzeige-Satz zur geschätzten Gegner-Aufstellung: sagt dort, wo man die Gegner sieht, dass Namen UND Plätze nur vermutet sind. */
import type { GegnerSchaetzung } from "@/lib/lineups/gegner-schaetzung";

export const GEGNER_ECHT_HINWEIS = "Die echte Aufstellung siehst du nach dem Abgeben im Vorraum.";

/** `duelleNachLeistung`: bei diesen Solo-Duellen paart erst die Leistung im Spiel, nicht der Platz (`duell-paarung.ts`). */
export function gegnerVermutetText(gegner: GegnerSchaetzung, duelleNachLeistung = false): string {
  if (gegner.status !== "geschaetzt") return "Vermutete Aufstellung · geschätzt";
  const treffer = `(Treffer ca. ${gegner.treffsicherheitPct} %)`;
  if (duelleNachLeistung) return `Vermutete Aufstellung: ${gegner.gegnerName} ${treffer} · wer auf wen trifft, entscheidet die Leistung`;
  const was = gegner.quelle === "verdeckt" ? "Namen verdeckt, Stärke geschätzt" : "Namen, Plätze und Stärke geschätzt";
  return `Vermutete Aufstellung: ${gegner.gegnerName} · ${was} ${treffer}`;
}
