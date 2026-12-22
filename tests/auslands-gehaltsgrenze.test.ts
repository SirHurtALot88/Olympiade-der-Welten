/**
 * EINE GRUNDLAGE FUER DIE GEHALTSGRENZE (22.12.): waehrend der Saison (Angebot, Zusage, Vollzug) gilt fuer Auslandsklubs dieselbe Einnahmenrechnung wie beim
 * Saisonwechsel, mit Stempel `auslandBuchung` also der Sponsor-Topf und nicht die alte freie Formel.
 */
import { describe, expect, it } from "vitest";
import { auslandsPlanEinnahmen, beantworteAuslandsAngebot } from "@/lib/schatten/auslands-angebote";
import { einnahmenVon } from "@/lib/schatten/schatten-kern";
import { GEHALT_ANTEIL_MAX } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

const stamm = SCHATTEN_STAMM.find((s) => s.kontinent === "AUR" && s.ligaStufe === 1)!;
const FORMEL = einnahmenVon(stamm, 1);

/** Ein Klub, dessen Gehaelter mit dem Neuzugang knapp ueber der Formel-Grenze liegen; der Sponsor-Topf der Liga liegt deutlich hoeher. */
function spielstand(mitStempel: boolean) {
  const kader = Array.from({ length: 12 }, (_, i) => `k${i}`);
  const gehaltJe = (GEHALT_ANTEIL_MAX * FORMEL) / 12;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: Array.from({ length: 10 }, (_, i) => `md-${i + 1}`) },
    matchdayState: { matchdayId: "md-4" },
    teams: [{ teamId: "T1", cash: 0 }],
    rosters: Array.from({ length: 14 }, (_, i) => ({ id: `r${i}`, teamId: "T1", playerId: `u${i}`, salary: 2, contractLength: 2 })),
    players: [
      ...Array.from({ length: 14 }, (_, i) => ({ id: `u${i}`, name: `u${i}`, marketValue: 60 })),
      ...kader.map((id) => ({ id, name: id, marketValue: 20 })),
    ],
    schattenWelt: { teams: [{ id: stamm.id, k: "AUR", liga: 1, kasse: 2000, spieler: kader.map((p) => ({ p, g: gehaltJe, e: 5 })) }], topf: { "AUR-1": 4 * FORMEL } },
    seasonState: {
      seasonId: "season-1",
      auslandsAngebote: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      ...(mitStempel ? { auslandBuchung: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } } : {}),
      auslandsAngebotListe: [{ id: "a1", seasonId: "season-1", teamId: "T1", activePlayerId: "r0", playerId: "u0", kaeuferId: stamm.id, betrag: 5, vk: 5, mw: 25, gehaltDort: 2 * gehaltJe, gehaltFest: true, gehaltJetzt: 2, status: "offen", erstelltSpieltag: 3 }],
      matchdayResults: Array.from({ length: 3 }, (_, i) => ({ seasonId: "season-1", matchdayId: `md-${i + 1}`, status: "preview_applied" })),
    },
  } as never as Parameters<typeof beantworteAuslandsAngebot>[0];
}

describe("Auslandsklubs: Gehaltsgrenze waehrend der Saison", () => {
  it("rechnet mit Stempel aus dem Sponsor-Topf: die Zusage gilt, obwohl die alte Formel sie ablehnt", () => {
    const gs = spielstand(true);
    expect(auslandsPlanEinnahmen(gs).get(stamm.id)!).toBeGreaterThan(FORMEL * 1.2);
    const r = beantworteAuslandsAngebot(gs, "a1", "annehmen", "T1");
    expect(r.reason).toBeNull();
    expect(r.angebot?.status).toBe("angenommen");
  });

  it("ohne Stempel bleibt es bei der alten Formel", () => {
    const gs = spielstand(false);
    expect(auslandsPlanEinnahmen(gs).get(stamm.id)).toBeCloseTo(FORMEL, 6);
    const r = beantworteAuslandsAngebot(gs, "a1", "annehmen", "T1");
    expect(r.angebot?.status).toBe("entfallen");
    expect(r.angebot?.grund).toBe("kaeufer_gehalt");
  });
});
