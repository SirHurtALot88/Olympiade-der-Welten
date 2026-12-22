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
import { hatZugesagtenWechsel } from "@/lib/market/angebot-lesen";
import { mindestGehaltImWechsel, mitWechselGehalt } from "@/lib/market/wechsel-gehalt";
import type { GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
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
  // Wer schon zugesagt ist (angenommenes Angebot), wird nicht vermittelt; der Auftrag bleibt liegen, bis der Wechsel gebucht ist.
  const auftraege = (save.gameState.seasonState.verkaufVormerkungen ?? []).filter(
    (v) => v.vermittler && !hatZugesagtenWechsel(save.gameState, v.teamId, v.playerId),
  );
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
      const kauf = executeLocalTransfermarktBuy(mitWechselGehalt({
        saveId: input.saveId,
        seasonId: snapshot.season.id,
        teamId: bieter.teamId,
        playerId: v.playerId,
        transferSource: "spielervermittler",
        purchasePriceOverride: preis,
        purchasePriceOverrideReason: "spielervermittler",
        klubAbloese: true,
        bypassSoldThisSeasonCooldown: true,
        idempotencyKey: `${schluessel}:kauf`,
      }, mindestGehaltImWechsel(snapshot, snapshot.rosters.find((r) => r.id === v.activePlayerId))));
      if (!kauf.activePlayerCreated) {
        // Der Kaeufer kann doch nicht (Kasse, Vorstand, Kaderplatz): der Verkauf wird zurueckgenommen, kein Geisterwechsel.
        // `restoresPreviousState`: absichtlich aelterer Stand; ohne die Flagge weist ihn der Koop-Schreibschutz ab und nur der Verkauf bliebe.
        input.persistence.saveSingleplayerState(input.saveId, snapshot, { status: vorher.status, restoresPreviousState: true });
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

/** So viele Angebote zeigt der Vermittler je Auftrag (die besten). */
export const VERMITTLER_MAX_ANGEBOTE = 3;

/**
 * ANGEBOTE HOLEN, WANN IMMER (Chris 19.12. 23:17): wer den Vermittler beauftragt, bekommt die Angebote nicht erst im Fenster, sondern innerhalb eines
 * Spieltags: direkt beim Beauftragen (Route) und danach bei jedem Spieltagsabschluss neu. Rein (schreibt nichts). Jeder Auftrag bekommt
 * `angebote` (echte KI-Teams mit Bedarf und Geld, beste zuerst, Preis in der Spanne von heute) und `geprueftAm`. Ausgefuehrt wird weiter erst im
 * Fenster (kein Sofortverkauf, Regel 18.12.); dort wird mit dem dann besten Kaeufer neu geprueft. Ohne Auftrag dieselbe Referenz.
 */
export function sucheVermittlerAngebote(gameState: GameState, saveId: string | null = null): GameState {
  const liste = gameState.seasonState.verkaufVormerkungen ?? [];
  if (!liste.some((v) => v.vermittler)) return gameState;
  const gueltig = liste
    .filter((v) => v.vermittler)
    .map((v) => ({ v, angebot: vermittlerAngebotFuer(gameState, v.activePlayerId) }))
    .filter(({ v, angebot }) => Boolean(angebot) && !istVerletzt(gameState, v.playerId, v.teamId));
  const kaeufer = vermittlerKaeufer(
    gameState,
    gueltig.map(({ v, angebot }) => ({ playerId: v.playerId, preisMin: angebot!.preisMin })),
    saveId,
  );
  const stand = gameState.matchdayState.matchdayId ?? null;
  const neu = liste.map((v) => {
    const treffer = gueltig.find((g) => g.v === v);
    if (!v.vermittler || !treffer) return v;
    const angebote = (kaeufer.get(v.playerId) ?? []).slice(0, VERMITTLER_MAX_ANGEBOTE).map((k) => ({
      teamId: k.teamId,
      preis: Math.round(Math.min(treffer.angebot!.preisMax, Math.max(treffer.angebot!.preisMin, k.zb)) * 100) / 100,
    }));
    return { ...v, vermittler: { ...v.vermittler, mwFix: treffer.angebot!.mwFix, preisMin: treffer.angebot!.preisMin, preisMax: treffer.angebot!.preisMax, angebote, geprueftAm: stand } };
  });
  return { ...gameState, seasonState: { ...gameState.seasonState, verkaufVormerkungen: neu } };
}

/** Spieltagsabschluss-Hook: Angebote aller Auftraege auffrischen und speichern. Ohne Auftrag ein No-Op ohne Schreiben. */
export function fuehreVermittlerSucheAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  const nachher = sucheVermittlerAngebote(save.gameState, input.saveId);
  if (nachher === save.gameState) return false;
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
