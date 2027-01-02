import { describe, expect, it } from "vitest";

import { aufTransferliste, istSchnaeppchen } from "@/app/foundation/scouting-plan/mappe-filter";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";
import { scoutProfilFeld } from "@/lib/scouting/scout-profil";

const preis = { text: "8 bis 17", klein: null, hover: "", frei: false, sortWert: 8 };
const note = (stufe: number, farbe: string) => ({ stufe, preis: { farbe, text: "" } }) as ScoutPlanSpieler["note"];

describe("Scout-Mappe: Transferliste und Schnäppchen (Chris, 02.01.)", () => {
  it("Transferliste zeigt nur, wen sein Klub abgeben will", () => {
    expect(aufTransferliste({ verein: "Rope Runners", zuZahlen: preis })).toBe(true);
    expect(aufTransferliste({ verein: "Rope Runners", zuZahlen: null })).toBe(false);
    expect(aufTransferliste({ verein: null, zuZahlen: preis })).toBe(false);
  });

  it("Schnäppchen: jetzt zu haben, hilft uns und ist günstig", () => {
    expect(istSchnaeppchen({ verein: "Rope Runners", zuZahlen: preis, note: note(2, "gruen") })).toBe(true);
    expect(istSchnaeppchen({ verein: null, zuZahlen: null, note: note(3, "blau") })).toBe(true);
    expect(istSchnaeppchen({ verein: "Rope Runners", zuZahlen: null, note: note(1, "blau") })).toBe(false);
    expect(istSchnaeppchen({ verein: null, zuZahlen: null, note: note(4, "blau") })).toBe(false);
    expect(istSchnaeppchen({ verein: null, zuZahlen: null, note: note(1, "orange") })).toBe(false);
    expect(istSchnaeppchen({ verein: null, zuZahlen: null, note: null })).toBe(false);
  });

  it("der erste Eindruck folgt einem Kauf, auch wenn die Spielerliste dieselbe bleibt", () => {
    const players = [{ id: "a", name: "A", race: "Human", alignment: "good", className: "Hero", disciplineRatings: {} }];
    const stand = (rosters: unknown[]) => ({ players, rosters, teams: [{ teamId: "T", name: "T" }], disciplines: [], season: { id: "season-1" }, seasonState: {} }) as unknown as GameState;
    const spieler = players[0] as never;
    expect(scoutProfilFeld(stand([]), "T").eindruck(spieler).vereinslos).toBe(true);
    expect(scoutProfilFeld(stand([{ teamId: "T", playerId: "a" }]), "T").eindruck(spieler).vereinslos).toBe(false);
    const gleich = scoutProfilFeld(stand([{ teamId: "T", playerId: "a" }]), "T");
    expect(scoutProfilFeld(stand([{ teamId: "T", playerId: "a" }]), "T")).toBe(gleich);
  });
});
