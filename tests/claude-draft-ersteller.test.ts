/**
 * CLAUDE-DRAFT NUR FÜR ERLAUBTE ERSTELLER (Chris 19.12.): Spielstände, die Franky erstellt oder gehostet hat, fragen nie Claude.
 * Maßgeblich ist `saves.created_by`; ohne Ersteller (Solo ohne Login) ist es erlaubt. Fake-Persistenz, kein Netz.
 */
import { afterEach, describe, expect, it } from "vitest";

import { bereiteClaudeVor, claudeDraftErstellerGesperrt, claudeDraftGesperrteBesitzer, leereClaudeDraftErsteller } from "@/lib/draft/claude-draft";

const personen = (createdBy: string | null) => ({ listSaves: () => [{ saveId: "s1", createdBy }] as never });

afterEach(() => {
  delete process.env.OLY_KI_DRAFT_CLAUDE_NICHT_FUER;
  leereClaudeDraftErsteller();
});

describe("Claude-Draft: Ersteller-Sperre", () => {
  it("Standard sperrt franky (Anfang der Kennung, Groß/Klein egal), Chris und Solo sind frei", () => {
    expect(claudeDraftGesperrteBesitzer()).toEqual(["franky"]);
    expect(claudeDraftErstellerGesperrt(personen("franky_local"), "s1")).toBe(true);
    leereClaudeDraftErsteller();
    expect(claudeDraftErstellerGesperrt(personen("Franky_01"), "s1")).toBe(true);
    leereClaudeDraftErsteller();
    expect(claudeDraftErstellerGesperrt(personen("user_local"), "s1")).toBe(false);
    leereClaudeDraftErsteller();
    expect(claudeDraftErstellerGesperrt(personen(null), "s1")).toBe(false);
  });

  it("OLY_KI_DRAFT_CLAUDE_NICHT_FUER: eigene Liste, '-' hebt die Sperre auf", () => {
    process.env.OLY_KI_DRAFT_CLAUDE_NICHT_FUER = "ramona, gast";
    expect(claudeDraftGesperrteBesitzer()).toEqual(["ramona", "gast"]);
    expect(claudeDraftErstellerGesperrt(personen("ramona_local"), "s1")).toBe(true);
    leereClaudeDraftErsteller();
    expect(claudeDraftErstellerGesperrt(personen("franky_local"), "s1")).toBe(false);
    process.env.OLY_KI_DRAFT_CLAUDE_NICHT_FUER = "-";
    leereClaudeDraftErsteller();
    expect(claudeDraftGesperrteBesitzer()).toEqual([]);
    expect(claudeDraftErstellerGesperrt(personen("franky_local"), "s1")).toBe(false);
  });

  it("ohne listSaves (Test-Double) ist nichts gesperrt; bereiteClaudeVor fragt bei gesperrtem Ersteller nie", async () => {
    expect(claudeDraftErstellerGesperrt({}, "s1")).toBe(false);
    const ergebnis = await bereiteClaudeVor({ persistence: { getSaveById: () => { throw new Error("darf nicht gelesen werden"); }, ...personen("franky_local") } as never, saveId: "s1" });
    expect(ergebnis).toEqual({ status: "ersteller_gesperrt", gefragt: 0, ms: 0 });
  });
});
