/**
 * DER WICHTIGSTE GRUND EINES ABGANGS (28.12., Stempel `wortZaehlt`): ein kurzes Wort am Eintrag der Transfer-Historie, gerechnet
 * aus dem Stand VOR dem Wechsel. Reihenfolge = Gewicht: gebrochenes Wort, Spielzeit, Stimmung, dann der Anlass des Klubs.
 */
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { buildPlayerSeasonPerformance } from "@/lib/foundation/player-season-performance";
import { rollenSoll, ruhtGerade } from "@/lib/morale/wort-zaehlt";
import { wortZaehltAktivFuer } from "@/lib/resolve/wort-zaehlt";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";

export function mitAbgangsGrund(davor: GameState, eintrag: TransferHistoryEntry): TransferHistoryEntry {
  const teamId = eintrag.fromTeamId;
  if (!teamId || !wortZaehltAktivFuer(davor)) return eintrag;
  return { ...eintrag, abgang: grundVon(davor, teamId, eintrag) };
}

function grundVon(davor: GameState, teamId: string, eintrag: TransferHistoryEntry): NonNullable<TransferHistoryEntry["abgang"]> {
  const zusage = davor.rosters.find((r) => r.teamId === teamId && r.playerId === eintrag.playerId)?.rollenVersprechen;
  const spieltage = resolveSeasonTotalMatchdays(davor);
  const gewertet = Math.min(spieltage, (davor.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === davor.season.id).length);
  if (zusage && gewertet >= 3 && !ruhtGerade(davor, teamId, eintrag.playerId)) {
    const soll = (rollenSoll(davor, zusage, spieltage) * gewertet) / spieltage;
    if ((buildPlayerSeasonPerformance(davor, eintrag.playerId)?.appearances ?? 0) < soll - 1) return zusage.vertrag ? "spielzeit" : "wort";
  }
  const moral = davor.playerMoraleState?.find((m) => m.playerId === eintrag.playerId && m.teamId === teamId)?.morale;
  if (moral != null && moral < 40) return "stimmung";
  if (eintrag.transferType === "contract_exit") return "vertragsende";
  const anlass = eintrag.grund ?? "";
  if (/cash|kosten/.test(anlass)) return "geld";
  if (/upgrade|umbau|ausgleich/.test(anlass)) return "sportlich";
  return "angebot";
}
