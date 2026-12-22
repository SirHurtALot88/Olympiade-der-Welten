import { beforeEach, describe, expect, it, vi } from "vitest";

// Ein winziger Hook-Laeufer: `useEffect` laeuft sofort, wenn sich die Abhaengigkeiten aendern, `useRef` bleibt ueber die
// Durchlaeufe bestehen. Mehr braucht der Saisonstand-Effekt nicht (kein DOM, keine Testbibliothek im Repo).
const haken = vi.hoisted(() => ({ zeiger: 0, speicher: [] as unknown[] }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: <T>(start: T) => {
    const i = haken.zeiger++;
    haken.speicher[i] ??= { current: start };
    return haken.speicher[i] as { current: T };
  },
  useEffect: (lauf: () => void, deps: unknown[]) => {
    const i = haken.zeiger++;
    const vorher = haken.speicher[i] as unknown[] | undefined;
    if (vorher && deps.every((d, n) => Object.is(d, vorher[n]))) return;
    haken.speicher[i] = deps;
    lauf();
  },
}));

import { useFoundationSeasonOverviewFeedEffect, type UseFoundationSeasonOverviewFeedEffectInput } from "@/lib/foundation/tabs/use-foundation-season-feed-actions";
import { istStandAbgleichPausiert, pausiereStandAbgleich, sollStandNachladen } from "@/lib/foundation/stand-abgleich";

describe("Stand-Abgleich (Rundgang 4, N1)", () => {
  const ruhig = { serverVersion: 8, clientVersion: 5, vorherServerVersion: 8, nachgeladenFuer: null, beschaeftigt: false };

  it("laedt nach, sobald der Server weiter und zwei Abfragen lang ruhig ist", () => {
    expect(sollStandNachladen(ruhig)).toBe(true);
  });

  it("wartet, solange der Server noch schreibt, die Seite selbst beschaeftigt ist oder nichts neu ist", () => {
    expect(sollStandNachladen({ ...ruhig, vorherServerVersion: 7 })).toBe(false);
    expect(sollStandNachladen({ ...ruhig, vorherServerVersion: null })).toBe(false);
    expect(sollStandNachladen({ ...ruhig, beschaeftigt: true })).toBe(false);
    expect(sollStandNachladen({ ...ruhig, clientVersion: 8 })).toBe(false);
  });

  it("laedt je Server-Version nur einmal", () => {
    expect(sollStandNachladen({ ...ruhig, nachgeladenFuer: 8 })).toBe(false);
  });

  it("eine Pause gilt, bis jede wieder aufgehoben ist", () => {
    const a = pausiereStandAbgleich();
    const b = pausiereStandAbgleich();
    a();
    expect(istStandAbgleichPausiert()).toBe(true);
    b();
    expect(istStandAbgleichPausiert()).toBe(false);
  });
});

describe("Saisonstand-Feed bei neuem Stand", () => {
  beforeEach(() => {
    haken.speicher = [];
  });

  function lauf(input: Partial<UseFoundationSeasonOverviewFeedEffectInput>) {
    haken.zeiger = 0;
    useFoundationSeasonOverviewFeedEffect({
      activeSaveId: "s",
      gameStateSeasonId: "season-1",
      seasonContentSignature: "md1",
      isFoundationBootstrapState: false,
      seasonOverviewSeasonId: "season-1",
      setSeasonOverviewSeasonId: () => {},
      seasonStandingsFeed: { scope: { seasonId: "season-1" } } as never,
      seasonOverviewOptions: [{ seasonId: "season-1" }] as never,
      shouldLoadSeasonOverviewFeed: true,
      shouldLoadSeasonOverviewFeedActive: true,
      shouldLoadTeamsHistoryOverview: false,
      seasonOverviewScopeRef: scope,
      reloadSeasonStandingsOverview: laden,
      ...input,
    });
  }
  const scope = { current: "s:season-1" as string | null };
  const laden = vi.fn(async () => null);

  beforeEach(() => laden.mockClear());

  it("laedt nach dem Spieltag neu, obwohl die Saison dieselbe ist", () => {
    lauf({});
    expect(laden).not.toHaveBeenCalled();
    lauf({ seasonContentSignature: "md2" });
    expect(laden).toHaveBeenCalledWith("season-1");
  });

  it("holt den neuen Stand auch, wenn die Ansicht erst danach geoeffnet wird", () => {
    lauf({});
    lauf({ seasonContentSignature: "md2", shouldLoadSeasonOverviewFeed: false, shouldLoadSeasonOverviewFeedActive: false });
    expect(laden).not.toHaveBeenCalled();
    lauf({ seasonContentSignature: "md2" });
    expect(laden).toHaveBeenCalledTimes(1);
  });
});
