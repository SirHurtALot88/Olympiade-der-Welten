/**
 * KAUF VORMERKEN (Chris 18.12., Stempel `seasonState.transferMitte`, Regel `lib/resolve/transfer-mitte.ts`).
 *
 * Gegenstueck zu `verkauf-vormerkung.ts`. Es gibt keinen Sofort-Kauf (und keinen Sofort-Verkauf): wer sofort kaufen und verkaufen koennte,
 * koennte verletzte Spieler kaufen oder abgeben, wann es ihm passt. Ausserhalb eines Fensters merkt man einen freien Spieler also nur vor.
 *
 * Eine Vormerkung ist reine Absicht: nichts wird bezahlt, der Spieler bleibt auf dem Markt (und kann bis dahin von der KI geholt werden).
 * Sobald das Fenster zur Saisonmitte offen ist (`fuehreKaufVormerkungenAus`, gerufen nach dem Spieltagsabschluss, VOR dem KI-Lauf),
 * laeuft der normale Kaufweg zum Preis dieses Zeitpunkts mit den Standard-Konditionen. Geht es nicht, faellt die Vormerkung mit einer Zeile
 * im Verlauf weg. Vormerken geht nur in der ersten Saisonhaelfte: danach kommt in dieser Saison kein Kauffenster mehr.
 */
import type { GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { istMittelFensterOffen, mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { executeLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import type { PersistenceService } from "@/lib/persistence/types";

export type KaufVormerkung = NonNullable<GameState["seasonState"]["kaufVormerkungen"]>[number];

export type KaufVormerkenAblehnung =
  | "regel_aus"
  | "fenster_offen_direkt_kaufen"
  | "kein_kauffenster_mehr_in_dieser_saison"
  | "spieler_nicht_frei"
  | "schon_vorgemerkt";

export type KaufVormerkenErgebnis =
  | { ok: true; gameState: GameState; vormerkung: KaufVormerkung }
  | { ok: false; grund: KaufVormerkenAblehnung };

export function kaufVormerkungenFuer(gameState: GameState, teamId: string): KaufVormerkung[] {
  return (gameState.seasonState.kaufVormerkungen ?? []).filter((eintrag) => eintrag.teamId === teamId);
}

export function istKaufVorgemerkt(gameState: GameState, teamId: string, playerId: string): boolean {
  return kaufVormerkungenFuer(gameState, teamId).some((eintrag) => eintrag.playerId === playerId);
}

/** Liegt das Fenster zur Saisonmitte dieser Saison noch vor uns (Spieltag 1 bis Hälfte, Fenster noch nicht offen)? */
export function mittelFensterLiegtVoraus(gameState: GameState): boolean {
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null) return false;
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return false;
  return (gameState.season.currentMatchday ?? 1) <= mitte;
}

/** Merkt einen freien Spieler zum Kauf vor. Rein. Im offenen Fenster wird nicht vorgemerkt, sondern direkt gekauft. */
export function merkeKaufVor(
  gameState: GameState,
  input: { teamId: string; playerId: string; marktwert?: number | null },
): KaufVormerkenErgebnis {
  if (!transferMitteAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  if (isTransferBuyPhaseOpen(gameState)) return { ok: false, grund: "fenster_offen_direkt_kaufen" };
  if (!mittelFensterLiegtVoraus(gameState)) return { ok: false, grund: "kein_kauffenster_mehr_in_dieser_saison" };
  const spielerBekannt = gameState.players.some((spieler) => spieler.id === input.playerId);
  const vergeben = gameState.rosters.some((roster) => roster.playerId === input.playerId);
  if (!spielerBekannt || vergeben) return { ok: false, grund: "spieler_nicht_frei" };
  if (istKaufVorgemerkt(gameState, input.teamId, input.playerId)) return { ok: false, grund: "schon_vorgemerkt" };
  const vormerkung: KaufVormerkung = {
    id: `kaufvormerkung-${input.teamId}-${input.playerId}`,
    teamId: input.teamId,
    playerId: input.playerId,
    seasonId: gameState.season.id,
    vorgemerktAm: gameState.matchdayState.matchdayId ?? null,
    marktwertDamals: input.marktwert ?? null,
  };
  return {
    ok: true,
    vormerkung,
    gameState: {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        kaufVormerkungen: [...(gameState.seasonState.kaufVormerkungen ?? []), vormerkung],
      },
    },
  };
}

/** Nimmt eine Kauf-Vormerkung zurueck. Rein; dieselbe Referenz, wenn nichts vorgemerkt war. */
export function nimmKaufVormerkungZurueck(gameState: GameState, teamId: string, playerId: string): GameState {
  if (!istKaufVorgemerkt(gameState, teamId, playerId)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      kaufVormerkungen: (gameState.seasonState.kaufVormerkungen ?? []).filter(
        (eintrag) => !(eintrag.teamId === teamId && eintrag.playerId === playerId),
      ),
    },
  };
}

export type KaufVormerkungAusfuehrung = {
  teamId: string;
  playerId: string;
  ergebnis: "gekauft" | "entfallen";
  grund?: string;
  preis?: number;
};

/**
 * Fuehrt alle Kauf-Vormerkungen aus, sobald das Fenster zur Saisonmitte offen ist. Jede Vormerkung ist danach erledigt: gekauft oder mit
 * einer Zeile im Verlauf entfallen (bis zum naechsten Kauffenster waere sie vom Marktwert und vom Kader her ohnehin veraltet).
 * Vormerkungen aus frueheren Saisons fallen still weg. Ohne offenes Fenster oder ohne Vormerkung passiert nichts.
 */
export function fuehreKaufVormerkungenAus(input: { saveId: string; persistence: PersistenceService }): KaufVormerkungAusfuehrung[] {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  const offene = save.gameState.seasonState.kaufVormerkungen ?? [];
  if (offene.length === 0 || !istMittelFensterOffen(save.gameState)) return [];

  const ergebnisse: KaufVormerkungAusfuehrung[] = [];
  for (const vormerkung of offene) {
    const aktuell = input.persistence.getSaveById(input.saveId);
    if (!aktuell) break;
    const seasonId = aktuell.gameState.season.id;
    if (vormerkung.seasonId !== seasonId) {
      ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: "alte_saison" });
      continue;
    }
    if (aktuell.gameState.rosters.some((roster) => roster.playerId === vormerkung.playerId)) {
      ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: "spieler_nicht_mehr_frei" });
      continue;
    }
    try {
      const kauf = executeLocalTransfermarktBuy({
        saveId: input.saveId,
        seasonId,
        teamId: vormerkung.teamId,
        playerId: vormerkung.playerId,
        idempotencyKey: `kaufvormerkung:${vormerkung.id}:${seasonId}`,
      });
      ergebnisse.push(
        kauf.activePlayerCreated
          ? { teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "gekauft", preis: kauf.purchasePrice ?? undefined }
          : {
              teamId: vormerkung.teamId,
              playerId: vormerkung.playerId,
              ergebnis: "entfallen",
              grund: kauf.blockingReasons?.[0] ?? "kauf_nicht_moeglich",
            },
      );
    } catch (error) {
      ergebnisse.push({
        teamId: vormerkung.teamId,
        playerId: vormerkung.playerId,
        ergebnis: "entfallen",
        grund: error instanceof Error ? error.message : "kauf_nicht_moeglich",
      });
    }
  }

  // Alle bearbeiteten Vormerkungen raus (auch die entfallenen); je Kauf bzw. Ausfall eine Zeile im Verlauf.
  const nachher = input.persistence.getSaveById(input.saveId);
  if (!nachher) return ergebnisse;
  const bearbeitet = new Set(ergebnisse.map((e) => `${e.teamId}:${e.playerId}`));
  const zeilen: GameLogEntry[] = ergebnisse
    .filter((e) => e.grund !== "alte_saison")
    .map((e) => {
      const spieler = nachher.gameState.players.find((p) => p.id === e.playerId);
      const team = nachher.gameState.teams.find((t) => t.teamId === e.teamId);
      const wer = `${spieler?.name ?? "Spieler"} (${team?.name ?? e.teamId})`;
      return {
        id: `kaufvormerkung-log-${e.teamId}-${e.playerId}-${Date.now()}`,
        type: "transfer" as const,
        message:
          e.ergebnis === "gekauft"
            ? `Vorgemerkter Kauf ausgefuehrt: ${wer}${e.preis != null ? ` (Preis ${e.preis.toFixed(1)} C)` : ""}.`
            : `Vorgemerkter Kauf nicht moeglich: ${wer} (${e.grund ?? "unbekannt"}).`,
        createdAt: new Date().toISOString(),
      };
    });
  input.persistence.saveSingleplayerState(input.saveId, {
    ...nachher.gameState,
    logs: [...nachher.gameState.logs, ...zeilen],
    seasonState: {
      ...nachher.gameState.seasonState,
      kaufVormerkungen: (nachher.gameState.seasonState.kaufVormerkungen ?? []).filter(
        (v) => !bearbeitet.has(`${v.teamId}:${v.playerId}`),
      ),
    },
  });
  return ergebnisse;
}
