import { describe, expect, it } from "vitest";

import { ANTWORT_CACHE_MAX } from "@/lib/foundation/begrenzt-merken";
import { readArenaPreviewCache, writeArenaPreviewCache } from "@/lib/foundation/arena-preview-cache";
import { readLegacyLineupLabContextCache, writeLegacyLineupLabContextCache } from "@/lib/lineups/legacy-lineup-lab-context-cache";
import { readSeasonSnapshotsCache, writeSeasonSnapshotsCache } from "@/lib/season/season-snapshots-cache";
import { readStandingsOverviewCache, writeStandingsOverviewCache } from "@/lib/season/standings-overview-cache";
import { readStandingsPreviewCache, writeStandingsPreviewCache } from "@/lib/standings/standings-preview-cache";

describe("Antwort-Zwischenspeicher haben eine Obergrenze", () => {
  it.each([
    ["Arena-Vorschau", writeArenaPreviewCache, readArenaPreviewCache],
    ["Aufstellung", writeLegacyLineupLabContextCache, readLegacyLineupLabContextCache],
    ["Saisonverlauf", writeSeasonSnapshotsCache, readSeasonSnapshotsCache],
    ["Saisonstand", writeStandingsOverviewCache, readStandingsOverviewCache],
    ["Tabellen-Vorschau", writeStandingsPreviewCache, readStandingsPreviewCache],
  ] as const)("%s: der älteste Eintrag geht, die jüngsten bleiben", (_name, schreibe, lies) => {
    for (let i = 0; i <= ANTWORT_CACHE_MAX; i += 1) schreibe(`grenze:${i}`, "s", i);
    expect(lies("grenze:0", "s")).toBeNull();
    expect(lies("grenze:1", "s")).toBe(1);
    expect(lies(`grenze:${ANTWORT_CACHE_MAX}`, "s")).toBe(ANTWORT_CACHE_MAX);
  });
});
