/**
 * SCOUTING: Stärke (CA) und Potenzial (PO) als ZAHLEN statt Sterne (Chris, 19.12.: „sterne durch CA PO in zahlen ersetzen“).
 *
 * Reine Anzeige, keine Wertung. Dieselben Zahlen wie auf der Aufträge-Seite: CA ist die heutige Stärke aus den vier Achsen
 * (`computeCurrentAbilityScore`, 0 bis 100), PO die Potenzial-Spanne (`scout-potenzial.ts`). Der Nebel bleibt: CA wird nach der
 * Wissensstufe gestuft (Stufe 0 zehner Bereich, 1 bis 4 fünfer Bereich, ab 5 genau, wie `sichtbarerBereich`), PO nach dem Wissen in %
 * (Stufe 0 etwa 30 Punkte breit, ab 95 % genau). Ohne Potenzialwert im Spielstand bleibt `poText` leer, dann gilt die alte Anzeige.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { anzeigeText, potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { sichtbarerBereich } from "@/lib/scouting/scout-auftraege";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { potenzialSpanneFuerSpieler, potenzialText } from "@/lib/scouting/scout-potenzial";

export type ScoutCaPoZahlen = { caText: string | null; poText: string | null };

export function scoutCaPoZahlen(input: { gameState: GameState; player: Player; scoutingLevel: number; wissenProzent?: number | null }): ScoutCaPoZahlen {
  const stufe = Math.max(0, Math.min(5, Math.floor(Number.isFinite(input.scoutingLevel) ? input.scoutingLevel : 0)));
  const wissen = stufe >= 5 ? 100 : Number.isFinite(input.wissenProzent ?? NaN) ? Math.max(0, Math.min(100, input.wissenProzent as number)) : stufe * 20;
  const heute = computeCurrentAbilityScore(input.player.coreStats);
  let caText: string | null = null;
  if (heute != null) {
    const bereich = sichtbarerBereich(Math.round(heute), stufe, isScoutingNebelAus(input.gameState));
    caText = bereich.exakt ? String(bereich.von) : `${bereich.von}–${bereich.bis}`;
  }
  const spanne = potenzialSpanneFuerSpieler(input.gameState, input.player, wissen);
  // Beide Zahlen auf der gemeinsamen Anzeige-Skala (`potenzial-anzeige.ts`, 22.12.); der Nebel bleibt der von oben.
  const anzeige = potenzialAnzeigeFuer(input.gameState, input.player.id);
  if (!anzeige) return { caText, poText: spanne ? potenzialText(spanne) : null };
  let staerkeMin = 0;
  if (heute != null) {
    const bereich = sichtbarerBereich(Math.round(heute), stufe, isScoutingNebelAus(input.gameState));
    const staerke = anzeige.staerkeSpanne(bereich.von, bereich.bis);
    caText = anzeigeText(staerke);
    staerkeMin = staerke.bis;
  }
  const potenzial = spanne ? anzeige.potenzialSpanne(spanne.von, spanne.bis, staerkeMin) : null;
  return { caText, poText: potenzial ? anzeigeText(potenzial) : null };
}
