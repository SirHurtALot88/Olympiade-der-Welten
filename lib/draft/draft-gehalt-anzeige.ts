/**
 * GEHALT IM STARTDRAFT ALS SPANNE (Chris 23.12., Stempel `draftGehaltSpanne`, Doku `docs/regeln/scouting-rest-duell.md` Abschnitt 3).
 *
 * DIE EINE Stelle, die entscheidet, was ein Team vor dem Pick vom Gehalt eines Spielers sieht: Draft-Brett, Markt-Feed, Scout-Plan und Profil lesen sie.
 * Reine Anzeige. Sperren, Kasse und Buchung rechnen weiter mit dem echten Gehalt (`draftGehaltFuer`).
 *
 * Die Lage hat einen eigenen Schlüssel (`…:gehalt-draft`), unabhängig von der Marktwert-Spanne: aus der Ablöse-Spanne lässt sich das Gehalt so nicht
 * zurückrechnen. Die Saat des Spiels mischt sich ein (`mitSpannenSaat`).
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertAnzeigeVon, type MwAnzeige } from "@/lib/marktwert/marktwert-anzeige";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { draftGehaltSpanneAktivFuer } from "@/lib/resolve/draft-gehalt-spanne";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { scoutFundWissensStufe } from "@/lib/scouting/scout-auftraege";

/** STELLSCHRAUBE: Breite der Gehaltsspanne im Startdraft als Anteil der Breite im laufenden Spiel. */
export const DRAFT_GEHALT_SPANNE_ANTEIL = 2 / 3;

/** Läuft der Startdraft noch (oder steht er bevor)? */
export function startDraftOffen(gameState: Pick<GameState, "seasonState" | "season" | "rosters">): boolean {
  const draft = gameState.seasonState?.ligaDraft;
  if (draft && draft.saisonId === gameState.season?.id) return draft.status !== "fertig";
  return (gameState.rosters ?? []).length === 0;
}

/**
 * Die Gehaltsspanne, die `teamId` für einen Spieler ohne Verein sieht; `null` = keine Verschleierung (dann gilt die genaue Zahl).
 * `gehalt` ist das echte Gehalt, wie es der Draft buchen würde.
 */
export function draftGehaltSpanneVon(gameState: GameState, teamId: string | null | undefined, player: Player, gehalt: number): MwAnzeige | null {
  if (!draftGehaltSpanneAktivFuer(gameState as never) || isScoutingNebelAus(gameState) || !startDraftOffen(gameState)) return null;
  if (!(gehalt > 0) || (gameState.rosters ?? []).some((eintrag) => eintrag.playerId === player.id)) return null;
  return draftSpanne(gameState, teamId, player, gehalt);
}

/**
 * Ein gemachter Pick (23.12., „Alle Picks“): das Gehalt eines fremden Kaders bleibt dieselbe Spanne wie vor dem Pick, sonst wäre der
 * Nebel dort umgangen. `null` = genau zeigen (eigener Pick, Nebel aus, Stempel aus).
 */
export function draftGehaltSpanneNachPick(gameState: GameState, betrachterTeamId: string | null | undefined, besitzerTeamId: string, player: Player, gehalt: number): MwAnzeige | null {
  if (!draftGehaltSpanneAktivFuer(gameState as never) || isScoutingNebelAus(gameState)) return null;
  if (!(gehalt > 0) || besitzerTeamId === betrachterTeamId) return null;
  return draftSpanne(gameState, betrachterTeamId, player, gehalt);
}

function draftSpanne(gameState: GameState, teamId: string | null | undefined, player: Player, gehalt: number): MwAnzeige {
  return marktwertAnzeigeVon(gehalt, mitSpannenSaat(gameState, `${player.id}:gehalt-draft`), {
    exakt: false,
    stufe: teamId ? scoutFundWissensStufe(gameState, teamId, player.id) : 0,
    alter: alterVonSpieler(gameState as never, player.id),
    anteil: DRAFT_GEHALT_SPANNE_ANTEIL,
  });
}
