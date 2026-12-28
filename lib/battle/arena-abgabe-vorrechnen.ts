/**
 * ARENA SCHON BEIM BESTÄTIGEN VORRECHNEN (28.12.). Geht die Rückfrage „Aufstellung abgeben?“ auf, führt der Server die Abgabe einmal NUR
 * IM SPEICHER aus (`nurImSpeicher`, dieselbe Funktion wie nach dem Klick) und rechnet darauf die erste Disziplin. Behalten werden nur die
 * rohen Motor-Ergebnisse (`arena-vorrechnen.ts`); gespeichert, gebucht oder ausgeliefert wird nichts.
 *
 * Zu zweit: Fehlt noch die Aufstellung eines Menschen, steht das Feld nicht, und es wird nichts gerechnet. Höchstens eine Vorrechnung
 * gleichzeitig; bei wenig freiem Speicher (`OLY_ARENA_VORRECHNEN_MIN_FREI_MB`, Standard 900) fällt sie weg. Rückweg
 * `OLY_ARENA_VORRECHNEN=aus`.
 */
import { getHeapStatistics } from "node:v8";

import { alsVorrechnung, verwerfeVorgerechnetes } from "@/lib/battle/arena-vorrechnen";
import {
  runArenaFixturesNode,
  runBahnPodFixturesNode,
  runBattlefieldPodFixturesNode,
  runMiniDmFfaPodFixturesNode,
} from "@/lib/battle/arena-node-runner";
import { ermittleAnwendbarkeit, istHintergrundNodeAktiv } from "@/lib/battle/arena-vorlauf-service";
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { isMatchdayFieldComplete } from "@/lib/foundation/matchday-resolve-snapshot";
import { fuehreAbgabeAus } from "@/lib/lineups/abgabe-ausfuehren";
import type { LegacyLineupEntryInput, LegacyLineupKeyParams } from "@/lib/lineups/legacy-lineup-types";
import { allesOderNichtsLaeuft, nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { runBahnPodMatchday } from "@/lib/resolve/bahn-pod-matchday";
import { runBattleModeArenaMatchday } from "@/lib/resolve/battle-mode-arena-team-points";
import { runBattlefieldPodMatchday } from "@/lib/resolve/battlefield-pod-matchday";
import { runMiniDmFfaMatchday } from "@/lib/resolve/mini-dm-ffa-matchday";
import { findePlayoffRunde } from "@/lib/season/playoff-spielstand";
import { BATTLEFIELD_DISCIPLINE_ID, getSeasonDisciplineSchedule, MINI_DM_DISCIPLINE_ID } from "@/lib/season/season-discipline-schedule";

const MIN_FREI_MB_STANDARD = 900;

export type AbgabeVorrechnung = {
  params: LegacyLineupKeyParams;
  entries: LegacyLineupEntryInput[];
  modifiers?: LineupDraftModifiers;
  arenaDirekt: boolean;
};

export type AbgabeVorrechnungErgebnis = "gerechnet" | "aus" | "besetzt" | "wenig_speicher" | "nicht_anwendbar" | "feld_offen" | "verworfen" | "fehler";

type Laufend = { wer: string; abbruch: AbortController };
const geteilt = globalThis as typeof globalThis & { __olyAbgabeVorrechnung?: { laufend: Laufend | null } };
const zustand = (geteilt.__olyAbgabeVorrechnung ??= { laufend: null });

const werIst = (params: LegacyLineupKeyParams) => `${params.saveId}|${params.matchdayId}|${params.teamId}`;

function genugSpeicher(): boolean {
  const gesetzt = Number(process.env.OLY_ARENA_VORRECHNEN_MIN_FREI_MB?.trim() || Number.NaN);
  const minFreiMb = Number.isFinite(gesetzt) && gesetzt >= 0 ? gesetzt : MIN_FREI_MB_STANDARD;
  const heap = getHeapStatistics();
  return Math.min(freierSpeicherMb(minFreiMb), (heap.heap_size_limit - heap.used_heap_size) / (1024 * 1024)) >= minFreiMb;
}

/** Die Rückfrage wurde abgebrochen. */
export function verwerfeAbgabeVorrechnung(params: LegacyLineupKeyParams): void {
  if (zustand.laufend?.wer !== werIst(params)) return;
  zustand.laufend.abbruch.abort();
  zustand.laufend = null;
}

export async function starteAbgabeVorrechnung(input: AbgabeVorrechnung): Promise<AbgabeVorrechnungErgebnis> {
  const { params } = input;
  if (process.env.OLY_ARENA_VORRECHNEN?.trim().toLowerCase() === "aus" || !istHintergrundNodeAktiv()) return "aus";
  const wer = werIst(params);
  if (zustand.laufend && zustand.laufend.wer !== wer) return "besetzt";
  // Derselbe Manager fragt noch einmal (abgebrochen, umgestellt): das Alte ist überholt.
  zustand.laufend?.abbruch.abort();
  zustand.laufend = null;
  if (allesOderNichtsLaeuft(params.saveId) || !genugSpeicher()) return "wenig_speicher";
  const lauf: Laufend = { wer, abbruch: new AbortController() };
  zustand.laufend = lauf;
  verwerfeVorgerechnetes();
  try {
    const ergebnis = await nurImSpeicher(params.saveId, () => rechne(input, lauf.abbruch.signal));
    return lauf.abbruch.signal.aborted ? "verworfen" : (ergebnis?.ergebnis ?? "nicht_anwendbar");
  } catch (error) {
    if (lauf.abbruch.signal.aborted) return "verworfen";
    console.warn(`[arena-vorrechnen] ${params.saveId}/${params.matchdayId}: ${error instanceof Error ? error.message : String(error)}`);
    return "fehler";
  } finally {
    if (zustand.laufend === lauf) zustand.laufend = null;
  }
}

async function rechne(input: AbgabeVorrechnung, abbruch: AbortSignal): Promise<AbgabeVorrechnungErgebnis> {
  const { params } = input;
  const persistence = createPersistenceService();
  const standVorher = persistence.getSaveById(params.saveId)?.gameState;
  if (!standVorher || findePlayoffRunde(standVorher, params.matchdayId) != null) return "nicht_anwendbar";
  const abgabe = fuehreAbgabeAus({ ...input, standVorher, playoff: false });
  if (!abgabe.gespeichert.ok) return "nicht_anwendbar";

  const scope = { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId };
  const anwendbarkeit = ermittleAnwendbarkeit(persistence, scope);
  if (!anwendbarkeit.applicable) return "nicht_anwendbar";
  if (!isMatchdayFieldComplete(anwendbarkeit.gameState, scope)) return "feld_offen";
  if (abbruch.aborted) return "verworfen";
  await alsVorrechnung(abbruch, () => rechneDisziplin1(anwendbarkeit, scope));
  return "gerechnet";
}

/** Nur die erste Disziplin: sie wird gleich gezeigt, die zweite rechnet der Vorlauf, während man zuschaut. */
async function rechneDisziplin1(
  anwendbarkeit: Extract<ReturnType<typeof ermittleAnwendbarkeit>, { applicable: true }>,
  scope: { saveId: string; seasonId: string; matchdayId: string },
): Promise<void> {
  const gameState: GameState = anwendbarkeit.gameState;
  const disziplinId = getSeasonDisciplineSchedule(gameState, { saveId: scope.saveId }).find((e) => e.matchdayId === scope.matchdayId)?.discipline1?.disciplineId;
  if (!disziplinId) return;
  const gemeinsam = { gameState, ...scope };
  const mutatorTraits = anwendbarkeit.mutatorTraitsByDisciplineId.get(disziplinId);
  if (anwendbarkeit.arenaDisciplineIds.includes(disziplinId)) {
    await runBattleModeArenaMatchday({ ...gemeinsam, disciplineId: disziplinId, matchdayMutatorTraits: mutatorTraits, runArenaFixturesImpl: runArenaFixturesNode });
  } else if (anwendbarkeit.bahnPodDisciplineIds.includes(disziplinId)) {
    await runBahnPodMatchday({ ...gemeinsam, disciplineId: disziplinId, mutatorTraits, runBahnPodFixturesImpl: runBahnPodFixturesNode });
  } else if (disziplinId === MINI_DM_DISCIPLINE_ID && anwendbarkeit.miniDmPresent) {
    await runMiniDmFfaMatchday({ ...gemeinsam, mutatorTraits, runMiniDmFfaPodFixturesImpl: runMiniDmFfaPodFixturesNode });
  } else if (disziplinId === BATTLEFIELD_DISCIPLINE_ID && anwendbarkeit.battlefieldPresent) {
    await runBattlefieldPodMatchday({ ...gemeinsam, mutatorTraits, runBattlefieldPodFixturesImpl: runBattlefieldPodFixturesNode });
  }
}
