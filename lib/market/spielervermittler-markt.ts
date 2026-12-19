/**
 * SPIELERVERMITTLER IM FENSTER (Chris 19.12.: kein garantierter Verkauf, keine Geister-Transfers).
 *
 * Sobald ein Verkaufsfenster offen ist, sucht der Vermittler fuer jeden Auftrag (`seasonState.verkaufVormerkungen[].vermittler`) ein ECHTES
 * KI-Team (`vermittlerKaeufer`: Bedarf und Geld). Der Wechsel besteht aus zwei echten Buchungen: Verkauf des Spielers zum Preis P (Erloes
 * abzueglich Vertragsrest wie jeder Verkauf) und Kauf durch das Team zum selben Preis P (Kasse, Vorstand, Kaderplatz, Gehalt wie jeder Kauf).
 * Geht der Kauf nicht durch, wird der Verkauf zurueckgenommen (Stand von vorher) und das naechste Team versucht; findet sich keins, bleibt der
 * Spieler beim Verkaeufer, der Auftrag faellt weg und eine Zeile im Verlauf sagt es. Kein Pool, kein Systemkaeufer, nie ein Menschen-Team als Kaeufer.
 * Preis P = so hoch wie der Kaeufer zahlen will, hoechstens das obere Ende der Spanne, mindestens das untere (Spanne auf dem Marktwert DIESES Zeitpunkts).
 */
import type { GameLogEntry } from "@/lib/data/olyDataTypes";
import { vermittlerKaeufer } from "@/lib/ai/kaeufer-gebot";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import { vermittlerAngebotFuer } from "@/lib/market/spielervermittler";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import type { PersistenceService } from "@/lib/persistence/types";

/** So viele Kaeufer versucht der Vermittler je Auftrag, bevor er aufgibt. */
export const VERMITTLER_MAX_KAEUFER_VERSUCHE = 4;

export type VermittlerAuftragErgebnis = {
  teamId: string;
  activePlayerId: string;
  ergebnis: "verkauft" | "kein_kaeufer" | "entfallen";
  kaeuferTeamId?: string;
  preis?: number;
  erloes?: number;
};

export function fuehreVermittlerAuftraegeAus(input: { saveId: string; persistence: PersistenceService }): VermittlerAuftragErgebnis[] {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  const auftraege = (save.gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => v.vermittler);
  if (auftraege.length === 0 || !isTransferSellPhaseOpen(save.gameState)) return [];

  // Wer ist noch im Kader, gesund und hat einen Marktwert? Der Rest faellt weg.
  const gueltig = auftraege
    .map((v) => ({ v, angebot: vermittlerAngebotFuer(save.gameState, v.activePlayerId) }))
    .filter(({ v, angebot }) => {
      const platz = save.gameState.rosters.find((r) => r.id === v.activePlayerId && r.teamId === v.teamId);
      return Boolean(platz && angebot && !istVerletzt(save.gameState, v.playerId, v.teamId));
    });
  const kaeufer = vermittlerKaeufer(
    save.gameState,
    gueltig.map(({ v, angebot }) => ({ playerId: v.playerId, preisMin: angebot!.preisMin })),
    input.saveId,
  );

  const ergebnisse: VermittlerAuftragErgebnis[] = [];
  const logs: GameLogEntry[] = [];
  const namen = (stand: NonNullable<ReturnType<PersistenceService["getSaveById"]>>["gameState"], playerId: string, teamId: string) => ({
    spieler: stand.players.find((p) => p.id === playerId)?.name ?? "Spieler",
    team: stand.teams.find((t) => t.teamId === teamId)?.name ?? teamId,
  });
  const logZeile = (id: string, message: string): GameLogEntry => ({ id: `vermittler-log-${id}-${Date.now()}-${logs.length}`, type: "transfer" as const, message, createdAt: new Date().toISOString() });

  for (const v of auftraege) {
    const eintrag = gueltig.find((g) => g.v === v);
    const frisch = input.persistence.getSaveById(input.saveId);
    if (!frisch) break;
    const n = namen(frisch.gameState, v.playerId, v.teamId);
    if (!eintrag) {
      ergebnisse.push({ teamId: v.teamId, activePlayerId: v.activePlayerId, ergebnis: "entfallen" });
      logs.push(logZeile(v.id, `Vermittler: ${n.spieler} ist nicht mehr zu vermitteln (nicht mehr im Kader oder verletzt). Der Auftrag entfällt.`));
      continue;
    }
    const angebot = eintrag.angebot!;
    const liste = (kaeufer.get(v.playerId) ?? []).slice(0, VERMITTLER_MAX_KAEUFER_VERSUCHE);
    let erledigt: VermittlerAuftragErgebnis | null = null;
    for (const bieter of liste) {
      const vorher = input.persistence.getSaveById(input.saveId);
      if (!vorher) break;
      const snapshot = vorher.gameState;
      const preis = Math.round(Math.min(angebot.preisMax, Math.max(angebot.preisMin, bieter.zb)) * 100) / 100;
      const schluessel = `vermittler:${v.id}:${snapshot.season.id}:${snapshot.season.currentMatchday}:${bieter.teamId}`;
      const verkauf = executeLocalTransfermarktSell({
        saveId: input.saveId,
        seasonId: snapshot.season.id,
        teamId: v.teamId,
        activePlayerId: v.activePlayerId,
        transferSource: "verkauf_vormerkung",
        vermittlerPreis: preis,
        idempotencyKey: `${schluessel}:verkauf`,
      });
      if (!verkauf.activePlayerRemoved) continue; // nichts geaendert, naechster Kaeufer (gleicher Verkauf scheitert aber meist wieder)
      const kauf = executeLocalTransfermarktBuy({
        saveId: input.saveId,
        seasonId: snapshot.season.id,
        teamId: bieter.teamId,
        playerId: v.playerId,
        transferSource: "spielervermittler",
        purchasePriceOverride: preis,
        purchasePriceOverrideReason: "spielervermittler",
        bypassSoldThisSeasonCooldown: true,
        idempotencyKey: `${schluessel}:kauf`,
      });
      if (!kauf.activePlayerCreated) {
        // Der Kaeufer kann doch nicht (Kasse, Vorstand, Kaderplatz): der Verkauf wird zurueckgenommen, kein Geisterwechsel.
        input.persistence.saveSingleplayerState(input.saveId, snapshot, { status: vorher.status });
        continue;
      }
      erledigt = { teamId: v.teamId, activePlayerId: v.activePlayerId, ergebnis: "verkauft", kaeuferTeamId: bieter.teamId, preis, erloes: verkauf.netProceeds ?? undefined };
      break;
    }
    const nach = input.persistence.getSaveById(input.saveId);
    if (erledigt && nach) {
      ergebnisse.push(erledigt);
      const kn = namen(nach.gameState, v.playerId, erledigt.kaeuferTeamId!);
      logs.push(logZeile(v.id, `Vermittler: ${n.spieler} wechselt von ${n.team} zu ${kn.team} für ${erledigt.preis!.toFixed(1)} C${erledigt.erloes != null ? ` (Erlös ${erledigt.erloes.toFixed(1)} C)` : ""}.`));
    } else {
      ergebnisse.push({ teamId: v.teamId, activePlayerId: v.activePlayerId, ergebnis: "kein_kaeufer" });
      logs.push(logZeile(v.id, `Vermittler: Kein Team nimmt ${n.spieler} zu ${angebot.preisMin.toFixed(1)} bis ${angebot.preisMax.toFixed(1)} C (Bedarf und Geld fehlen). Er bleibt bei ${n.team}.`));
    }
  }

  // Alle bearbeiteten Auftraege raus, je Ergebnis eine Zeile im Verlauf.
  const stand = input.persistence.getSaveById(input.saveId);
  if (!stand) return ergebnisse;
  const weg = new Set(auftraege.map((v) => v.id));
  input.persistence.saveSingleplayerState(
    input.saveId,
    {
      ...stand.gameState,
      logs: [...stand.gameState.logs, ...logs],
      seasonState: {
        ...stand.gameState.seasonState,
        verkaufVormerkungen: (stand.gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => !weg.has(v.id)),
      },
    },
    { status: stand.status },
  );
  return ergebnisse;
}
