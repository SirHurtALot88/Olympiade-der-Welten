/**
 * BIS WANN EIN VERTRAG GILT — eine Stelle für alle Anzeigen (Chris, 22.12.: „Laufzeit müsste also als Datum dort stehen Vertrag bis einschl. S1
 * und nicht eine 1 das wäre irreführend“).
 *
 * Eine Laufzeit erscheint nirgends als bloße Zahl, sondern als Ende („bis einschl. S4“), beim Wählen als „3 Saisons, bis einschl. S4“.
 * Sortieren und Filtern bleiben bei der Zahl (`contractLength`), gerechnet wird hier nichts Neues.
 *
 * Client-sicher (kein `node:crypto`): Anzeige und Saisonende-Alterung lesen dieselbe Erkennung `istVorDerAlterungUnterschrieben`.
 *
 * NICHT `contractEndSeasonNumber` blind anzeigen: früher verkürzte Altverträge tragen dort eine Saison zu viel. Wahrheit ist der Countdown
 * `contractLength`, denn er steuert, wann der Vertrag wirklich endet.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GameState, RosterEntry, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { normalizeContractLength } from "@/lib/contracts/roster-contract-status";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { ersteGedeckteSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { extractSeasonNumber, getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export type VertragsEndeEintrag = Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber" | "teamId" | "playerId">;

/**
 * IN DIESEM SAISONENDE VOR DER ALTERUNG UNTERSCHRIEBEN (Fehler 22.12., Testlauf C).
 *
 * Eine Unterschrift im Saisonende-Fenster deckt ab der KOMMENDEN Saison (`endSaisonFuerNeuenVertrag`), ihr Countdown zaehlt also schon
 * die kommenden Saisons. Lief die Alterung erst danach, zog sie ein zweites Mal ab: N Saisons wurden N-1, eine Verlaengerung um 1 war weg.
 *
 * Erkannt wird nur, was beides traegt: eine Endsaison, die zum Countdown „ab kommender Saison“ passt, UND ein Verlaengerungs-Ereignis
 * dieser Saison ueber genau diese Laufzeit. Aeltere, schon verkuerzte Vertraege haben kein Ereignis der laufenden Saison und altern normal.
 */
export function istVorDerAlterungUnterschrieben(gameState: GameState, entry: VertragsEndeEintrag): boolean {
  const laufend = getCurrentSeasonNumber(gameState);
  const laufzeit = normalizeContractLength(entry.contractLength);
  const ende = entry.contractEndSeasonNumber;
  if (laufend == null || laufzeit <= 0 || typeof ende !== "number" || ende < laufend + laufzeit) return false;
  return (gameState.seasonState.contractEvents ?? []).some(
    (event) =>
      event.eventType === "contract_renewed" &&
      event.seasonId === gameState.season.id &&
      event.teamId === entry.teamId &&
      event.playerId === entry.playerId &&
      event.newLength === laufzeit,
  );
}

/**
 * Die letzte Saison, die ein laufender Vertrag deckt. S = laufende Saison:
 * ohne Alterung S + Laufzeit − 1; nach der Alterung (oder in diesem Saisonende davor unterschrieben) S + Laufzeit.
 * `null`, wenn der Spielstand keine Saisonnummer kennt.
 */
export function vertragsEndSaison(gameState: GameState, entry: VertragsEndeEintrag): number | null {
  const laufend = getCurrentSeasonNumber(gameState);
  if (laufend == null) return null;
  const laufzeit = normalizeContractLength(entry.contractLength);
  const zaehltAbKommender = hasSeasonEndContractTickApplied(gameState) || istVorDerAlterungUnterschrieben(gameState, entry);
  const ende = laufend + laufzeit - (zaehltAbKommender ? 0 : 1);
  return ende >= 1 ? ende : null;
}

/**
 * WIE NAH DAS VERTRAGSENDE IST (Chris, 25.12.: „auslaufend bitte rot, nächste season gelb“): `diese` = der Vertrag endet mit der
 * laufenden Saison, `naechste` = mit der folgenden, sonst `null`. Nach der Saisonende-Alterung zaehlt die kommende Saison als laufende,
 * genau wie in `vertragsEndSaison`. Schon verlaengert zaehlt von selbst: gefragt wird mit dem neuen Ende.
 */
export type VertragsEndeNaehe = "diese" | "naechste" | null;

export function vertragsEndeNaehe(gameState: GameState | null | undefined, endSaison: number | null | undefined): VertragsEndeNaehe {
  if (!gameState || endSaison == null) return null;
  const laufend = getCurrentSeasonNumber(gameState);
  if (laufend == null) return null;
  const jetzt = laufend + (hasSeasonEndContractTickApplied(gameState) ? 1 : 0);
  return endSaison <= jetzt ? "diese" : endSaison === jetzt + 1 ? "naechste" : null;
}

/** Auslandsspieler tragen ihre letzte Vertragssaison als Feld `e` in der Schatten-Welt. `null`, wenn er dort nicht steht. */
export function auslandVertragsEndSaison(gameState: GameState, playerId: string): number | null {
  for (const team of gameState.schattenWelt?.teams ?? []) {
    const vertrag = team.spieler.find((s) => s.p === playerId);
    if (vertrag) return vertrag.e;
  }
  return null;
}

/** Wie `vertragsEndSaison`, für Stellen, die nur den Spieler kennen (Kadereintrag bzw. Auslandsvertrag wird nachgeschlagen). `null` ohne Vertrag. */
export function vertragsEndSaisonFuerSpieler(
  gameState: GameState | null | undefined,
  playerId: string | null | undefined,
  teamId?: string | null,
): number | null {
  if (!gameState || !playerId) return null;
  const eintrag = gameState.rosters.find((r) => r.playerId === playerId && (!teamId || r.teamId === teamId));
  if (eintrag) return vertragsEndSaison(gameState, eintrag);
  return teamId ? null : auslandVertragsEndSaison(gameState, playerId);
}

/**
 * Letzte gedeckte Saison eines Vertrags, der über `laufzeit` Saisons NEU unterschrieben wird.
 * `ersteSaison` überschreibt den Beginn (Vormerkung und Vorvertrag beginnen erst nächste Saison: `naechsteSaisonNummer`).
 */
export function neuerVertragEndSaison(
  gameState: Pick<GameState, "season" | "gamePhase"> | null | undefined,
  laufzeit: number,
  ersteSaison?: number | null,
): number | null {
  if (!gameState) return null;
  const erste = ersteSaison ?? ersteGedeckteSaisonNummer(gameState);
  return erste == null ? null : erste + Math.max(1, Math.round(laufzeit)) - 1;
}

/** Die Saison nach der laufenden (Beginn von Vormerkung und Vorvertrag). */
export function naechsteSaisonNummer(gameState: GameState | null | undefined): number | null {
  const laufend = gameState ? getCurrentSeasonNumber(gameState) : null;
  return laufend == null ? null : laufend + 1;
}

/**
 * Letzte gedeckte Saison eines Vertrags, wie er in der Transfer-Chronik steht.
 * Vertragsende: die Saison der Buchung. Abgang: der Restvertrag zählt die Saison der Buchung mit. Zugang: die neue Unterschrift deckt im
 * Saisonende-Fenster erst ab der kommenden Saison. Das Fenster steht nicht immer in `phase` (Käufe tragen auch dort „manual_transfer_window“),
 * deshalb zählt zusätzlich der letzte Spieltag der Saison (`letzterSpieltag`, Fenster sind nur Saisonmitte und Saisonwechsel).
 */
export function transferVertragsEndSaison(
  transfer: Pick<TransferHistoryEntry, "transferType" | "phase" | "seasonId" | "matchdayId" | "remainingContractLength">,
  letzterSpieltag?: number | null,
): number | null {
  const saison = extractSeasonNumber({ seasonId: transfer.seasonId });
  if (saison == null) return null;
  const laufzeit = normalizeContractLength(transfer.remainingContractLength);
  if (transfer.transferType === "contract_exit" || laufzeit <= 0) return saison;
  const spieltag = spieltagNummer(transfer.matchdayId);
  const imSaisonende =
    isSeasonEndPhase((transfer.phase ?? undefined) as GameState["gamePhase"] | undefined) ||
    (!!letzterSpieltag && spieltag === letzterSpieltag);
  const erste = transfer.transferType === "buy" && imSaisonende ? saison + 1 : saison;
  return erste + laufzeit - 1;
}

/** „bis einschl. S4“ */
export function bisEinschlText(saison: number | null | undefined): string {
  return saison == null ? "Laufzeit offen" : `bis einschl. S${saison}`;
}

/** „Vertrag bis einschl. S4“ für einen laufenden Vertrag. */
export function vertragsEndeText(gameState: GameState, entry: VertragsEndeEintrag): string {
  return bisEinschlText(vertragsEndSaison(gameState, entry));
}

export function saisonsText(laufzeit: number): string {
  return `${laufzeit} ${laufzeit === 1 ? "Saison" : "Saisons"}`;
}

/** Im Fließtext einer Forderung: „3 Saisons (bis einschl. S4)“. */
export function laufzeitKlammerText(gameState: Pick<GameState, "season" | "gamePhase"> | null | undefined, laufzeit: number): string {
  const ende = neuerVertragEndSaison(gameState, laufzeit);
  return ende == null ? saisonsText(laufzeit) : `${saisonsText(laufzeit)} (${bisEinschlText(ende)})`;
}

/** Beim Wählen oder Fordern einer Laufzeit: „3 Saisons, bis einschl. S4“. Ohne Saisonnummer nur die Länge. */
export function laufzeitAuswahlText(
  gameState: Pick<GameState, "season" | "gamePhase"> | null | undefined,
  laufzeit: number,
  ersteSaison?: number | null,
): string {
  const ende = neuerVertragEndSaison(gameState, laufzeit, ersteSaison);
  return ende == null ? saisonsText(laufzeit) : `${saisonsText(laufzeit)}, ${bisEinschlText(ende)}`;
}
