import { describe, expect, it } from "vitest";

import { ermittleDelegierteTransferTeamIds, fuehrtKiTransfers, getTransferControlSettings, istReinerKiKlub, istTransferAnKiDelegiert } from "@/lib/ai/ki-delegierte-transfers";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { steuertKiTeam } from "@/lib/market/transferliste";
import type { GameState } from "@/lib/data/olyDataTypes";

function stand(seasonId = "season-2"): GameState {
  const e = (teamId: string, controlMode: string, ownerId: string, delegation?: unknown) => ({
    teamId,
    controlMode,
    ownerId,
    ownerSlot: ownerId === "ai" ? null : `slot-${ownerId}`,
    humanControlled: controlMode === "manual",
    ...(delegation ? { delegation } : {}),
  });
  return {
    season: { id: seasonId },
    teams: ["A", "B", "C", "D"].map((teamId) => ({ teamId })),
    seasonState: {
      teamControlSettings: {
        A: e("A", "manual", "chris", { stufe: "voll_selbst" }),
        B: e("B", "manual", "franky", { stufe: "voll_ki" }),
        C: e("C", "manual", "ramona_local", { stufe: "halbautomatik" }),
        D: e("D", "ai", "ai"),
      },
    },
  } as unknown as GameState;
}

describe("Review 22.11. Befund 10 / Runde 2: Voll-KI-Menschenteams im Kauffenster, ohne den Spielstand-Modus zu aendern", () => {
  it("nur manuelle Teams mit transfers=ki, unabhaengig vom Ausloeser; Saison 1 nie", () => {
    expect(ermittleDelegierteTransferTeamIds(stand())).toEqual(["B"]);
    expect(ermittleDelegierteTransferTeamIds(stand("season-1"))).toEqual([]);
  });

  it("die Lesesicht hebt den Modus nur im Speicher: Spielstand, Besitzer und humanControlled bleiben unveraendert", () => {
    const gs = stand();
    const vorher = JSON.stringify(gs);
    expect(getTransferControlSettings(gs, "B")?.controlMode).toBe("ai");
    expect(getTransferControlSettings(gs, "B")?.aiTransferPreviewEnabled).toBe(true);
    expect(getTransferControlSettings(gs, "A")?.controlMode).toBe("manual");
    expect(getTransferControlSettings(gs, "C")?.controlMode).toBe("manual");
    expect(getTransferControlSettings(gs, "D")?.controlMode).toBe("ai");
    expect(JSON.stringify(gs)).toBe(vorher);
    const b = gs.seasonState.teamControlSettings!.B!;
    expect(b.ownerId).toBe("franky");
    expect(b.controlMode).toBe("manual");
    expect(istTransferAnKiDelegiert(gs, "B")).toBe(true);
    expect(istTransferAnKiDelegiert(gs, "C")).toBe(false);
  });

  it("Saison 1: transfers=KI allein macht kein KI-Team (Draft laeuft); erst mit delegiertem Draft", () => {
    const gs = stand("season-1");
    const e = gs.seasonState.teamControlSettings!.B!;
    expect(istTransferAnKiDelegiert(gs, "B")).toBe(true); // voll_ki delegiert auch den Draft
    (e as unknown as { delegation: unknown }).delegation = { stufe: "individuell", bereiche: { transfers: "ki", draft: "selbst" } };
    expect(istTransferAnKiDelegiert(gs, "B")).toBe(false);
    expect(getTransferControlSettings(gs, "B")?.controlMode).toBe("manual");
    (e as unknown as { delegation: unknown }).delegation = { stufe: "individuell", bereiche: { transfers: "ki", draft: "ki" } };
    expect(istTransferAnKiDelegiert(gs, "B")).toBe(true);
  });
});

describe("Chris 01.01.: abgegebene Teams handeln auf dem ganzen Markt selbst", () => {
  it("Kaufgebote, Vormerken, Transferliste: abgegebene Transfers zaehlen wie KI-Klubs, Selbstspieler nicht", () => {
    const gs = stand();
    for (const pruefe of [fuehrtKiTransfers, istKiTeam, steuertKiTeam]) {
      expect(["A", "B", "C", "D"].filter((id) => pruefe(gs, id))).toEqual(["B", "D"]);
    }
  });

  it("Saison 1 nach dem ersten Spieltag: Transfers abgegeben genuegt, auch wenn selbst gedraftet wurde", () => {
    const gs = stand("season-1");
    (gs.seasonState.teamControlSettings!.B as unknown as { delegation: unknown }).delegation = { stufe: "halbautomatik", bereiche: { transfers: "ki" } };
    expect(istKiTeam(gs, "B")).toBe(false);
    (gs.seasonState as unknown as { matchdayResults: unknown[] }).matchdayResults = [{ seasonId: "season-1", matchdayId: "md-1" }];
    expect(istKiTeam(gs, "B")).toBe(true);
  });

  it("nur der Bereich Transfers abgegeben genuegt; was einen Menschen meint, bleibt beim Menschen", () => {
    const gs = stand();
    (gs.seasonState.teamControlSettings!.C as unknown as { delegation: unknown }).delegation = { stufe: "halbautomatik", bereiche: { transfers: "ki" } };
    expect(istKiTeam(gs, "C")).toBe(true);
    expect(istReinerKiKlub(gs, "C")).toBe(false);
    expect(istReinerKiKlub(gs, "B")).toBe(false);
  });
});
