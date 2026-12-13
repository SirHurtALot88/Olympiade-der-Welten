import { describe, expect, it } from "vitest";
import { dauerWirksam, tdmSerieFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { wertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";

/** `format`: Stempel `tdmFormat` (13.12.); die Serie-Texte dieser Datei gelten im Format "alt" (Best of 3 / Einzelgefecht), "neu" ist das Respawn-Format. */
function save(regel: "alt" | "neu" | "neu2", format: "alt" | "neu" = "alt") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1" },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      dauerRegel: { seasonId: "season-1", regel },
      kampfRegel: { seasonId: "season-1", regel: "neu" },
      tdmFormat: { seasonId: "season-1", wechsel: [{ ab: null, format }] },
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

  it("Format Respawn: Ausschaltungen, unabhaengig von der Dauer-Regel", () => {
    for (const regel of ["alt", "neu", "neu2"] as const) {
      const gs = save(regel, "neu");
      expect(tdmSerieFuer(gs, "tdm", "matchday-1")).toBe("respawn");
      const t = wertungsModusAnzeige("tdm", "team", 4, tdmSerieFuer(gs, "tdm", "matchday-1"))!.erklaerung;
      expect(t).toContain("Ausschaltungen in 4:00");
      expect(t).not.toMatch(/Serie/);
      const remis = wertungsModusAnzeige("tdm", "team", 4, "respawn")!.remis;
      expect(remis).toContain("nächste Ausschaltung");
      expect(remis).not.toContain("Gleiche Summe = Unentschieden");
    }
  });

  it("ohne Angabe bleibt der Text der Tabelle; andere Disziplinen unberuehrt", () => {
    expect(wertungsModusAnzeige("tdm", "team", 4)!.erklaerung).toContain("Serie");
    expect(tdmSerieFuer(save("neu2"), "basketball", "matchday-1")).toBeUndefined();
    expect(wertungsModusAnzeige("basketball", "team", 4, false)!.erklaerung).toContain("Punkte");
  });
});
