/**
 * KI_DIREKT_AUSLAND (Stempel `kiDirektAusland`, Doku `docs/regeln/ausland-direktkauf.md`), DIE RUNDE INS AUSLAND: erst laeuft im Fenster der Handel unter unseren Teams
 * (Gebote, Antworten, Wechsel, Nachruecken). Danach rechnen die KI-Klubs noch einmal, nur auf die Spieler der Auslandsklubs, und bieten mit dem, was an Geld und
 * Kaderplatz uebrig ist. So kommt das Ausland dazu und ersetzt den Handel in der Liga nicht. Ohne Regel oder Fenster ein No-Op ohne Schreiben.
 */
import { aktualisiereKaeuferGebote, kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { kiKauftImAusland } from "@/lib/market/ki-direkt-ausland";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import type { PersistenceService } from "@/lib/persistence/types";

export function fuehreAuslandsKaufRunde(input: { saveId: string; persistence: PersistenceService; teamIds?: readonly string[] }): ReturnType<typeof fuehreAngeboteAus> {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  const gs = save.gameState;
  if (!kiKauftImAusland(gs) || !kaeuferGebotAktiv(gs) || !(istMittelFensterOffen(gs) || istWechselFensterOffen(gs))) return [];
  const neu = aktualisiereKaeuferGebote(gs, input.saveId, true, input.teamIds);
  if (neu === gs || (neu.seasonState.kiGebote?.gebote.length ?? 0) === 0) return [];
  input.persistence.saveSingleplayerState(input.saveId, neu, { status: save.status });
  legeKiAngeboteImAbschluss(input);
  return fuehreAngeboteAus({ ...input, abschluss: false });
}
