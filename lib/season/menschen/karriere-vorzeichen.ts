/**
 * SPUR MENSCHEN, Schritt „karriere-vorzeichen“ nach dem Spieltag (M11b): aeltere Spieler sagen zu Saisonbeginn, dass sie uebers Karriereende
 * nachdenken, und die Antworten werden gemerkt. Rechnung in lib/alter/karriere-vorzeichen.ts, Teil "karriere". Die Meldung zur Saisonmitte
 * haengt an der Entscheidung selbst (lib/alter/karriere-ende-spieltag.ts).
 */
import { karriereVorzeichenNachSpieltag } from "@/lib/alter/karriere-vorzeichen";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenKarriereVorzeichen: MenschenSchritt = (gameState, kontext) => karriereVorzeichenNachSpieltag(gameState, kontext);
