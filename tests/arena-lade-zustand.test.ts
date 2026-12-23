import { describe, expect, it } from "vitest";

import {
  ARENA_LADE_WIEDERHOLUNGEN_MS,
  arenaLadeZustand,
  naechsteArenaLadeWiederholungMs,
} from "@/lib/foundation/battle-arena/arena-lade-zustand";

describe("arena-lade-zustand", () => {
  it("nennt jeden Zustand ohne Ergebnis beim Namen", () => {
    expect(arenaLadeZustand("loading")).toBe("laedt");
    expect(arenaLadeZustand("idle")).toBe("laedt");
    expect(arenaLadeZustand("unavailable")).toBe("fehlgeschlagen");
    expect(arenaLadeZustand("ready")).toBe("ohne_wertung");
  });

  it("wiederholt nur begrenzt von selbst", () => {
    expect(naechsteArenaLadeWiederholungMs(0)).toBe(ARENA_LADE_WIEDERHOLUNGEN_MS[0]);
    expect(naechsteArenaLadeWiederholungMs(ARENA_LADE_WIEDERHOLUNGEN_MS.length)).toBeNull();
  });
});
