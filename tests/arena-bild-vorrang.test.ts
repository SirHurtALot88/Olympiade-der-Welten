import { afterEach, describe, expect, it, vi } from "vitest";

import { arenaBildHatVorrang, arenaBildKommt, arenaBildSteht, nachArenaBild } from "@/lib/foundation/arena-bild-vorrang";

afterEach(() => {
  arenaBildSteht();
  vi.useRealTimers();
});

describe("Arena-Bild zuerst", () => {
  it("läuft ohne ausstehendes Bild sofort weiter", async () => {
    await nachArenaBild();
    expect(arenaBildHatVorrang()).toBe(false);
  });

  it("hält Wartende, bis die Arena steht", async () => {
    let fertig = false;
    arenaBildKommt();
    const warten = nachArenaBild().then(() => (fertig = true));
    await Promise.resolve();
    expect(fertig).toBe(false);
    arenaBildSteht();
    await warten;
    expect(fertig).toBe(true);
  });

  it("gibt nach 20 Sekunden auch ohne Arena frei", async () => {
    vi.useFakeTimers();
    arenaBildKommt();
    const warten = nachArenaBild();
    await vi.advanceTimersByTimeAsync(20_000);
    await warten;
    expect(arenaBildHatVorrang()).toBe(false);
  });
});
