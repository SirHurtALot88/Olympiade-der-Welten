import { afterEach, describe, expect, it, vi } from "vitest";

import { holeStartStand, startStandPfad } from "@/lib/foundation/foundation-start-stand";
import { erzeugeStandLader } from "@/lib/persistence/stand-delta/client";

const antwort = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe("Startstand nachladen", () => {
  it("fragt den kompakten Stand mit Spielstand und Modus der Seite", () => {
    expect(startStandPfad({})).toBe("/api/singleplayer-state?source=sqlite&compact=foundation-initial");
    expect(startStandPfad({ initialSaveId: "a b", initialSaveMode: "online" })).toBe(
      "/api/singleplayer-state?source=sqlite&compact=foundation-initial&saveId=a+b&saveMode=online",
    );
  });

  it("liefert den Stand und merkt sich seine Kennung für spätere Änderungen", async () => {
    const fetchMock = vi.fn(async () => antwort(200, { save: { saveId: "s", name: "S", gameState: { saveVersion: 3 } }, saves: [], stand: { kennung: "k1" } }));
    vi.stubGlobal("fetch", fetchMock);
    const lader = erzeugeStandLader();
    const ergebnis = await holeStartStand({}, lader);
    expect(ergebnis.art).toBe("stand");
    expect(lader.kennung()).toBe("k1");
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain("&stand=");
  });

  it("unterscheidet „kein Spielstand“ von einem Fehler: nur ohne Spielstand startet die App leer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => antwort(404, { save: null })));
    expect((await holeStartStand({}, erzeugeStandLader())).art).toBe("kein-spielstand");
    vi.stubGlobal("fetch", vi.fn(async () => antwort(401, {})));
    expect((await holeStartStand({}, erzeugeStandLader())).art).toBe("fehler");
  });
});
