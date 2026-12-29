/**
 * Was zu einem Vermittler-Auftrag laeuft (22.12.): noch gesucht, ein Angebot im Postfach oder eine Zusage.
 * Client-sicher (nur Lesen aus dem Spielstand): die Marken in Kader-Listen fragen hier, nicht beim Vorgang selbst.
 */
import { marktRundeVon } from "@/lib/season/markt-runden-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { naechstesVerkaufsFenster, VORMERK_FENSTER_ZU } from "@/lib/market/vormerk-regel";

/** `angebotId` und `ausland` sagen, ueber welchen Weg man antwortet; `wechsel` ist der Termin nach der Zusage (`null` = sofort). */
export type VermittlerStand = { angebotId: string; ausland: boolean; status: "offen" | "angenommen"; klubId: string; klubName: string; betrag: number; wechsel: string | null };

/**
 * Wann der Spieler nach einer Zusage wirklich wechselt (`null` = sofort). Klubs unserer Ligen holen nur im Fenster zur Saisonmitte oder zum
 * Saisonwechsel (`fuehreAngeboteAus`), auch wenn vor Spieltag 1 schon verkauft werden darf; Auslandsklubs, sobald Verkaufen offen ist.
 */
export function vermittlerWechselTermin(gameState: GameState, ausland: boolean): string | null {
  const sofort = ausland ? isTransferSellPhaseOpen(gameState) : istMittelFensterOffen(gameState) || istWechselFensterOffen(gameState);
  if (sofort) return null;
  // Marktwoche: Verkäufe unter unseren Klubs laufen am Ende der Runde, nicht erst zur Saisonmitte.
  return !ausland && marktRundeVon(gameState) != null ? "am Ende dieser Runde" : VORMERK_FENSTER_ZU[naechstesVerkaufsFenster(gameState)];
}

/** `null`: noch kein Angebot, er sucht. */
export function vermittlerAngebotStand(gameState: GameState, teamId: string, playerId: string): VermittlerStand | null {
  const zaehlt = (status: string) => status === "offen" || status === "angenommen";
  const angebot = (gameState.seasonState.angebote ?? []).find(
    (a) => a.vermittler && a.seasonId === gameState.season.id && a.verkaeuferTeamId === teamId && a.playerId === playerId && zaehlt(a.status),
  );
  if (angebot) {
    const klubName = gameState.teams.find((t) => t.teamId === angebot.kaeuferTeamId)?.name ?? angebot.kaeuferTeamId;
    return { angebotId: angebot.id, ausland: false, status: angebot.status as VermittlerStand["status"], klubId: angebot.kaeuferTeamId, klubName, betrag: angebot.betrag, wechsel: vermittlerWechselTermin(gameState, false) };
  }
  const dort = (gameState.seasonState.auslandsAngebotListe ?? []).find(
    (a) => a.verkaufsweg?.art === "vermittler" && a.seasonId === gameState.season.id && a.teamId === teamId && a.playerId === playerId && zaehlt(a.status),
  );
  return dort ? { angebotId: dort.id, ausland: true, status: dort.status as VermittlerStand["status"], klubId: dort.kaeuferId, klubName: `${dort.kaeuferName} (Ausland)`, betrag: dort.betrag, wechsel: vermittlerWechselTermin(gameState, true) } : null;
}
