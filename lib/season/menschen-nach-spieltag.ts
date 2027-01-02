/**
 * SPUR MENSCHEN NACH DEM SPIELTAG (26.12., Paket M1). Ein Haken im Spieltagsabschluss für alle Pakete der Spur; jedes Paket
 * arbeitet danach nur noch in seiner eigenen Datei unter `lib/season/menschen/`.
 *
 * Die Reihenfolge ist fest (spätere Schritte sehen, was frühere gebucht haben). Ohne Stempel `menschenRegel` mit mindestens
 * einem Teil kommt dieselbe Referenz zurück. Jeder Spieltag läuft nur einmal (`seasonState.menschenGebucht`). Eine Störung
 * in einem Schritt hält den Abschluss nie auf.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenAnsage } from "@/lib/season/menschen/ansage";
import { menschenBekannte } from "@/lib/season/menschen/bekannte";
import { menschenBewaehrung } from "@/lib/season/menschen/bewaehrung";
import { menschenBeziehungen } from "@/lib/season/menschen/beziehungen";
import { menschenChronik } from "@/lib/season/menschen/chronik";
import { menschenDerby } from "@/lib/season/menschen/derby";
import { menschenForm } from "@/lib/season/menschen/form";
import { menschenGespraech } from "@/lib/season/menschen/gespraech";
import { menschenKarriereVorzeichen } from "@/lib/season/menschen/karriere-vorzeichen";
import { menschenPresse } from "@/lib/season/menschen/presse";
import { menschenPresseGeruechte } from "@/lib/season/menschen/presse-geruechte";
import { menschenReisen } from "@/lib/season/menschen/reisen";
import { menschenMoralVerhalten } from "@/lib/season/menschen/moral-verhalten";
import type { MenschenKontext, MenschenSchritt } from "@/lib/season/menschen/kontext";

export const MENSCHEN_SCHRITTE: ReadonlyArray<{ name: string; schritt: MenschenSchritt }> = [
  { name: "beziehungen", schritt: menschenBeziehungen },
  // Nach dem Zusammenwachsen: wer neu da ist, bringt alte Kameraden mit.
  { name: "bekannte", schritt: menschenBekannte },
  { name: "gespraech", schritt: menschenGespraech },
  // Nach dem Gespräch: was dort geplatzt ist, kann jetzt in der Zeitung stehen.
  { name: "presse", schritt: menschenPresse },
  { name: "presse-geruechte", schritt: menschenPresseGeruechte },
  { name: "form", schritt: menschenForm },
  { name: "derby", schritt: menschenDerby },
  { name: "reisen", schritt: menschenReisen },
  { name: "ansage", schritt: menschenAnsage },
  { name: "moral-verhalten", schritt: menschenMoralVerhalten },
  { name: "karriere-vorzeichen", schritt: menschenKarriereVorzeichen },
  { name: "chronik", schritt: menschenChronik },
  { name: "bewaehrung", schritt: menschenBewaehrung },
];

export function menschenNachSpieltag(
  gameState: GameState,
  kontext: MenschenKontext,
  schritte: typeof MENSCHEN_SCHRITTE = MENSCHEN_SCHRITTE,
): GameState {
  const stempel = gameState.seasonState.menschenRegel;
  if (stempel?.ursprung !== "neu" || !stempel.teile?.length) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  const schluessel = `${seasonId}:${kontext.matchdayId}`;
  const gebucht = gameState.seasonState.menschenGebucht ?? [];
  if (gebucht.includes(schluessel)) return gameState;

  let stand = gameState;
  for (const { name, schritt } of schritte) {
    try {
      stand = schritt(stand, kontext);
    } catch (error) {
      console.warn(`[menschen] Schritt ${name} uebersprungen:`, error);
    }
  }
  // Nur die laufende Saison merken, damit die Liste nicht mit den Saisons waechst.
  const dieserSaison = gebucht.filter((eintrag) => eintrag.startsWith(`${seasonId}:`));
  return { ...stand, seasonState: { ...stand.seasonState, menschenGebucht: [...dieserSaison, schluessel] } };
}
