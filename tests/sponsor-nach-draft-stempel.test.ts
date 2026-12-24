import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sponsorNachDraftFuer, sponsorWartetAufDraft, stempleSponsorNachDraft, stempleSponsorNachDraftNeuesSpiel } from "@/lib/resolve/sponsor-nach-draft";
import type { GameState } from "@/lib/data/olyDataTypes";

const ENV = ["OLY_SPONSOR_NACH_DRAFT", "NEXT_PUBLIC_OLY_SPONSOR_NACH_DRAFT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(input: { saison?: string; draft?: string | null; kader?: number; gewertet?: boolean } = {}): GameState {
  const saison = input.saison ?? "season-1";
  return {
    season: { id: saison, matchdayIds: ["md-1", "md-2"] },
    rosters: Array.from({ length: input.kader ?? 0 }, (_, i) => ({ teamId: "T", playerId: `p${i}` })),
    seasonState: {
      seasonId: saison,
      matchdayResults: input.gewertet ? [{ seasonId: saison, matchdayId: "md-1" }] : [],
      ...(input.draft ? { ligaDraft: { saisonId: saison, status: input.draft } } : {}),
    },
  } as unknown as GameState;
}

describe("sponsor-nach-draft: Stempel, Rueckweg und Warten", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("nur ein neues Spiel mit Startdraft bekommt die neue Reihenfolge", () => {
    expect(sponsorNachDraftFuer(stempleSponsorNachDraftNeuesSpiel(spielstand(), true))).toBe("neu");
    expect(sponsorNachDraftFuer(stempleSponsorNachDraftNeuesSpiel(spielstand(), false))).toBe("alt");
  });

  it("ein laufender Spielstand ohne Stempel bleibt alt, auch vor dem Draft, und Laden aendert einen Stempel nie", () => {
    expect(sponsorNachDraftFuer(stempleSponsorNachDraft(spielstand({ draft: "laeuft" })))).toBe("alt");
    const neu = stempleSponsorNachDraftNeuesSpiel(spielstand(), true);
    expect(stempleSponsorNachDraft(neu)).toBe(neu);
  });

  it("Rueckweg: `alt` fuer neue Spiele, `alt-sofort` auch fuer schon angelegte", () => {
    const neu = stempleSponsorNachDraftNeuesSpiel(spielstand(), true);
    process.env.OLY_SPONSOR_NACH_DRAFT = "alt";
    expect(sponsorNachDraftFuer(neu)).toBe("neu");
    expect(sponsorNachDraftFuer(stempleSponsorNachDraftNeuesSpiel(spielstand(), true))).toBe("alt");
    process.env.OLY_SPONSOR_NACH_DRAFT = "alt-sofort";
    expect(sponsorNachDraftFuer(neu)).toBe("alt");
  });

  it("gewartet wird nur vor dem Draft-Ende in Saison 1", () => {
    const stempel = (stand: GameState) => stempleSponsorNachDraftNeuesSpiel(stand, true);
    expect(sponsorWartetAufDraft(stempel(spielstand()))).toBe(true);
    for (const draft of ["laeuft", "nachzug"]) expect(sponsorWartetAufDraft(stempel(spielstand({ draft, kader: 3 })))).toBe(true);
    expect(sponsorWartetAufDraft(stempel(spielstand({ draft: "fertig", kader: 3 })))).toBe(false);
    // Rueckfallwege: Kader ohne Draft-Zustand, oder schon gespielt.
    expect(sponsorWartetAufDraft(stempel(spielstand({ kader: 3 })))).toBe(false);
    expect(sponsorWartetAufDraft(stempel(spielstand({ draft: "laeuft", gewertet: true })))).toBe(false);
    expect(sponsorWartetAufDraft(stempel(spielstand({ saison: "season-2" })))).toBe(false);
  });
});
