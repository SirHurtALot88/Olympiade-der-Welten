/**
 * MARKTRUNDEN (27.12., Paket K4, Stempel `kiFensterPlan`, Doku `docs/regeln/ki-marktrunden.md`): die Fenster laufen für die KI in
 * Schritten statt in einem Schlag. Sommer: Saisonende (zwei Schritte), dann die Preseason-Marktwoche in drei Runden (Auftakt,
 * Gegenangebote, Deadline Day). Der Winter läuft weiter über `winterpause-wirkung.ts`.
 *
 * Geboten und geantwortet wird mit denselben Wegen wie sonst auch (`aktualisiereKaeuferGebote`, `legeKiAngebote`, `fuehreKiNachfassenAus`,
 * `fuehreAngeboteAus`). Jeder Schritt läuft je Saison genau einmal, egal wie viele Menschen klicken.
 *
 * KI-Geschäfte fallen erst am ENDE einer Runde (nachdem die Menschen geklickt haben): die KI hat keinen Vorsprung. Am Anfang der
 * Marktwoche entstehen nur Gebote an Menschen, nach dem Deadline Day nur noch Geschäfte unter KI-Klubs.
 */
import { aktualisiereKaeuferGebote, kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState, KiGebot } from "@/lib/data/olyDataTypes";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { seededFormJitter } from "@/lib/lineups/legacy-lineup-modifiers";
import { angebotVorgangAktiv, fuehreAngeboteAus, kiAntwortetFuer, kiKaeuferAktiv, type AngebotAusfuehrung } from "@/lib/market/angebot-vorgang";
import { legeKiAngebote } from "@/lib/market/ki-kaeufer-ablauf";
import { fuehreKiNachfassenAus } from "@/lib/market/ki-nachfassen";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { imNachholFenster } from "@/lib/market/transfer-wechsel-fenster";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import type { PersistenceService } from "@/lib/persistence/types";
import { marktRundeVon, marktRundenAktiv } from "@/lib/season/markt-runden-stand";
import { kalenderFuer } from "@/lib/season/saison-kalender";

export type KiMarktSchritt = "abend" | "abschiede" | "auftakt" | "runde1" | "runde2" | "runde3";

/**
 * Startwerte (ungemessen): welcher Anteil der KI-Klubs in einem Schritt Gebote rechnet, wem er bieten darf und wie weit er über die
 * übliche Eröffnung hinausgeht (0 = wie sonst, 1 = gleich sein Höchstes).
 */
export const MARKT_SCHRITT: Record<KiMarktSchritt, { anteil: number; an: "menschen" | "alle" | "ki"; naeher: number; nachfassen: boolean }> = {
  abend: { anteil: 0.25, an: "alle", naeher: 0, nachfassen: false },
  abschiede: { anteil: 0.25, an: "alle", naeher: 0, nachfassen: false },
  auftakt: { anteil: 0.65, an: "menschen", naeher: 0, nachfassen: true },
  runde1: { anteil: 0.5, an: "alle", naeher: 0, nachfassen: true },
  runde2: { anteil: 0.6, an: "alle", naeher: 0.5, nachfassen: true },
  runde3: { anteil: 0.7, an: "ki", naeher: 0.5, nachfassen: false },
};

/** Ein Geschäft, das in diesem Schritt zustande kam (öffentlich wie die Transferhistorie). */
export type KiMarktWechsel = { playerId: string; vonTeamId: string; zuTeamId: string; betrag: number };

/** Laufen die Runden hier auch serverseitig (Angebots-Vorgang, KI als Käufer)? */
function rundenRechnen(gameState: GameState): boolean {
  return marktRundenAktiv(gameState) && angebotVorgangAktiv(gameState) && kiKaeuferAktiv(gameState) && kaeuferGebotAktiv(gameState);
}

export function schrittErledigt(gameState: GameState, schritt: KiMarktSchritt): boolean {
  const stand = gameState.seasonState.kiMarktRunden;
  return stand?.seasonId === gameState.season.id && stand.erledigt.includes(schritt);
}

function bietende(gameState: GameState, saveId: string, schritt: KiMarktSchritt): string[] {
  return gameState.teams
    .map((team) => team.teamId)
    .filter((teamId) => istKiTeam(gameState, teamId) && (seededFormJitter(`markt-runde|${saveId}|${gameState.season.id}|${schritt}|${teamId}`, 1) + 1) / 2 < MARKT_SCHRITT[schritt].anteil)
    .sort();
}

/** Die neuen Gebote eines Schritts. Rein; die Gebote des Fensters (`kiGebote`) bleiben, wie sie waren. */
export function kiMarktGebote(gameState: GameState, saveId: string, schritt: KiMarktSchritt): GameState {
  const regel = MARKT_SCHRITT[schritt];
  const teamIds = bietende(gameState, saveId, schritt);
  if (teamIds.length === 0) return gameState;
  const gerechnet = aktualisiereKaeuferGebote(gameState, saveId, false, teamIds);
  if (gerechnet === gameState) return gameState;
  const passt = (gebot: KiGebot) => regel.an === "alle" || (regel.an === "menschen") === !kiAntwortetFuer(gameState, gebot.besitzerTeamId);
  const gebote = (gerechnet.seasonState.kiGebote?.gebote ?? []).filter(passt);
  if (gebote.length === 0) return gameState;
  const mit = legeKiAngebote(
    { ...gerechnet, seasonState: { ...gerechnet.seasonState, kiGebote: { ...gerechnet.seasonState.kiGebote!, gebote } } },
    { eroeffnungNaeher: regel.naeher },
  );
  if ((mit.seasonState.angebote?.length ?? 0) <= (gameState.seasonState.angebote?.length ?? 0)) return gameState;
  return { ...mit, seasonState: { ...mit.seasonState, kiGebote: gameState.seasonState.kiGebote } };
}

function merkeSchritt(gameState: GameState, schritt: KiMarktSchritt, wechsel: KiMarktWechsel[]): GameState {
  const bisher = gameState.seasonState.kiMarktRunden;
  const stand = bisher?.seasonId === gameState.season.id ? bisher : { seasonId: gameState.season.id, erledigt: [] as string[], wechsel: {} as Record<string, KiMarktWechsel[]> };
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      kiMarktRunden: { seasonId: stand.seasonId, erledigt: [...new Set([...stand.erledigt, schritt])], wechsel: { ...stand.wechsel, [schritt]: wechsel } },
    },
  };
}

function geschaefte(gameState: GameState, ergebnisse: readonly AngebotAusfuehrung[]): KiMarktWechsel[] {
  return ergebnisse
    .filter((ergebnis) => ergebnis.ergebnis === "ausgefuehrt")
    .flatMap((ergebnis) => {
      const angebot = gameState.seasonState.angebote?.find((eintrag) => eintrag.id === ergebnis.angebotId);
      return angebot ? [{ playerId: angebot.playerId, vonTeamId: angebot.verkaeuferTeamId, zuTeamId: angebot.kaeuferTeamId, betrag: ergebnis.preis ?? angebot.betrag }] : [];
    })
    .sort((a, b) => b.betrag - a.betrag);
}

/**
 * Ein Schritt am Spielstand: nachfassen, neue Gebote, die KI-Verkäufer antworten, abgemachte Wechsel gehen durch. In der Preseason gilt
 * das Fenster dafür als offen (wie bei den Nachholrunden); am Saisonende nur, wenn es wirklich offen ist. Ein Fehler hält die Woche nie auf.
 */
export function kiMarktRunde(input: { saveId: string; persistence: PersistenceService; schritt: KiMarktSchritt }): KiMarktWechsel[] {
  const { saveId, persistence, schritt } = input;
  const vorher = persistence.getSaveById(saveId);
  if (!vorher || !rundenRechnen(vorher.gameState) || schrittErledigt(vorher.gameState, schritt)) return [];
  const preseason = schritt !== "abend" && schritt !== "abschiede";
  let wechsel: KiMarktWechsel[] = [];
  const lauf = () => {
    if (MARKT_SCHRITT[schritt].nachfassen) fuehreKiNachfassenAus({ saveId, persistence, kiAntworten: true });
    const save = persistence.getSaveById(saveId)!;
    const mitGeboten = kiMarktGebote(save.gameState, saveId, schritt);
    if (mitGeboten !== save.gameState) persistence.saveSingleplayerState(saveId, mitGeboten, { status: save.status });
    const ergebnisse = fuehreAngeboteAus({ saveId, persistence, abschluss: false, kiAntworten: true });
    const danach = persistence.getSaveById(saveId)!;
    wechsel = geschaefte(danach.gameState, ergebnisse);
    persistence.saveSingleplayerState(saveId, merkeSchritt(danach.gameState, schritt, wechsel), { status: danach.status });
    gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
  };
  try {
    mitRechenMerker(() => gesammeltSpeichern(saveId, () => (preseason ? imNachholFenster(lauf) : lauf())));
  } catch (error) {
    console.warn(`[markt-runde] ${schritt} uebersprungen:`, error);
  }
  return wechsel;
}

/**
 * Holt einen Schritt der Marktwoche nach, der liegen blieb (Neustart oder Fehler nach dem Klick). `true`: eben nachgeholt, dann soll die
 * Seite neu laden, bevor jemand die Runde abhakt.
 */
export function holeMarktRundeNach(saveId: string, persistence: PersistenceService): boolean {
  const save = persistence.getSaveById(saveId);
  if (!save) return false;
  const woche = kalenderFuer(save.gameState)?.aktuell;
  const runde = marktRundeVon(save.gameState);
  if (!woche || runde == null) return false;
  const schritt: KiMarktSchritt = runde === 1 ? "auftakt" : (`runde${runde - 1}` as KiMarktSchritt);
  if (schrittErledigt(save.gameState, schritt)) return false;
  kiMarktRunde({ saveId, persistence, schritt });
  const danach = persistence.getSaveById(saveId);
  return Boolean(danach && schrittErledigt(danach.gameState, schritt));
}
