import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { abgaengeDerSaison, abgaengeDerVorsaison, abgangsListe, kaderMinimumSatz, kaderMinimumTitel } from "@/lib/market/vorvertrag-abgaenge";
import { formkartenAbzugSatz } from "@/lib/season/formkarten-abzug-hinweis";

/** Meldungen aus dem Stabilitätstest (23.12.): reine Anzeige zu Vorvertrag-Abgängen, Kader-Minimum und Formkarten-Abzug. */
const stand = (vorvertraege: unknown[]) =>
  ({
    season: { id: "season-3" },
    teams: [{ teamId: "B", name: "Zielklub" }],
    players: [
      { id: "p1", name: "Ada" },
      { id: "p2", name: "Bo" },
    ],
    seasonState: { vorvertraege },
  }) as unknown as GameState;

const vertrag = (playerId: string, seasonId: string, status: string, extra: object = {}) => ({ playerId, seasonId, vonTeamId: "A", zielTeamId: "B", status, ...extra });

describe("Abgänge per Vorvertrag", () => {
  it("zählt zugesagte und vollzogene, aber keine unbestätigten", () => {
    const gs = stand([vertrag("p1", "season-3", "zugesagt"), vertrag("p2", "season-3", "zugesagt", { bestaetigungOffen: true })]);
    expect(abgaengeDerSaison(gs, "A").map((a) => a.playerId)).toEqual(["p1"]);
    expect(abgangsListe(abgaengeDerSaison(gs, "A"))).toBe("Ada zu Zielklub");
  });

  it("kennt nach dem Saisonwechsel die Abgänge der Vorsaison", () => {
    const gs = stand([vertrag("p2", "season-2", "vollzogen")]);
    expect(abgaengeDerVorsaison(gs, "A")).toMatchObject([{ name: "Bo", klub: "Zielklub", vollzogen: true }]);
    expect(abgaengeDerSaison(gs, "A")).toEqual([]);
  });

  it("sagt das Kader-Minimum deutlich", () => {
    expect(kaderMinimumTitel({ kader: 10, sicher: 10, minimum: 12, gehen: 0 })).toBe("Kader unter dem Minimum");
    expect(kaderMinimumSatz({ kader: 10, sicher: 10, minimum: 12, gehen: 0 })).toBe("Du hast 10 Spieler, das Minimum ist 12. Kaufe mindestens 2 Spieler nach.");
    expect(kaderMinimumTitel({ kader: 12, sicher: 11, minimum: 12, gehen: 1 })).toBe("Kader bald unter dem Minimum");
    expect(kaderMinimumSatz({ kader: 12, sicher: 11, minimum: 12, gehen: 1 })).toContain("1 Spieler hat schon woanders unterschrieben");
  });
});

describe("Formkarten-Abzug", () => {
  it("unterscheidet gebucht und noch offen", () => {
    expect(formkartenAbzugSatz({ punkte: 3, karten: 2, gebucht: true })).toBe("3 Punkte Abzug: 2 Minuskarten wurden nicht gespielt.");
    expect(formkartenAbzugSatz({ punkte: 1, karten: 1, gebucht: false })).toBe("Bei der Saisonabrechnung werden noch 1 Punkt abgezogen: 1 Minuskarte wurde nicht gespielt.");
  });
});
