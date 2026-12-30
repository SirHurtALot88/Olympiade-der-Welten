/**
 * WAS EIN TEAM VON EINEM SPIELER SIEHT (Chris, 22.12.; Regel `scoutSpannen`): die EINE Stelle zwischen Spielstand und den Anzeigen
 * (Spielerprofil, Transfermarkt, Scouting). Sie bestimmt den Wissensstand und holt die Breiten aus `scout-spanne.ts`.
 *
 * WISSENSSTUFE OHNE BÜRO: in neuen Spielen deckt das Scouting-Büro keine Attribute fremder Spieler mehr auf (PM, 22.12.: „sonst hat Scouting
 * keinen Sinn“). Es zählt nur, was das Team wirklich gesehen hat: Scouting und Zeit (`getEffectiveRevealConfidence`, inklusive Duellen) und
 * frühere eigene Spieler. Eigene Spieler sind voll bekannt. Der Basis-Pool (PR 2) kommt hier dazu.
 *
 * Reine Anzeige: nichts hier schreibt in den Spielstand oder ändert eine Wertung.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { ACHSEN_ATTRIBUTE, attributSchnitt } from "@/lib/foundation/achsen-schnitt";
import { playerGeneratorAttributeKeys, type PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { scoutKraftProzent, scoutKraftWissen } from "@/lib/scouting/scout-kraft";
import { scoutEhemaligenStufe } from "@/lib/scouting/scout-wissen";
import { attributSpanne, attributWissenFuerAnteil, spannenBreite, spanneUm, spielerSpannen, scoutStufeAusWissen, unsicherheitsAnteil, SCOUT_STUFE_AB, type AttributWissen, type SpannenAchse, type Spanne, type SpielerSpannen } from "@/lib/scouting/scout-spanne";
import { getEffectiveRevealConfidence } from "@/lib/scouting/scouting-reveal-state";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

/**
 * Ob auch die vier Bereichswerte POW/SPE/MEN/SOC fremder Spieler als Spanne erscheinen. Chris, 22.12.: „ja bei fremden auch als spanne, sonst
 * wäre es ja quatsch“ (sie sind der Schnitt von je fünf Disziplinen und verrieten sonst die Stärke). Ersetzt seine Ansage vom 21.11.
 */
export const SCOUT_ACHSEN_MIT_SPANNE: boolean = true;

export { scoutStufeAusWissen as scoutStufeAusAufdeckung };

export function istEigenerSpieler(gameState: GameState, teamId: string, playerId: string): boolean {
  return gameState.rosters.some((eintrag) => eintrag.teamId === teamId && eintrag.playerId === playerId);
}

/**
 * Wie viel Prozent `teamId` über den Spieler weiß. Die EINE Stelle, die das Scouting (Punkte, Vergessen, Duelle) speist: alles Weitere
 * (bekannte Attribute, Spannen) folgt aus dieser Zahl.
 */
export function scoutWissenProzentFuer(gameState: GameState, teamId: string, playerId: string): number {
  if (istEigenerSpieler(gameState, teamId, playerId)) return 100;
  // Scout-Kraft (22.12.): dort steckt alles schon drin (Punkte, Vergessen, Duelle, Ehemalige).
  if (scoutKraftAktivFuer(gameState)) return scoutKraftProzent(gameState, teamId, playerId);
  const ehemalig = SCOUT_STUFE_AB[Math.max(0, Math.min(5, Math.floor(scoutEhemaligenStufe(gameState, teamId, playerId))))] ?? 0;
  return Math.max(getEffectiveRevealConfidence(gameState, teamId, playerId), ehemalig);
}

export function scoutSpannenStufeFuer(gameState: GameState, teamId: string, playerId: string): number {
  return scoutStufeAusWissen(scoutWissenProzentFuer(gameState, teamId, playerId));
}

export function scoutAttributWissenFuer(gameState: GameState, teamId: string, playerId: string): AttributWissen {
  const folge = scoutKraftAktivFuer(gameState) ? scoutKraftWissen(gameState, teamId, playerId).folge : [];
  return attributWissenFuerAnteil(scoutWissenProzentFuer(gameState, teamId, playerId), playerId, mitSpannenSaat(gameState, teamId), [], folge);
}

/** Spanne für einen weiteren Zahlenwert (Vermarktbarkeit): Breite wie bei der Stärke, eigene Lage je Spiel und Team. */
export function scoutWertSpanne(gameState: GameState, teamId: string, playerId: string, groesse: string, wert: number): Spanne {
  const anteil = unsicherheitsAnteil(scoutAttributWissenFuer(gameState, teamId, playerId), Object.fromEntries(playerGeneratorAttributeKeys.map((a) => [a, 1])));
  return spanneUm(wert, spannenBreite("staerke", anteil), { playerId, groesse, saat: mitSpannenSaat(gameState, teamId) });
}

export const SCOUT_ACHSEN_DISZIPLINEN: Record<SpannenAchse, "power" | "speed" | "mental" | "social"> = { pow: "power", spe: "speed", men: "mental", soc: "social" };

export type ScoutSicht = SpielerSpannen & { stufe: number; wissen: AttributWissen };

/**
 * Die Spannen eines Spielers aus Sicht von `teamId`. `staerke` und `potenzial` gibt der Aufrufer in der Skala mit, in der er sie zeigt
 * (Profil: Stärke der Welt, Markt: Potenzialwert); ohne Angabe bleiben sie leer.
 */
export function scoutSichtFuer(
  gameState: GameState,
  teamId: string,
  player: Pick<Player, "id" | "disciplineRatings" | "currentDisciplineValues" | "coreStats" | "attributeSheetStats">,
  angaben: { staerke?: number | null; potenzial?: number | null } = {},
): ScoutSicht {
  const stufe = scoutSpannenStufeFuer(gameState, teamId, player.id);
  const wissen = scoutAttributWissenFuer(gameState, teamId, player.id);
  const disziplinen: Record<string, number | null> = {};
  for (const id of new Set([...Object.keys(player.disciplineRatings ?? {}), ...Object.keys(player.currentDisciplineValues ?? {})])) {
    disziplinen[id] = player.currentDisciplineValues?.[id] ?? player.disciplineRatings?.[id] ?? null;
  }
  const achsen = Object.fromEntries(
    (Object.entries(SCOUT_ACHSEN_DISZIPLINEN) as Array<[SpannenAchse, string]>).map(([achse, kategorie]) => [
      achse,
      { wert: player.coreStats?.[achse] ?? null, disziplinIds: gameState.disciplines.filter((d) => d.category === kategorie).map((d) => d.id) },
    ]),
  );
  const attributAchsen = Object.fromEntries(
    (Object.keys(SCOUT_ACHSEN_DISZIPLINEN) as SpannenAchse[]).map((achse) => [achse, { wert: attributSchnitt(player, achse) ?? player.coreStats?.[achse] ?? null, attribute: ACHSEN_ATTRIBUTE[achse] }]),
  );
  return { stufe, wissen, ...spielerSpannen({ playerId: player.id, saat: mitSpannenSaat(gameState, teamId), wissen, matrixStand: matrixStandFuer(gameState), disziplinen, staerke: angaben.staerke, potenzial: angaben.potenzial, achsen, attributAchsen }) };
}

/** Spannen für eine Liste (Transfermarkt, Scouting): dieselbe Rechnung wie im Profil, dazu die Spannen der bekannten Attribute. */
export type ScoutListenSicht = ScoutSicht & { attribute: Partial<Record<PlayerGeneratorAttributeKey, Spanne>> };

export function scoutListenSichtFuer(
  gameState: GameState,
  teamId: string,
  player: Pick<Player, "id" | "disciplineRatings" | "currentDisciplineValues" | "coreStats" | "attributeSheetStats">,
  angaben: { staerke?: number | null; potenzial?: number | null } = {},
): ScoutListenSicht {
  const sicht = scoutSichtFuer(gameState, teamId, player, angaben);
  const attribute: ScoutListenSicht["attribute"] = {};
  for (const attribut of playerGeneratorAttributeKeys) {
    const wert = player.attributeSheetStats?.[attribut];
    if (typeof wert !== "number" || !Number.isFinite(wert)) continue;
    const spanne = attributSpanne({ playerId: player.id, saat: mitSpannenSaat(gameState, teamId), attribut, wert, stand: sicht.wissen[attribut] ?? "unbekannt" });
    if (spanne) attribute[attribut] = spanne;
  }
  return { ...sicht, attribute };
}

/** Ob `teamId` diesen Spieler nur als Spanne sieht (Regel an, nicht im eigenen Kader). */
export function scoutNurSpannen(gameState: GameState, teamId: string, playerId: string): boolean {
  return scoutSpannenAktivFuer(gameState) && !istEigenerSpieler(gameState, teamId, playerId);
}
