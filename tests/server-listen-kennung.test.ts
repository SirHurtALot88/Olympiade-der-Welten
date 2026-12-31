import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { antwortKennung, browserHatAntwort } from "@/lib/foundation/antwort-kennung";
import { holeMitKennung, vergissGemerkteAntworten } from "@/lib/foundation/kennung-abruf";
import { buildGameStateContentSignature, buildServerListenKennung } from "@/lib/foundation/season-derivations-signature";

const stand = (saveVersion: number, seasonSnapshots: unknown[]) =>
  ({
    season: { id: "season-2" },
    matchdayState: { matchdayId: "md-1" },
    saveVersion,
    transferHistory: [],
    seasonState: { seasonSnapshots },
  }) as unknown as GameState;

describe("Kennung der Server-Listen", () => {
  it("bleibt gleich, wenn nur das Saisonarchiv nachgeladen wird, und ändert sich mit jedem neuen Stand", () => {
    const archiv = [{ snapshotId: "s1", createdAt: "2026-01-01" }];
    expect(buildServerListenKennung(stand(5, archiv))).toBe(buildServerListenKennung(stand(5, [])));
    expect(buildServerListenKennung(stand(6, []))).not.toBe(buildServerListenKennung(stand(5, [])));
    expect(buildGameStateContentSignature(stand(5, archiv))).not.toBe(buildGameStateContentSignature(stand(5, [])));
  });
});

describe("erneutes Öffnen mit Kennung", () => {
  it("fragt nach und nimmt bei 304 die gemerkte Antwort, bei neuem Stand die neue", async () => {
    vergissGemerkteAntworten();
    let version = 1;
    const abruf = vi.fn(async (_url: string, init?: RequestInit) => {
      const etag = antwortKennung([version]);
      const anfrage = new Request("http://localhost/x", { headers: init?.headers });
      return browserHatAntwort(anfrage, etag)
        ? new Response(null, { status: 304, headers: { ETag: etag } })
        : Response.json({ version }, { headers: { ETag: etag } });
    });
    vi.stubGlobal("fetch", abruf);
    expect((await holeMitKennung("einsatzliste", "/a")).daten).toEqual({ version: 1 });
    expect((await holeMitKennung("einsatzliste", "/a")).daten).toEqual({ version: 1 });
    version = 2;
    expect((await holeMitKennung("einsatzliste", "/a")).daten).toEqual({ version: 2 });
    expect(abruf).toHaveBeenCalledTimes(3);
    vi.unstubAllGlobals();
  });
});
