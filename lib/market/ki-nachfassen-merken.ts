/**
 * NACHFASSEN, DAS LEICHTE TEIL (27.12., Paket K3, Stempel `kiBeobachter`, Doku `docs/regeln/ki-beobachter.md`): Absagen an KI-Klubs festhalten und die
 * eine Lesestelle „wen hat dieser Klub abgeschrieben?“. Die Entscheidung selbst steht in `ki-nachfassen.ts`. Importiert bewusst nichts vom
 * Angebotsvorgang, weil der hier selbst hineinruft.
 *
 * Festgehalten wird schon in `verwalteAngebote`: das Kappen alter Vorgänge behält die jüngsten, so geht keine frische Absage verloren.
 */
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { AngebotVorgangRecord, GameState, KiNachfass } from "@/lib/data/olyDataTypes";
import { kiBeobachterAktivFuer } from "@/lib/resolve/ki-beobachter";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

/** Der Verkäufer hat Nein gesagt (`null` = ein Mensch hat im Postfach abgelehnt). */
export const ABSAGE_VOM_VERKAEUFER: ReadonlySet<string | null> = new Set([null, "zu_niedrig", "verhandlung_geplatzt", "keine_antwort"]);
/** Der Klub selbst ist ausgestiegen: er legt nicht sofort nach, kommt aber vielleicht wieder. */
export const ABSAGE_EIGENER_AUSSTIEG: ReadonlySet<string | null> = new Set(["ki_zu_teuer", "ki_keine_kasse", "letztes_abgelehnt", "tisch_geplatzt"]);
/** Der Verkäufer gibt ihn gar nicht her. */
export const ABSAGE_NICHT_ZU_HABEN: ReadonlySet<string | null> = new Set(["nicht_zu_haben", "unverkaeuflich", "kader_am_minimum"]);

/** Abschnitt der Saison: vor dem Fenster zur Mitte (1), danach (2), nach dem letzten Spieltag (3). „Nächstes Fenster“ heißt: der Abschnitt ist ein anderer. */
export function saisonAbschnitt(gameState: GameState): string {
  const mitte = mittelSpieltagNummer(gameState);
  const teil = isSeasonEndPhase(gameState.gamePhase ?? "season_active") ? 3 : mitte != null && (gameState.season.currentMatchday ?? 1) > mitte ? 2 : 1;
  // MARKTRUNDEN (K4): in der Marktwoche zählt jede Runde als eigener Abschnitt, damit „später“ schon die nächste Runde ist.
  const kalender = gameState.seasonState.kalender;
  // `marktRunde` steht nur während der Marktwoche im Kalender (das Schließen der Woche entfernt sie).
  const runde = teil === 1 && kalender?.seasonId === gameState.season.id ? kalender.marktRunde : null;
  return `${gameState.season.id}:${teil}${runde ? `:r${runde.runde}` : ""}`;
}

function istAbsage(gameState: GameState, a: AngebotVorgangRecord): boolean {
  if (a.seasonId !== gameState.season.id || a.anbieterart !== "ki" || !(a.kiZahlung != null && a.kiZahlung > 0)) return false;
  if (a.vermittler || a.rueckkaufVertragId || !istKiTeam(gameState, a.kaeuferTeamId)) return false;
  const grund = a.grund ?? null;
  // Unbeantwortet zählt nur, wenn ein Mensch schweigt; bei der KI ist es eine Störung, keine Absage.
  if (a.status === "verfallen") return grund === "keine_antwort" && !istKiTeam(gameState, a.verkaeuferTeamId);
  if (a.status !== "abgelehnt") return false;
  return ABSAGE_VOM_VERKAEUFER.has(grund) || ABSAGE_EIGENER_AUSSTIEG.has(grund) || ABSAGE_NICHT_ZU_HABEN.has(grund);
}

/** Schreibt neue Absagen als offene Einträge in `seasonState.kiNachfassen`. Rein; ohne Regel oder ohne Neues dieselbe Referenz. */
export function merkeAbsagen(gameState: GameState, angebote: readonly AngebotVorgangRecord[] = gameState.seasonState.angebote ?? []): GameState {
  if (!kiBeobachterAktivFuer(gameState)) return gameState;
  const bisher = gameState.seasonState.kiNachfassen ?? [];
  const bekannt = new Set(bisher.map((e) => e.id));
  const neu: KiNachfass[] = [];
  for (const a of angebote) {
    if (bekannt.has(a.id) || !istAbsage(gameState, a)) continue;
    neu.push({
      id: a.id,
      seasonId: a.seasonId,
      abschnitt: saisonAbschnitt(gameState),
      kaeuferTeamId: a.kaeuferTeamId,
      verkaeuferTeamId: a.verkaeuferTeamId,
      playerId: a.playerId,
      grund: a.grund ?? null,
      gebot: a.betrag,
      zahlung: Math.max(a.kiZahlung ?? 0, a.kiLernGrenze ?? 0),
      art: "offen",
    });
  }
  if (neu.length === 0) return gameState;
  // Alte Saisons fallen weg, ausser ein Klub will noch wiederkommen.
  const behalten = bisher.filter((e) => e.seasonId === gameState.season.id || (e.art === "spaeter" && !e.erledigt));
  return { ...gameState, seasonState: { ...gameState.seasonState, kiNachfassen: [...behalten, ...neu] } };
}

/** Spieler, die dieser Klub in dieser Saison abgeschrieben hat (er wünscht sie sich nicht mehr und sieht sich anderswo um). */
export function aufgegebenVon(gameState: GameState, teamId: string): Set<string> {
  if (!kiBeobachterAktivFuer(gameState)) return new Set();
  return new Set(
    (gameState.seasonState.kiNachfassen ?? [])
      .filter((e) => e.seasonId === gameState.season.id && e.kaeuferTeamId === teamId && e.art === "aufgegeben")
      .map((e) => e.playerId),
  );
}
