/**
 * FENSTERSCHLUSS (Stempel `fensterUeberhang`): wer ueber dem Hoechstkader liegt, muss runter. KI-Klubs und Menschen, die Verkaeufe an die KI
 * delegiert haben, verkaufen hier automatisch an einen echten Abnehmer (erst unsere Liga, sonst Ausland). Wer selbst verkauft, sperrt "Weiter".
 */
import { abnehmerInteresse, abnehmerKandidat, auslandsAbnehmer, mitFreiemPlatz } from "@/lib/ai/ki-tausch-abnehmer";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { abfindungFuer } from "@/lib/market/abgabe-aufloesung";
import { kaderUeberhangSperrgruende, ueberMax, verkauftSelbst } from "@/lib/market/kader-zu-voll";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { fensterUeberhangAktivFuer } from "@/lib/resolve/fenster-ueberhang";
import { vertragAufloesenAktivFuer } from "@/lib/resolve/vertrag-aufloesen";
import { verkaufeUeberVermittlerInsAusland } from "@/lib/schatten/auslands-angebote";

export { kaderUeberhangSperrgruende };

const QUELLE = "fenster_ueberhang";

/** Verkauft EINEN Spieler des Teams an einen echten Klub; bei jedem Fehlschlag steht der Stand wie vorher. */
function verkaufeEinen(saveId: string, persistence: PersistenceService, teamId: string, eintrag: RosterEntry): boolean {
  const save = persistence.getSaveById(saveId);
  if (!save) return false;
  const gs = save.gameState;
  const zurueck = () => void persistence.saveSingleplayerState(saveId, gs, { status: save.status, restoresPreviousState: true });
  const kandidat = abnehmerKandidat(gs, eintrag);
  const interessenten = mitFreiemPlatz(gs, abnehmerInteresse(gs, [kandidat], saveId).get(eintrag.playerId) ?? [], [teamId]).slice(0, 4);
  for (const klub of interessenten) {
    const preis = Math.round(Math.min(kandidat.wert, Math.max(kandidat.preisMin, klub.zb)) * 100) / 100;
    const schluessel = `${QUELLE}:${gs.season.id}:${gs.matchdayState.matchdayId}:${eintrag.playerId}:${klub.teamId}`;
    try {
      const verkauf = executeLocalTransfermarktSell({ saveId, seasonId: gs.season.id, teamId, activePlayerId: eintrag.id, transferSource: QUELLE, vermittlerPreis: preis, idempotencyKey: `${schluessel}:verkauf` });
      if (verkauf.activePlayerRemoved) {
        const kauf = executeLocalTransfermarktBuy({
          saveId, seasonId: gs.season.id, teamId: klub.teamId, playerId: eintrag.playerId, transferSource: QUELLE,
          purchasePriceOverride: preis, purchasePriceOverrideReason: QUELLE, klubAbloese: true, bypassSoldThisSeasonCooldown: true, idempotencyKey: `${schluessel}:kauf`,
        });
        if (kauf.activePlayerCreated) return true;
      }
    } catch {
      // naechster Klub
    }
    zurueck();
  }
  for (const klub of auslandsAbnehmer(gs, kandidat)) {
    try {
      if (verkaufeUeberVermittlerInsAusland({ saveId, persistence, teamId, activePlayerId: eintrag.id, klubId: klub.klubId, preis: klub.preis })) return true;
    } catch {
      // naechster Klub
    }
    zurueck();
  }
  return false;
}

/**
 * Kein Klub will ihn: der Vertrag wird aufgeloest (Abgabe an den freien Markt, Abfindung nach der geltenden Regel). `false` = geht bei ihm nicht.
 */
function loeseEinenAuf(saveId: string, persistence: PersistenceService, teamId: string, eintrag: RosterEntry): boolean {
  const save = persistence.getSaveById(saveId);
  if (!save) return false;
  const gs = save.gameState;
  try {
    return executeLocalTransfermarktSell({
      saveId, seasonId: gs.season.id, teamId, activePlayerId: eintrag.id, transferSource: QUELLE, aufloesen: vertragAufloesenAktivFuer(gs),
      idempotencyKey: `${QUELLE}:${gs.season.id}:${gs.matchdayState.matchdayId}:${eintrag.playerId}:aufloesung`,
    }).activePlayerRemoved;
  } catch {
    persistence.saveSingleplayerState(saveId, gs, { status: save.status, restoresPreviousState: true });
    return false;
  }
}

/** Wer in der Aufstellung des laufenden Spieltags steht (beide Disziplinen). */
function aufgestellteSpieler(gs: GameState, teamId: string): Set<string> {
  return new Set(
    (gs.seasonState.lineupDrafts ?? [])
      .filter((d) => d.teamId === teamId && d.seasonId === gs.season.id && d.matchdayId === gs.matchdayState.matchdayId)
      .flatMap((d) => d.entries.map((e) => e.playerId)),
  );
}

/**
 * Vor dem Fensterschluss: KI und voll delegierte Teams auf den Hoechstkader bringen. Erst Verkauf an einen echten Klub (billigster zuerst), und
 * nur wenn keiner einen der Ueberzaehligen nimmt, Vertrag aufloesen: niemand verlaesst das Fenster mit zu vollem Kader (Chris, 02.01.).
 *
 * WER AUFGESTELLT IST, BLEIBT. An Spieltag 11 verkaufte dieser Schritt beim Buchen einen gerade gewerteten Spieler; die Aufstellung galt danach als
 * unvollstaendig und die zweite Disziplin liess sich nicht mehr buchen.
 */
export function raeumeKaderUeberhang(input: {
  saveId: string;
  persistence: PersistenceService;
  /** Nur dieses Team, auch wenn es selbst verkauft („Die KI soll das machen“): dann nur Verkauf, aufgeloest wird dort nichts. */
  imAuftragVon?: string;
}): void {
  const start = input.persistence.getSaveById(input.saveId)?.gameState;
  if (!start || !fensterUeberhangAktivFuer(start)) return;
  const auftrag = input.imAuftragVon ?? null;
  for (const { teamId } of auftrag ? [{ teamId: auftrag }] : start.teams) {
    const versucht = new Set<string>();
    const unaufloesbar = new Set<string>();
    for (;;) {
      const gs = input.persistence.getSaveById(input.saveId)?.gameState;
      if (!gs || (!auftrag && verkauftSelbst(gs, teamId)) || ueberMax(gs, teamId) <= 0) break;
      const mw = (id: string) => gs.players.find((p) => p.id === id)?.marketValue ?? 0;
      const aufgestellt = aufgestellteSpieler(gs, teamId);
      const bank = gs.rosters.filter((r) => r.teamId === teamId && !r.leihe && !aufgestellt.has(r.playerId));
      const naechster = bank.filter((r) => !versucht.has(r.playerId)).sort((a, b) => mw(a.playerId) - mw(b.playerId))[0];
      if (naechster) {
        versucht.add(naechster.playerId);
        verkaufeEinen(input.saveId, input.persistence, teamId, naechster);
        continue;
      }
      if (auftrag) break;
      // Keiner will einen von ihnen: der, dessen Abgang am wenigsten kostet (Abfindung plus Marktwert).
      const kosten = (r: RosterEntry) => abfindungFuer(gs, r) + mw(r.playerId);
      const weg = bank.filter((r) => !unaufloesbar.has(r.playerId)).sort((a, b) => kosten(a) - kosten(b))[0];
      if (!weg) break;
      unaufloesbar.add(weg.playerId);
      loeseEinenAuf(input.saveId, input.persistence, teamId, weg);
    }
  }
}

/**
 * DER SPIELTAG SCHLIESST DAS FENSTER zur Saisonmitte: vor den Aufstellungen und der ersten Wertung aufgerufen. Sperrgruende der Menschen zuerst
 * (dann wird bei niemandem verkauft), sonst raeumen KI und Delegierte. Steht schon ein Ergebnis, ist das Fenster zu und nichts passiert.
 */
export function schliesseMittelFenster(input: { saveId: string; persistence: PersistenceService }): string[] {
  const gs = input.persistence.getSaveById(input.saveId)?.gameState;
  if (!gs || !istMittelFensterOffen(gs)) return [];
  const gruende = kaderUeberhangSperrgruende(gs);
  if (gruende.length === 0) raeumeKaderUeberhang(input);
  return gruende;
}
