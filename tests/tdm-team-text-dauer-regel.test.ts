import { describe, expect, it } from "vitest";
import { dauerWirksam, tdmSerieFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { wertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";

function save(regel: "alt" | "neu" | "neu2") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1" },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      dauerRegel: { seasonId: "season-1", regel },
      kampfRegel: { seasonId: "season-1", regel: "neu" },
    },
  } as never;
}

/** Der Text, den die Seiten zeigen: dieselbe Abfrage wie die Buchung (`dauerWirksam`). */
function teamText(regel: "alt" | "neu" | "neu2") {
  const gs = save(regel);
  return wertungsModusAnzeige("tdm", "team", 4, tdmSerieFuer(gs, "tdm", "matchday-1"))!.erklaerung;
}

describe("TDM-Team-Text folgt der Dauer-Regel des Spieltags", () => {
  it("alt und neu: Einzelgefecht, keine Serie", () => {
    for (const regel of ["alt", "neu"] as const) {
      expect(dauerWirksam(save(regel), "tdm", "matchday-1")).toBe(false);
      const t = teamText(regel);
      expect(t).toContain("Ausgang des Gefechts");
      expect(t).not.toMatch(/Serie|Gefechte/);
    }
  });

  it("neu2: Serien-Text, wie bisher", () => {
    expect(dauerWirksam(save("neu2"), "tdm", "matchday-1")).toBe(true);
    expect(teamText("neu2")).toContain("gewonnene Gefechte (Serie aus mindestens drei Gefechten");
  });

  it("ohne Angabe bleibt der Text der Tabelle; andere Disziplinen unberuehrt", () => {
    expect(wertungsModusAnzeige("tdm", "team", 4)!.erklaerung).toContain("Serie");
    expect(tdmSerieFuer(save("neu2"), "basketball", "matchday-1")).toBeUndefined();
    expect(wertungsModusAnzeige("basketball", "team", 4, false)!.erklaerung).toContain("Punkte");
  });
});
