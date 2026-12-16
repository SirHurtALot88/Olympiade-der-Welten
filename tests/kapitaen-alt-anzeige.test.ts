import { describe, expect, it } from "vitest";

import { kapitaenAltFormel } from "@/lib/morale/kapitaens-binde";
import { setTeamCaptain } from "@/lib/morale/team-captain-service";

import { kapitaensStand } from "./kapitaens-hilfe";

describe("Reiter Kapitän im alten Modus zeigt den Saison-Kapitän", () => {
  it("nennt den gespeicherten Kapitän und den Vize, obwohl das Profil noch nicht gilt", () => {
    let g = kapitaensStand({ regel: "alt" });
    g = setTeamCaptain(g, "T-H1", "p-devlish");
    g = setTeamCaptain(g, "T-H1", "p-flimmera", { rolle: "vize" });
    const alt = kapitaenAltFormel(g, "T-H1");
    expect(alt?.kapitaen.name).toBe("Devlish");
    expect(alt?.vorschlag).toBe(false);
    expect(alt?.vize?.name).toBe("Flimmera");
  });

  it("zeigt ohne gespeicherten Kapitän den Vorschlag statt nichts", () => {
    const g = kapitaensStand({ regel: "alt" });
    const alt = kapitaenAltFormel(g, "T-H1");
    expect(alt).not.toBeNull();
    expect(alt?.vorschlag).toBe(true);
  });

  it("liefert nichts für ein Team ohne Kader", () => {
    const g = kapitaensStand({ regel: "alt" });
    expect(kapitaenAltFormel(g, "T-GIBT-ES-NICHT")).toBeNull();
  });

  it("ändert im alten Modus nichts an der Profil-Anzeige (kapitaensBindeFuer bleibt null)", async () => {
    const { kapitaensBindeFuer } = await import("@/lib/morale/kapitaens-binde");
    const g = setTeamCaptain(kapitaensStand({ regel: "alt" }), "T-H1", "p-devlish");
    expect(kapitaensBindeFuer(g, "T-H1")).toBeNull();
  });
});
