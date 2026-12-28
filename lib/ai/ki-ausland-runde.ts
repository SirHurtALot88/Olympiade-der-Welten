/**
 * KI_DIREKT_AUSLAND (Stempel `kiDirektAusland`, Doku `docs/regeln/ausland-direktkauf.md`), DIE RUNDE INS AUSLAND: erst laeuft im Fenster der Handel unter unseren Teams
 * (Gebote, Antworten, Wechsel, Nachruecken). Danach rechnen die KI-Klubs noch einmal, nur auf die Spieler der Auslandsklubs, und bieten mit dem, was an Geld und
 * Kaderplatz uebrig ist. So kommt das Ausland dazu und ersetzt den Handel in der Liga nicht. Ohne Regel oder Fenster ein No-Op ohne Schreiben.
 *
 * GEMEINSAMER_MARKT (Stempel `gemeinsamerMarkt`, nur Fenster zur Saisonmitte): dort kommt stattdessen `fuehreWinterMarktRunde`, NACH den Verkaeufen ans Ausland.
 */
import { aktualisiereKaeuferGebote, kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { kiKauftImAusland } from "@/lib/market/ki-direkt-ausland";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gemeinsamerMarktFuer } from "@/lib/resolve/gemeinsamer-markt";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import type { PersistenceService } from "@/lib/persistence/types";

/** Kauft die KI im offenen Fenster zur Saisonmitte erst nach den Verkaeufen ans Ausland, Liga und Ausland in einer Rechnung? */
export function winterMarktGemeinsam(gameState: GameState): boolean {
  return gemeinsamerMarktFuer(gameState) === "neu" && kiKauftImAusland(gameState) && istMittelFensterOffen(gameState);
}

export function fuehreAuslandsKaufRunde(input: { saveId: string; persistence: PersistenceService }): ReturnType<typeof fuehreAngeboteAus> {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  const gs = save.gameState;
  if (!kiKauftImAusland(gs) || !kaeuferGebotAktiv(gs) || !(istMittelFensterOffen(gs) || istWechselFensterOffen(gs))) return [];
  return bieteUndWechsle(input, save, aktualisiereKaeuferGebote(gs, input.saveId, true));
}

/**
 * GEMEINSAMER_MARKT: die Winter-Kaufrunde NACH den Verkaeufen ans Ausland. Dann sind Geld und Kaderplaetze da; vorher waren die Kader voll und es kam kein
 * einziges Gebot zustande. Jeder KI-Klub vergleicht Liga und Ausland in EINER Rechnung (wie in den Marktrunden) und nimmt den besseren Spieler fuers Geld.
 */
export function fuehreWinterMarktRunde(input: { saveId: string; persistence: PersistenceService }): ReturnType<typeof fuehreAngeboteAus> {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  const gs = save.gameState;
  if (!winterMarktGemeinsam(gs) || !kaeuferGebotAktiv(gs)) return [];
  const klubs = new Set(gs.teams.map((team) => team.teamId).filter((teamId) => istKiTeam(gs, teamId)));
  return bieteUndWechsle(input, save, aktualisiereKaeuferGebote(gs, input.saveId, false, undefined, klubs));
}

function bieteUndWechsle(
  input: { saveId: string; persistence: PersistenceService },
  save: NonNullable<ReturnType<PersistenceService["getSaveById"]>>,
  neu: GameState,
): ReturnType<typeof fuehreAngeboteAus> {
  if (neu === save.gameState || (neu.seasonState.kiGebote?.gebote.length ?? 0) === 0) return [];
  input.persistence.saveSingleplayerState(input.saveId, neu, { status: save.status });
  legeKiAngeboteImAbschluss(input);
  return fuehreAngeboteAus({ ...input, abschluss: false });
}
