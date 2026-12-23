/**
 * LADEN DER ARENA-WERTUNG (23.12., Fund H1 der Bugsuche): schlug `/api/matchday/arena-base` fehl (500, 409 beim
 * gleichzeitigen Schreiben, Netz weg) oder kam nie eine Antwort, blieb „Die Wertung dieses Spieltags wird geladen …“
 * ohne Ende stehen und ohne Knopf. Regel: jeder Zustand ohne Ergebnis führt weiter, entweder von selbst (ein paar
 * stille Wiederholungen) oder über den Knopf „Erneut laden“.
 */
export type ArenaLadeZustand = "laedt" | "fehlgeschlagen" | "ohne_wertung";

/** So lange darf ein Abruf still laufen, bevor der Knopf dazukommt. */
export const ARENA_LADE_KNOPF_NACH_MS = 12_000;

/** Pausen vor den stillen Wiederholungen; danach entscheidet nur noch der Knopf. */
export const ARENA_LADE_WIEDERHOLUNGEN_MS = [2_000, 5_000, 10_000] as const;

export function naechsteArenaLadeWiederholungMs(bisherigeWiederholungen: number): number | null {
  return ARENA_LADE_WIEDERHOLUNGEN_MS[bisherigeWiederholungen] ?? null;
}

export function arenaLadeZustand(previewState: "idle" | "loading" | "ready" | "unavailable"): ArenaLadeZustand {
  if (previewState === "unavailable") return "fehlgeschlagen";
  if (previewState === "ready") return "ohne_wertung";
  return "laedt";
}
