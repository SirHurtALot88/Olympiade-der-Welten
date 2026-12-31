/**
 * ARENA-AUSFALL IM MESSLAUF (29.12.): startet die Arena nicht, wertet das Spiel den Spieltag mit der Ersatzrechnung (`pps_duell`) und läuft ohne Fehler weiter;
 * Karten, Einsatz und Kontakte fehlen dann, Platz und PP sind andere. Ein Messlauf darf das nicht still hinnehmen: laut warnen, beim ersten Spieltag des Laufs abbrechen.
 */
import { existsSync } from "node:fs";

import type { GameState } from "@/lib/data/olyDataTypes";

/** Disziplinen des Spieltags, die nicht (oder nicht ganz) in der Arena gespielt wurden, mit Grund. */
export function arenaAusfaelle(gameState: GameState, seasonId: string, matchdayId: string): string[] {
  const { matchdayResults = [], disciplineResults = [] } = gameState.seasonState;
  const ids = new Set(matchdayResults.filter((m) => m.seasonId === seasonId && m.matchdayId === matchdayId).map((m) => m.id));
  const jeDisziplin = new Map<string, { teams: number; grund: string }>();
  for (const z of disciplineResults) {
    if (!ids.has(z.matchdayResultId) || (z.resolutionSource !== "pps_duell" && !z.arenaAusfall)) continue;
    const bisher = jeDisziplin.get(z.disciplineId);
    jeDisziplin.set(z.disciplineId, { teams: (bisher?.teams ?? 0) + 1, grund: bisher?.grund || (z.arenaAusfall ? `${z.arenaAusfall.grund}: ${(z.arenaAusfall.detail ?? "").split("\n")[0]}` : "") });
  }
  return [...jeDisziplin].map(([id, a]) => `${id} (${a.teams} Teams, ${a.grund || "Grund unbekannt"})`);
}

/** Nach jedem gebuchten Spieltag aufrufen. Wirft beim ersten Spieltag des Laufs, danach nur eine laute Warnung (ein einzelner Aussetzer soll Stunden nicht verwerfen). */
export function pruefeArena(gameState: GameState, seasonId: string, matchdayId: string, ersterSpieltag: boolean): void {
  const ausfaelle = arenaAusfaelle(gameState, seasonId, matchdayId);
  if (ausfaelle.length === 0) return;
  const text = `ARENA AUSGEFALLEN an ${seasonId} ${matchdayId}, gewertet mit der Ersatzrechnung: ${ausfaelle.join("; ")}`;
  console.error(`\n${"!".repeat(100)}\n!!! ${text}\n!!! Abhilfe: OLY_ARENA_WARTEND_NODE=1 setzen oder OLY_ARENA_CHROMIUM_EXECUTABLE auf einen vorhandenen Browser zeigen lassen.\n${"!".repeat(100)}\n`);
  if (ersterSpieltag) throw new Error(`${text}. Lauf abgebrochen.`);
}

/**
 * VOR DEM LAUF (31.12.): ein gesetzter, aber nicht vorhandener `OLY_ARENA_CHROMIUM_EXECUTABLE` wird vom Arena-Runner still übergangen, dann sucht
 * Playwright sein eigenes Build. Fehlt auch das, fallen nur die Disziplinen mit Chromium (z. B. Mini-DM) und erst an späteren Spieltagen aus,
 * also nach dem Abbruch-Fenster von `pruefeArena`. Im Lauf 5 lief das fünf Spieltage lang so.
 */
export function pruefeChromiumPfad(pfad: string | undefined, existiert: (p: string) => boolean = existsSync): void {
  if (pfad && !existiert(pfad)) {
    throw new Error(`OLY_ARENA_CHROMIUM_EXECUTABLE zeigt auf keinen Browser: ${pfad}. In der Cloud: ls /opt/pw-browsers/chromium-*/chrome-linux64/chrome`);
  }
}
