/**
 * KI HOLT NACHWUCHS (22.12., Stempel `kiNachwuchs`, Doku `docs/regeln/ki-nachwuchs.md`). Laeuft nach dem Spieltagsabschluss, nur fuer KI-Klubs, nur ueber den normalen Kaufweg
 * (Forderung, Vorstand, Kasse, Kaderplatz, Verkaufssperre gelten wie beim Menschen). Junge Vereinslose (bis 23), bewertet nur mit dem Wissen des Klubs.
 *
 * Erst ab Spieltag 2 (am Spieltag davor hat der Mensch die Freien schon gesehen) und gedrosselt: je Klub hoechstens ein Spieler je Spieltag, ligaweit hoechstens `JE_SPIELTAG`.
 */
import { ruhestaendlerIds } from "@/lib/alter/karriere-aus-lesen";
import { istNachwuchsKiTeam, klubSuchtNachwuchs, nachwuchsWunschVon } from "@/lib/ai/ki-nachwuchs";
import { achsWerte, nachwuchsFaktor, philosophieFuer } from "@/lib/ai/klub-philosophie";
import { baueKiSichtKontext, kiSichtAufSpieler } from "@/lib/ai/ki-nebel";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { darfAufEntwicklungsplatz, entwicklungsKaderVon, istEntwicklungsAlter } from "@/lib/foundation/entwicklungsplaetze-kader";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { kaufReserviert } from "@/lib/market/kauf-vormerkung";
import { zugesagteSpieler } from "@/lib/market/kauf-zusage";
import { getSoldPlayerSeasonBan } from "@/lib/market/transfer-sold-cooldown";
import { executeLocalTransfermarktBuy, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { laufenderSpieltag } from "@/lib/market/vereinslos-sofort-lage";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { kiNachwuchsAktivFuer } from "@/lib/resolve/ki-nachwuchs";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";

export const AI_NACHWUCHS_TRANSFER_SOURCE = "ai_nachwuchs";
export const NACHWUCHS = {
  /** Ligaweit hoechstens so viele Zugaenge je Spieltag. */
  jeSpieltag: 10,
  abSpieltag: 2,
  /** Die Kasse muss Abloese, Handgeld und so viele Jahresgehaelter tragen („wenn er es sich leisten kann“). */
  gehaelterInDerKasse: 2,
  /** So viele Kandidaten probiert ein Klub hoechstens. */
  versuche: 5,
  /** Die Latte: geschaetztes Potenzial mindestens wie die Mitte des eigenen Kaders; der jugendfreundlichste Klub nimmt bis zu so viele Punkte weniger. */
  lattenNachlass: 4,
} as const;

export type AiNachwuchsKauf = { teamId: string; playerId: string };

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Junge freie Spieler (bis 23) der Welt: nicht im Kader, nicht im Ausland, nicht schon jemandem zugesagt. */
export function freieNachwuchsSpieler(gameState: GameState): Player[] {
  const vergeben = new Set<string>([...gameState.rosters.map((r) => r.playerId), ...schattenSpielerIds(gameState), ...zugesagteSpieler(gameState), ...ruhestaendlerIds(gameState)]);
  return gameState.players.filter((p) => !vergeben.has(p.id) && istEntwicklungsAlter(alterVonSpieler(gameState, p.id)));
}

/**
 * Die Kandidaten eines Klubs, beste zuerst: Potenzial pro Preis, beides nur so, wie der Klub es kennt (`ki-nebel.ts` fuer Potenzial, `klub-wissen.ts` fuer den Marktwert).
 * Wer unter der Latte liegt (geschaetztes Potenzial unter der Mitte des eigenen Kaders), bleibt frei: ein Talentplatz ist kein Fuellplatz.
 */
export function nachwuchsKandidaten(gameState: GameState, teamId: string, freie: readonly Player[]): string[] {
  const potenzial = new Map((gameState.playerPotential ?? []).map((p) => [p.playerId, p.hiddenPotentialScore ?? null] as const));
  const sicht = baueKiSichtKontext(gameState, teamId);
  const wissen = klubWissenFuer(gameState, teamId);
  const geschaetzt = (spieler: Player) => {
    const wahr = potenzial.get(spieler.id) ?? null;
    return sicht ? kiSichtAufSpieler(sicht, spieler, wahr).potential : wahr;
  };
  const eigene = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kaderPotenzial = gameState.players
    .filter((p) => eigene.has(p.id))
    .map(geschaetzt)
    .filter((w): w is number => typeof w === "number" && Number.isFinite(w))
    .sort((a, b) => a - b);
  const mitte = kaderPotenzial.length ? kaderPotenzial[Math.floor(kaderPotenzial.length / 2)]! : 0;
  const latte = mitte - (nachwuchsWunschVon(gameState, teamId)?.neigung ?? 0) * NACHWUCHS.lattenNachlass;
  const linie = philosophieFuer(gameState, teamId);
  return freie
    .map((spieler) => {
      const pot = geschaetzt(spieler);
      const mw = wissen ? wissen.spieler(spieler).marktwert : marktwertFuer(gameState, spieler);
      return { id: spieler.id, wert: typeof pot === "number" && Number.isFinite(pot) && pot >= latte ? (Math.pow(Math.max(1, pot), 1.5) * nachwuchsFaktor(linie, achsWerte(spieler))) / (Math.max(0, mw) + 5) : 0 };
    })
    .filter((z) => z.wert > 0)
    .sort((a, b) => b.wert - a.wert || (a.id < b.id ? -1 : 1))
    .map((z) => z.id);
}

export function fuehreKiNachwuchsAus(input: { saveId: string; persistence?: PersistenceService }): AiNachwuchsKauf[] {
  const lese = () => (input.persistence ?? createPersistenceService()).getSaveById(input.saveId)?.gameState;
  const start = lese();
  if (!start || !kiNachwuchsAktivFuer(start)) return [];
  if ((start.gamePhase ?? "season_active") !== "season_active" || start.seasonState.leagueSetupStatus === "in_progress") return [];
  const tag = laufenderSpieltag(start);
  if (tag.nummer < NACHWUCHS.abSpieltag) return [];
  const seasonId = start.season.id;
  const matchdayId = start.matchdayState.matchdayId;
  const reihenfolge = start.teams
    .filter((team) => istNachwuchsKiTeam(start, team.teamId) && klubSuchtNachwuchs(start, team.teamId))
    .map((team) => team.teamId)
    .sort((a, b) => hash(`${seasonId}|${matchdayId}|${a}`) - hash(`${seasonId}|${matchdayId}|${b}`) || (a < b ? -1 : 1));

  const kaeufe: AiNachwuchsKauf[] = [];
  for (const teamId of reihenfolge) {
    if (kaeufe.length >= NACHWUCHS.jeSpieltag) break;
    const state = lese();
    if (!state) break;
    let versuche = 0;
    for (const playerId of nachwuchsKandidaten(state, teamId, freieNachwuchsSpieler(state))) {
      if (versuche >= NACHWUCHS.versuche) break;
      // Ueber dem Normalmaximum nur auf einen freien Entwicklungsplatz.
      const kader = entwicklungsKaderVon(state, teamId);
      if (kader.groesse >= kader.normalMax && !darfAufEntwicklungsplatz(state, teamId, playerId)) continue;
      if (getSoldPlayerSeasonBan({ gameState: state, playerId, teamId })) continue;
      versuche += 1;
      const params = { saveId: input.saveId, seasonId, teamId, playerId, transferSource: AI_NACHWUCHS_TRANSFER_SOURCE };
      const vorschau = previewLocalTransfermarktBuy(params);
      if (!vorschau.canBuy || vorschau.cashBefore == null) continue;
      const bindet = (vorschau.purchasePrice ?? 0) + (vorschau.handgeld?.betrag ?? 0) + (vorschau.salary ?? 0) * NACHWUCHS.gehaelterInDerKasse;
      if (bindet > vorschau.cashBefore - kaufReserviert(state, teamId)) continue;
      const ergebnis = executeLocalTransfermarktBuy(params);
      if (ergebnis.canBuy && ergebnis.transferCreated) {
        kaeufe.push({ teamId, playerId });
        break;
      }
    }
  }
  return kaeufe;
}
