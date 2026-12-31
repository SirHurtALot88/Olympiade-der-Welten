/**
 * VORRECHNEN BEIM BESTÄTIGEN (31.12.): Geht „Aufstellung abgeben?“ auf, steht die Aufstellung fest. Der Server führt die Abgabe dann einmal
 * nur im Speicher aus (dieselbe Funktion wie nach dem Klick) und rechnet damit die noch fehlenden Partien, die eigene zuerst, in den
 * Rechen-Vorrat (`arena-rechen-vorrat.ts`). Geschrieben wird nichts. Wer die Aufstellung ändert, erzeugt einen anderen Motor-Auftrag
 * und rechnet frisch; Partien gegen einen Menschen, der noch nicht abgegeben hat, bleiben aus. Rückweg: `OLY_ARENA_ABGABE_VORRAT=aus`.
 */
import { freemem } from "node:os";

import { rechneArenaImVoraus } from "@/lib/battle/arena-vorlauf-service";
import { fuehreAbgabeAus } from "@/lib/lineups/abgabe-ausfuehren";
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import type { LegacyLineupEntryInput, LegacyLineupKeyParams } from "@/lib/lineups/legacy-lineup-types";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";

/** Darunter wird nicht vorgerechnet: die Kopie des Spielstands und der Worker brauchen Platz. */
const MINDESTENS_FREI_MB = 900;

export type AbgabeVorrechnenInput = {
  params: LegacyLineupKeyParams;
  entries: LegacyLineupEntryInput[];
  modifiers?: LineupDraftModifiers;
  arenaDirekt: boolean;
};

let laeuft = false;
/** Erst die Antwort raus und das Fenster auf dem Bildschirm, dann rechnen: die Abgabe im Speicher belegt den Haupt-Thread. */
const WARTEN_MS = 400;
let geplant: NodeJS.Timeout | null = null;
/** Kommt während eines Laufs eine neuere Aufstellung, gilt nur die letzte. */
let naechste: AbgabeVorrechnenInput | null = null;

export function istAbgabeVorratAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OLY_ARENA_ABGABE_VORRAT?.trim().toLowerCase() !== "aus";
}

/** So viele KI-Teams ohne Aufstellung dürfen offen sein (z. B. zu kleiner Kader), ohne dass die Abgabe im Speicher teuer wird. */
const HOECHSTENS_OFFENE_KI_TEAMS = 3;

/**
 * Lohnt sich die Abgabe im Speicher? Fehlen die KI-Aufstellungen noch (kein `ai-batch-prewarm`), stellte sie alle selbst auf und belegte
 * den Haupt-Thread mehrere Sekunden (Tempo-Wächter 31.12.: 3,4 s). Mini-DM-Spieltage rechnet das Vorrechnen ohnehin nicht.
 */
export function lohntAbgabeVorrechnen(gameState: GameState, params: LegacyLineupKeyParams): boolean {
  const spieltag = getSeasonDisciplineSchedule(gameState, { saveId: params.saveId }).find((e) => e.matchdayId === params.matchdayId);
  if (spieltag?.discipline1?.disciplineId === "mini-dm" || spieltag?.discipline2?.disciplineId === "mini-dm") return false;
  const menschen = getManualControlTeamIds(gameState);
  const aufgestellt = new Set(
    (gameState.seasonState.lineupDrafts ?? [])
      .filter((draft) => draft.seasonId === params.seasonId && draft.matchdayId === params.matchdayId)
      .map((draft) => draft.teamId),
  );
  return gameState.teams.filter((team) => !menschen.has(team.teamId) && !aufgestellt.has(team.teamId)).length <= HOECHSTENS_OFFENE_KI_TEAMS;
}

export async function rechneAbgabeImVoraus(input: AbgabeVorrechnenInput): Promise<void> {
  const { params } = input;
  const aktuell = createPersistenceService().getSaveById(params.saveId)?.gameState;
  if (!aktuell || !lohntAbgabeVorrechnen(aktuell, params)) return;
  await nurImSpeicher(params.saveId, async () => {
    const stand = createPersistenceService().getSaveById(params.saveId)?.gameState;
    if (!stand) return;
    const { gespeichert } = fuehreAbgabeAus({ ...input, standVorher: stand, playoff: false });
    if (!gespeichert.ok) return;
    await rechneArenaImVoraus(
      { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId },
      undefined,
      { imSpeicher: true, zuerstTeamIds: new Set([params.teamId]) },
    );
  });
}

/** Die echte Abgabe ist da: was noch nicht angefangen hat, lohnt nicht mehr und hielte sie nur auf. */
export function verwerfeGeplantesAbgabeVorrechnen(): void {
  if (geplant) clearTimeout(geplant);
  geplant = null;
  naechste = null;
}

export function stosseAbgabeVorrechnenAn(input: AbgabeVorrechnenInput): void {
  if (process.env.NODE_ENV === "test" || !istAbgabeVorratAktiv()) return;
  if (geplant) clearTimeout(geplant);
  // Nie im Aufruf selbst: ohne Anfrage-Kontext (Skripte, Tempo-Wächter) läuft `nachDerAntwort` sofort, also vor der Antwort.
  geplant = setTimeout(() => {
    geplant = null;
    starte(input);
  }, WARTEN_MS);
  geplant.unref();
}

function starte(input: AbgabeVorrechnenInput): void {
  if (laeuft) {
    naechste = input;
    return;
  }
  if (freemem() < MINDESTENS_FREI_MB * 1024 * 1024) return;
  laeuft = true;
  void rechneAbgabeImVoraus(input)
    .catch((error) => console.warn("[arena-abgabe-vorrechnen] abgebrochen:", error instanceof Error ? error.message : error))
    .finally(() => {
      laeuft = false;
      const offen = naechste;
      naechste = null;
      if (offen) starte(offen);
    });
}
