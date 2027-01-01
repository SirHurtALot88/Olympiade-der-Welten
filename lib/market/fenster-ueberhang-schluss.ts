/**
 * FENSTERSCHLUSS (Stempel `fensterUeberhang`): wer ueber dem Hoechstkader liegt, muss runter. KI-Klubs und Menschen, die Verkaeufe an die KI
 * delegiert haben, verkaufen hier automatisch an einen echten Abnehmer (erst unsere Liga, sonst Ausland). Wer selbst verkauft, sperrt "Weiter".
 */
import { abnehmerInteresse, abnehmerKandidat, auslandsAbnehmer, mitFreiemPlatz } from "@/lib/ai/ki-tausch-abnehmer";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { entwicklungsKaderVon } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { KADER_UEBERHANG } from "@/lib/market/fenster-ueberhang-lage";
import { fensterUeberhangAktivFuer } from "@/lib/resolve/fenster-ueberhang";
import { verkaufeUeberVermittlerInsAusland } from "@/lib/schatten/auslands-angebote";

const QUELLE = "fenster_ueberhang";

const ueberMax = (gs: GameState, teamId: string) => entwicklungsKaderVon(gs, teamId).ueberMax;

function verkauftSelbst(gs: GameState, teamId: string): boolean {
  const s = getTeamControlSettings(gs, teamId);
  return s?.controlMode === "manual" && !isBereichDelegiert(s, "transfers");
}

/** Sperrgruende am Fensterschluss: je selbst verkaufendem Team `kader_ueberhang:<teamId>:<anzahl>`. */
export function kaderUeberhangSperrgruende(gs: GameState): string[] {
  if (!fensterUeberhangAktivFuer(gs)) return [];
  return gs.teams
    .filter((team) => verkauftSelbst(gs, team.teamId) && ueberMax(gs, team.teamId) > 0)
    .map((team) => `${KADER_UEBERHANG}:${team.teamId}:${ueberMax(gs, team.teamId)}`);
}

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

/** Vor dem Fensterschluss: KI und voll delegierte Teams auf den Hoechstkader bringen. Nimmt keiner einen Spieler, bleibt er (keine Geister-Transfers). */
export function raeumeKaderUeberhang(input: { saveId: string; persistence: PersistenceService }): void {
  const start = input.persistence.getSaveById(input.saveId)?.gameState;
  if (!start || !fensterUeberhangAktivFuer(start)) return;
  for (const { teamId } of start.teams) {
    const versucht = new Set<string>();
    for (;;) {
      const gs = input.persistence.getSaveById(input.saveId)?.gameState;
      if (!gs || verkauftSelbst(gs, teamId) || ueberMax(gs, teamId) <= 0) break;
      const mw = (id: string) => gs.players.find((p) => p.id === id)?.marketValue ?? 0;
      const naechster = gs.rosters
        .filter((r) => r.teamId === teamId && !r.leihe && !versucht.has(r.playerId))
        .sort((a, b) => mw(a.playerId) - mw(b.playerId))[0];
      if (!naechster) break;
      versucht.add(naechster.playerId);
      verkaufeEinen(input.saveId, input.persistence, teamId, naechster);
    }
  }
}
