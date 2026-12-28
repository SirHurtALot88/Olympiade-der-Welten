import { afterEach, describe, expect, it } from "vitest";

import { alterAnteil, draftAlterGewicht, draftAlterWerte } from "@/lib/ai/organic-squad/draft-alter";
import type { GameState } from "@/lib/data/olyDataTypes";
import { kiDraftAlterAktivFuer, stempleKiDraftAlter, stempleKiDraftAlterNeuesSpiel } from "@/lib/resolve/ki-draft-alter";

const stand = (seasonState: Record<string, unknown> = {}) =>
  ({ season: { id: "season-1" }, seasonState: { seasonId: "season-1", matchdayResults: [], ...seasonState } }) as unknown as GameState;

afterEach(() => {
  delete process.env.OLY_KI_DRAFT_ALTER;
});

describe("kiDraftAlter: Stempel", () => {
  it("gilt nur in neu angelegten Spielen; laufende bleiben alt", () => {
    expect(kiDraftAlterAktivFuer(stempleKiDraftAlterNeuesSpiel(stand()))).toBe(true);
    expect(kiDraftAlterAktivFuer(stempleKiDraftAlter(stand()))).toBe(false);
  });

  it("Rueckweg alt und Notbremse alt-sofort", () => {
    const neu = stempleKiDraftAlterNeuesSpiel(stand());
    process.env.OLY_KI_DRAFT_ALTER = "alt-sofort";
    expect(kiDraftAlterAktivFuer(neu)).toBe(false);
    process.env.OLY_KI_DRAFT_ALTER = "alt";
    expect(kiDraftAlterAktivFuer(stempleKiDraftAlterNeuesSpiel(stand()))).toBe(false);
  });
});

describe("Alter im Draft", () => {
  it("faellt mit dem Alter stetig, ohne Verbot (Faktor bleibt ueber 0)", () => {
    for (let alter = 18; alter < 40; alter += 1) expect(alterAnteil(alter + 1)).toBeLessThanOrEqual(alterAnteil(alter));
    expect(draftAlterWerte(40, 90, 60, draftAlterGewicht({ sellForProfitAggression: 10, longContractPreference: 10, starPriority: 0, ambition: 0 })).alterFaktor).toBeGreaterThan(0);
  });

  it("wer jetzt gewinnen will, schaut weniger auf das Alter als ein Haendler", () => {
    const jetzt = draftAlterGewicht({ starPriority: 10, ambition: 10 });
    const haendler = draftAlterGewicht({ sellForProfitAggression: 9, longContractPreference: 7 });
    expect(jetzt).toBeLessThan(haendler);
    expect(draftAlterWerte(34, null, 70, jetzt).alterFaktor).toBeGreaterThan(draftAlterWerte(34, null, 70, haendler).alterFaktor);
  });

  it("Talentpunkte nur fuer Junge mit Luft zum Potenzial", () => {
    expect(draftAlterWerte(20, 80, 50, 1).talentBonus).toBeGreaterThan(0);
    expect(draftAlterWerte(20, 50, 60, 1).talentBonus).toBe(0);
    expect(draftAlterWerte(29, 90, 50, 1).talentBonus).toBe(0);
  });
});
