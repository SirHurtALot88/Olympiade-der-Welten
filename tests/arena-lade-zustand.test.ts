import { describe, expect, it } from "vitest";

import {
  ARENA_BILD_WIEDERHOLUNGEN_MS,
  ARENA_LADE_WIEDERHOLUNGEN_MS,
  arenaBildWirdNachgeladen,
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

  it("holt ein fehlendes Arena-Spiel erst still nach, bevor es sich ohne Spiel werten laesst", () => {
    const fall = (wiederholungen: number, laedtGerade = false) => arenaBildWirdNachgeladen({ spielFehlt: true, laedtGerade, wiederholungen });
    expect(fall(0)).toBe(true);
    expect(fall(ARENA_BILD_WIEDERHOLUNGEN_MS.length, true)).toBe(true);
    expect(fall(ARENA_BILD_WIEDERHOLUNGEN_MS.length)).toBe(false);
    expect(arenaBildWirdNachgeladen({ spielFehlt: false, laedtGerade: true, wiederholungen: 0 })).toBe(false);
  });
});
