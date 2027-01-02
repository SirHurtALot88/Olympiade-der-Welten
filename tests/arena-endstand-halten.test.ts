import { describe, expect, it } from "vitest";

import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { halteAngeschauteSpiele } from "@/lib/foundation/battle-arena/arena-endstand-halten";
import { bestimmeArenaSpieltagAnsicht } from "@/lib/foundation/battle-arena/arena-spieltag-ansicht";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";

/** 02.01.: nach dem Zeitfahren sprang die Arena nach ~30 s vom Endstand zurück auf „Arena lädt“, weil der Server den Spieltag neu rechnete. */
const spieltag = { saveId: "s", seasonId: "season-1", matchdayId: "matchday-9" };
const PODS: Record<string, string> = { "mini-dm": "ffa", battlefield: "ffa", "takeshis-castle": "bahn", staffel: "bahn" };
const gameState = {
  seasonState: { schedule: [{ fixtureId: "f", matchdayId: "matchday-9", homeTeamId: "A-A", awayTeamId: "B-B" }] },
} as never;

type Art = "spiel" | "rechnet";
function vorschau(eintraege: Record<string, Art>, marke = 1, scope: Partial<typeof spieltag> = {}): LegacyMatchdayResolvePreview {
  const teams = ["A-A", "B-B"];
  return {
    ...spieltag,
    ...scope,
    status: "ready",
    disciplinePreviews: Object.entries(eintraege).map(([disciplineId, art]) => ({
      disciplineId,
      marke,
      teamResults: teams.map((teamId, i) => ({
        teamId,
        opponentTeamId: teams[1 - i],
        resolutionSource: art === "rechnet" ? "pps_duell" : PODS[disciplineId] ? "mini_dm_pod" : "arena",
        miniDmPod: art === "spiel" && PODS[disciplineId] ? { podId: "p", platz: i + 1, teamIds: teams, wert: 1, quelle: PODS[disciplineId] } : null,
        entries: [],
      })),
    })),
  } as never;
}
const marken = (preview: LegacyMatchdayResolvePreview | null) =>
  Object.fromEntries((preview?.disciplinePreviews ?? []).map((d) => [d.disciplineId, (d as unknown as { marke: number }).marke]));

describe("Der Endstand bleibt stehen, während der Server neu rechnet", () => {
  const disziplinen = [...officialDisciplineWeightOrder];
  it("prüft wirklich alle zwanzig", () => expect(disziplinen).toHaveLength(20));

  it.each(disziplinen)("%s: das Spiel bleibt auf der Bühne", (id) => {
    const bisher = vorschau({ [id]: "spiel", andere: "spiel" });
    const neu = vorschau({ [id]: "rechnet", andere: "rechnet" }, 2);
    const zeige = (preview: LegacyMatchdayResolvePreview | null) =>
      bestimmeArenaSpieltagAnsicht({ gameState, matchdayId: "matchday-9", disciplineId: id, ownTeamId: "A-A", preview });
    expect(zeige(bisher)).not.toBeNull();
    expect(zeige(neu)).toBeNull();

    const stand = halteAngeschauteSpiele({ bisher, neu, angeschaut: new Set([id]), spieltag });
    expect(zeige(stand.preview)).not.toBeNull();
    expect(stand.gehalten).toEqual([id]);
    // Die nicht angesehene Disziplin bekommt ganz normal den neuen Stand.
    expect(marken(stand.preview)).toEqual({ [id]: 1, andere: 2 });
  });

  it("übernimmt das neu gerechnete Spiel, sobald es da ist", () => {
    const bisher = vorschau({ "time-trial": "spiel" });
    const neu = vorschau({ "time-trial": "spiel" }, 2);
    expect(halteAngeschauteSpiele({ bisher, neu, angeschaut: new Set(["time-trial"]), spieltag })).toEqual({ preview: neu, gehalten: [] });
  });

  it("bleibt auch stehen, wenn ein Abruf scheitert", () => {
    const bisher = vorschau({ "time-trial": "spiel" });
    expect(halteAngeschauteSpiele({ bisher, neu: null, angeschaut: new Set(["time-trial"]), spieltag }).preview).toBe(bisher);
  });

  it("hält nichts fest vor dem Anpfiff oder aus einem anderen Spieltag", () => {
    const neu = vorschau({ "time-trial": "rechnet" }, 2);
    const bisher = vorschau({ "time-trial": "spiel" });
    expect(halteAngeschauteSpiele({ bisher, neu, angeschaut: new Set(), spieltag }).preview).toBe(neu);
    const alt = vorschau({ "time-trial": "spiel" }, 1, { matchdayId: "matchday-8" });
    expect(halteAngeschauteSpiele({ bisher: alt, neu, angeschaut: new Set(["time-trial"]), spieltag }).preview).toBe(neu);
  });
});
