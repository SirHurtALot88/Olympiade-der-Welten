import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDraftClaudeFuer, kiDraftClaudeSchalter, stempleKiDraftClaude } from "@/lib/resolve/ki-draft-claude";

const ENV = ["OLY_KI_DRAFT_CLAUDE", "NEXT_PUBLIC_OLY_KI_DRAFT_CLAUDE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("ki-draft-claude: Stempel und Rueckweg (Standard AUS)", () => {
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

  it("Schalter: leer = alt (aus), an = neu, alt/aus = alt", () => {
    expect(kiDraftClaudeSchalter()).toBe("alt");
    process.env.OLY_KI_DRAFT_CLAUDE = "an";
    expect(kiDraftClaudeSchalter()).toBe("neu");
    process.env.OLY_KI_DRAFT_CLAUDE = "aus";
    expect(kiDraftClaudeSchalter()).toBe("alt");
    process.env.OLY_KI_DRAFT_CLAUDE = "alt";
    expect(kiDraftClaudeSchalter()).toBe("alt");
  });

  it("neues Spiel ohne Schalter: gestempelt auf alt, idempotent", () => {
    const gs = stempleKiDraftClaude(spielstand());
    expect(gs.seasonState.kiDraftClaude).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(kiDraftClaudeFuer(gs)).toBe("alt");
    expect(stempleKiDraftClaude(gs)).toBe(gs);
  });

  it("neues Spiel mit Schalter an: Stempel neu ab Saisonbeginn", () => {
    process.env.OLY_KI_DRAFT_CLAUDE = "an";
    const gs = stempleKiDraftClaude(spielstand());
    expect(gs.seasonState.kiDraftClaude).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(kiDraftClaudeFuer(gs)).toBe("neu");
  });

  it("Rueckweg: wer mit an gestempelt wurde, wechselt mit Schalter alt ab dem naechsten gewerteten Spieltag", () => {
    process.env.OLY_KI_DRAFT_CLAUDE = "an";
    const gs = stempleKiDraftClaude(spielstand());
    process.env.OLY_KI_DRAFT_CLAUDE = "alt";
    const mitRueckweg = stempleKiDraftClaude({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiDraftClaudeFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiDraftClaudeFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
