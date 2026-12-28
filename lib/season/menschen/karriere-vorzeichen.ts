/**
 * SPUR MENSCHEN, Schritt „karriere-vorzeichen“ nach dem Spieltag (M11b): aeltere Spieler sagen zu Saisonbeginn, dass sie uebers Karriereende
 * nachdenken, und die Antworten werden gemerkt. Rechnung in lib/alter/karriere-vorzeichen.ts, Teil "karriere". Die Meldung zur Saisonmitte
 * haengt an der Entscheidung selbst (lib/alter/karriere-ende-spieltag.ts).
 * Wer nach seiner Ansage wechselt, sagt es dem neuen Klub (Teil "abschiedssaison").
 */
import { karriereVorzeichenNachSpieltag, meldeAbschiedNachWechsel } from "@/lib/alter/karriere-vorzeichen";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenKarriereVorzeichen: MenschenSchritt = (gameState, kontext) =>
  meldeAbschiedNachWechsel(karriereVorzeichenNachSpieltag(gameState, kontext));
