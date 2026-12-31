/**
 * VORRECHNEN BEIM BESTÄTIGEN (31.12.): Geht „Aufstellung abgeben?“ auf, steht die Aufstellung fest. Der Server führt die Abgabe dann einmal
 * nur im Speicher aus (dieselbe Funktion wie nach dem Klick) und rechnet damit die noch fehlenden Partien, die eigene zuerst, in den
 * Rechen-Vorrat (`arena-rechen-vorrat.ts`). Geschrieben wird nichts. Wer die Aufstellung ändert, erzeugt einen anderen Motor-Auftrag
 * und rechnet frisch; Partien gegen einen Menschen, der noch nicht abgegeben hat, bleiben aus. Rückweg: `OLY_ARENA_ABGABE_VORRAT=aus`.
 */
import { freemem } from "node:os";

import { rechneArenaImVoraus } from "@/lib/battle/arena-vorlauf-service";
import { fuehreAbgabeAus } from "@/lib/lineups/abgabe-ausfuehren";
import type { LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import type { LegacyLineupEntryInput, LegacyLineupKeyParams } from "@/lib/lineups/legacy-lineup-types";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/** Darunter wird nicht vorgerechnet: die Kopie des Spielstands und der Worker brauchen Platz. */
const MINDESTENS_FREI_MB = 900;

export type AbgabeVorrechnenInput = {
  params: LegacyLineupKeyParams;
  entries: LegacyLineupEntryInput[];
  modifiers?: LineupDraftModifiers;
  arenaDirekt: boolean;
};

let laeuft = false;
/** Kommt während eines Laufs eine neuere Aufstellung, gilt nur die letzte. */
let naechste: AbgabeVorrechnenInput | null = null;

export function istAbgabeVorratAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OLY_ARENA_ABGABE_VORRAT?.trim().toLowerCase() !== "aus";
}

export async function rechneAbgabeImVoraus(input: AbgabeVorrechnenInput): Promise<void> {
  const { params } = input;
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

export function stosseAbgabeVorrechnenAn(input: AbgabeVorrechnenInput): void {
  if (process.env.NODE_ENV === "test" || !istAbgabeVorratAktiv()) return;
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
      if (offen) stosseAbgabeVorrechnenAn(offen);
    });
}
