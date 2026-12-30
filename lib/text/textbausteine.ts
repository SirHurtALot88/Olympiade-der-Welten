/**
 * TEXTBAUSTEINE (30.12., docs/regeln/textbausteine.md). Chris: „die sollen sich nicht immer gleich lesen“.
 *
 * Gemeinsame Auswahl und Wiederholschutz fuer alle Spieltexte (Postfach, Arenabote, ...). Kein Text kommt von hier: die Vorraete
 * stehen beim jeweiligen Anlass, hier wird nur ausgewaehlt (Ungelesenes zuerst), gemerkt und eingesetzt. Ohne Zufall: gleiche Lage und
 * gleiches Gedaechtnis geben denselben Text. Reine Anzeige, die Wertung liest nichts davon.
 *
 * `bereich` trennt die Gedaechtnisse: im Postfach die Team-ID des Managers, die Zeitung nimmt ihren eigenen (z. B. "zeitung").
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export type TextGedaechtnis = {
  /** Laufende Nummer der gemerkten Lieferungen. */
  nr: number;
  /** Wie oft ein Baustein gelesen wurde. */
  oft: Record<string, number>;
  /** Bei welcher Lieferung zuletzt. */
  zuletzt: Record<string, number>;
};

export const leeresGedaechtnis = (): TextGedaechtnis => ({ nr: 0, oft: {}, zuletzt: {} });

export function textSaat(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), h | 1);
  return (h ^ (h >>> 14)) >>> 0;
}

/** 0 = nie gelesen; sonst zaehlt zuerst die Haeufigkeit, dann wie frisch es ist. Kleiner ist besser. */
function gelesen(g: TextGedaechtnis, id: string): number {
  return g.oft[id] ? g.oft[id]! * 1000 + 200 / (1 + g.nr - (g.zuletzt[id] ?? 0)) : 0;
}

/**
 * Waehlt aus den passenden Kandidaten: Ungelesenes zuerst, sonst das am seltensten und am laengsten nicht Gelesene.
 * `genauigkeit` = wie viele Bedingungen der Baustein erfuellt: bei sonst gleichem Stand gewinnt der genauer passende.
 */
export function waehleText<T extends { id: string }>(kandidaten: readonly T[], g: TextGedaechtnis, saat: string, genauigkeit?: (k: T) => number): T | null {
  let bester: { k: T; note: number } | null = null;
  for (const k of kandidaten) {
    const note = gelesen(g, k.id) - (genauigkeit?.(k) ?? 0) * 0.15 + (textSaat(`${saat}|${k.id}`) % 1000) / 1000;
    if (!bester || note < bester.note) bester = { k, note };
  }
  return bester?.k ?? null;
}

/** Ein neues Gedaechtnis, in dem diese Bausteine als gelesen stehen. */
export function mitGelesen(g: TextGedaechtnis, ids: readonly string[]): TextGedaechtnis {
  const nr = g.nr + 1;
  const oft = { ...g.oft };
  const zuletzt = { ...g.zuletzt };
  for (const id of ids) {
    oft[id] = (oft[id] ?? 0) + 1;
    zuletzt[id] = nr;
  }
  return { nr, oft, zuletzt };
}

/** Setzt `{platzhalter}` ein. `null`, wenn ein Wert fehlt: dann passt der Baustein nicht zur Lage. */
export function fuelleText(text: string, werte: Readonly<Record<string, string | number | null | undefined>>): string | null {
  let fehlt = false;
  const fertig = text.replace(/\{(\w+)\}/g, (_, k: string) => {
    const w = werte[k];
    if (w == null || w === "") fehlt = true;
    return String(w);
  });
  return fehlt ? null : fertig;
}

export const gedaechtnisVon = (gameState: GameState, bereich: string): TextGedaechtnis => gameState.seasonState.textGedaechtnis?.[bereich] ?? leeresGedaechtnis();

export function mitGedaechtnis(gameState: GameState, bereich: string, g: TextGedaechtnis): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, textGedaechtnis: { ...gameState.seasonState.textGedaechtnis, [bereich]: g } } };
}
