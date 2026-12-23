/**
 * VERLAENGERUNG VORMERKEN (Chris 19.12., Stempel `seasonState.transferImmer`, Regel `lib/resolve/transfer-immer.ts`, Doku `docs/regeln/transfer-immer.md`).
 *
 * Gegenstueck zu `kauf-vormerkung.ts` und `verkauf-vormerkung.ts`. Verlaengert wird heute zwischen den Spieltagen sofort (Chris 21.11.,
 * `verlaengerung-in-saison.ts`) und am Saisonende im Vertragsfenster. Zu ist es nur in der kurzen Spanne dazwischen: der letzte Spieltag ist
 * gespielt, die Vertraege sind aber noch nicht gealtert und entschieden (Stationen `season_completed` bis `player_development`). Dort steht jetzt
 * „Zu den Vertraegen vormerken“ statt eines grauen Knopfes: die Vormerkung laeuft, sobald die Vertraege offen sind
 * (`fuehreVerlaengerungVormerkungenAus`, gerufen beim Hop auf `season_end_management`, nach der Vertragsalterung), mit der gewuenschten Laufzeit und
 * den Standard-Konditionen des Vertragsdienstes zum Stand von dann. Geht es nicht (Spieler schon weg, Vorstand, Kasse), faellt die Vormerkung mit
 * einer Zeile im Verlauf weg: sie liegt nie liegen.
 *
 * Laengere Vertraege lassen sich nur mit dem Stempel `fruehVerlaengern` vormerken (Chris 23.12., vorzeitig verlaengern); die neue Laufzeit muss dann
 * nach der Alterung laenger sein als der Rest. Mindestlaufzeit 2 und „einmal je Saison“ in der Saison gelten wie bisher.
 */
import type { GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { applyContractRenewalAction, previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import { transferImmerAktiv, vertragsFensterLiegtVoraus, vormerkGrundText } from "@/lib/market/vormerk-regel";
import type { PersistenceService } from "@/lib/persistence/types";
import { fruehSperrGrund } from "@/lib/contracts/frueh-verlaengern";
import { fruehVerlaengernAktivFuer } from "@/lib/resolve/frueh-verlaengern";
import { bisEinschlText, vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";

export { vertragsFensterLiegtVoraus };

export type VerlaengerungVormerkung = NonNullable<GameState["seasonState"]["verlaengerungVormerkungen"]>[number];

export type VerlaengerungVormerkenAblehnung =
  | "regel_aus"
  | "vertraege_offen_direkt_verlaengern"
  | "spieler_nicht_im_team"
  | "nicht_letztes_vertragsjahr"
  | "laufzeit_ungueltig"
  | "schon_vorgemerkt";

export type VerlaengerungVormerkenErgebnis =
  | { ok: true; gameState: GameState; vormerkung: VerlaengerungVormerkung }
  | { ok: false; grund: VerlaengerungVormerkenAblehnung };

export function verlaengerungVormerkungenFuer(gameState: GameState, teamId: string): VerlaengerungVormerkung[] {
  return (gameState.seasonState.verlaengerungVormerkungen ?? []).filter((eintrag) => eintrag.teamId === teamId);
}

export function istVerlaengerungVorgemerkt(gameState: GameState, teamId: string, activePlayerId: string): boolean {
  return verlaengerungVormerkungenFuer(gameState, teamId).some((eintrag) => eintrag.activePlayerId === activePlayerId);
}

/** Merkt die Verlaengerung eines Spielers vor (letztes Vertragsjahr, mit `fruehVerlaengern` auch frueher). Rein. */
export function merkeVerlaengerungVor(
  gameState: GameState,
  input: { teamId: string; activePlayerId: string; laufzeit: number },
): VerlaengerungVormerkenErgebnis {
  if (!transferImmerAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  if (!vertragsFensterLiegtVoraus(gameState)) return { ok: false, grund: "vertraege_offen_direkt_verlaengern" };
  const eintrag = gameState.rosters.find((roster) => roster.id === input.activePlayerId);
  if (!eintrag || eintrag.teamId !== input.teamId) return { ok: false, grund: "spieler_nicht_im_team" };
  const rest = eintrag.contractLength ?? 1;
  const laufzeit = Math.round(input.laufzeit);
  if (rest > 1 && !(fruehVerlaengernAktivFuer(gameState) && !fruehSperrGrund(gameState, eintrag))) return { ok: false, grund: "nicht_letztes_vertragsjahr" };
  // Die Alterung zieht vor der Ausfuehrung eine Saison ab: die neue Laufzeit muss dann noch laenger sein als der Rest.
  if (rest > 1 && laufzeit < rest) return { ok: false, grund: "laufzeit_ungueltig" };
  if (!Number.isFinite(laufzeit) || laufzeit < 1 || laufzeit > 5) return { ok: false, grund: "laufzeit_ungueltig" };
  if (istVerlaengerungVorgemerkt(gameState, input.teamId, input.activePlayerId)) return { ok: false, grund: "schon_vorgemerkt" };
  const vormerkung: VerlaengerungVormerkung = {
    id: `verlaengerungvormerkung-${input.teamId}-${input.activePlayerId}`,
    teamId: input.teamId,
    activePlayerId: input.activePlayerId,
    playerId: eintrag.playerId,
    seasonId: gameState.season.id,
    vorgemerktAm: gameState.matchdayState.matchdayId ?? null,
    laufzeit,
  };
  return {
    ok: true,
    vormerkung,
    gameState: {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        verlaengerungVormerkungen: [...(gameState.seasonState.verlaengerungVormerkungen ?? []), vormerkung],
      },
    },
  };
}

/** Nimmt eine Vormerkung zurueck. Rein; dieselbe Referenz, wenn nichts vorgemerkt war. */
export function nimmVerlaengerungVormerkungZurueck(gameState: GameState, teamId: string, activePlayerId: string): GameState {
  if (!istVerlaengerungVorgemerkt(gameState, teamId, activePlayerId)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      verlaengerungVormerkungen: (gameState.seasonState.verlaengerungVormerkungen ?? []).filter(
        (eintrag) => !(eintrag.teamId === teamId && eintrag.activePlayerId === activePlayerId),
      ),
    },
  };
}

export type VerlaengerungVormerkungAusfuehrung = {
  teamId: string;
  playerId: string;
  ergebnis: "verlaengert" | "entfallen";
  grund?: string;
};

/**
 * Fuehrt alle Verlaengerungs-Vormerkungen aus. Gerufen, sobald die Vertraege offen sind (Hop `player_development` -> `season_end_management`,
 * nach der Alterung). Jede Vormerkung ist danach erledigt: verlaengert oder mit einer Zeile im Verlauf entfallen. Ohne Vormerkung ein No-Op.
 */
export function fuehreVerlaengerungVormerkungenAus(input: { saveId: string; persistence: PersistenceService }): VerlaengerungVormerkungAusfuehrung[] {
  const start = input.persistence.getSaveById(input.saveId);
  if (!start) return [];
  const offene = start.gameState.seasonState.verlaengerungVormerkungen ?? [];
  if (offene.length === 0 || (start.gameState.gamePhase ?? "season_active") !== "season_end_management") return [];

  const ergebnisse: VerlaengerungVormerkungAusfuehrung[] = [];
  for (const vormerkung of offene) {
    const save = input.persistence.getSaveById(input.saveId);
    if (!save) break;
    const eintrag = save.gameState.rosters.find((roster) => roster.teamId === vormerkung.teamId && roster.playerId === vormerkung.playerId);
    if (vormerkung.seasonId !== save.gameState.season.id) {
      ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: "alte_saison" });
      continue;
    }
    if (!eintrag) {
      ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: "spieler_nicht_im_team" });
      continue;
    }
    try {
      const vorschau = previewContractRenewalAction({
        save,
        teamId: vormerkung.teamId,
        playerId: vormerkung.playerId,
        action: "renew",
        contractLength: vormerkung.laufzeit,
      });
      if (!vorschau.ok) {
        ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: vorschau.blockingReasons[0] ?? "verlaengerung_nicht_moeglich" });
        continue;
      }
      const angewendet = applyContractRenewalAction({
        save,
        teamId: vormerkung.teamId,
        playerId: vormerkung.playerId,
        action: "renew",
        confirmToken: vorschau.confirmToken,
        persistence: input.persistence,
        contractLength: vormerkung.laufzeit,
        source: "manual_contract_renewal",
      });
      ergebnisse.push(
        angewendet.applied
          ? { teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "verlaengert" }
          : { teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: angewendet.blockingReasons[0] ?? "verlaengerung_nicht_moeglich" },
      );
    } catch (error) {
      ergebnisse.push({
        teamId: vormerkung.teamId,
        playerId: vormerkung.playerId,
        ergebnis: "entfallen",
        grund: error instanceof Error ? error.message : "verlaengerung_nicht_moeglich",
      });
    }
  }

  const nachher = input.persistence.getSaveById(input.saveId);
  if (!nachher) return ergebnisse;
  const bearbeitet = new Set(ergebnisse.map((e) => `${e.teamId}:${e.playerId}`));
  const zeilen: GameLogEntry[] = ergebnisse
    .filter((e) => e.grund !== "alte_saison")
    .map((e) => {
      const vormerkung = offene.find((v) => v.teamId === e.teamId && v.playerId === e.playerId);
      const spieler = nachher.gameState.players.find((p) => p.id === e.playerId);
      const team = nachher.gameState.teams.find((t) => t.teamId === e.teamId);
      const wer = `${spieler?.name ?? "Spieler"} (${team?.name ?? e.teamId})`;
      return {
        id: `verlaengerungvormerkung-log-${e.teamId}-${e.playerId}-${Date.now()}`,
        type: "transfer" as const,
        message:
          e.ergebnis === "verlaengert"
            ? `Zugesagte Verlängerung ausgeführt: ${wer}, ${bisEinschlText(vertragsEndSaisonFuerSpieler(nachher.gameState, e.playerId, e.teamId))}.`
            : `Zugesagte Verlängerung entfallen: ${wer}, ${vormerkGrundText(e.grund)}.`,
        createdAt: new Date().toISOString(),
      };
    });
  input.persistence.saveSingleplayerState(input.saveId, {
    ...nachher.gameState,
    logs: [...nachher.gameState.logs, ...zeilen],
    seasonState: {
      ...nachher.gameState.seasonState,
      verlaengerungVormerkungen: (nachher.gameState.seasonState.verlaengerungVormerkungen ?? []).filter(
        (v) => !bearbeitet.has(`${v.teamId}:${v.playerId}`),
      ),
    },
  });
  return ergebnisse;
}
