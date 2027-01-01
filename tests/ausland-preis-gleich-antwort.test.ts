/**
 * AUSLAND_PREIS_GLEICH (28.12.): die KI verlangt vom Auslandsklub für ihren besten Spieler denselben Preis wie von einem Liga-Klub.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import { stempleNormalPreisNeuesSpiel } from "@/lib/resolve/normal-preis";
import { stempleVerkaeuferWichtigkeitNeuesSpiel } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { auslandsHoechstgebot } from "@/lib/schatten/auslands-preis";
import { kiAntwortAufAngebot } from "@/lib/schatten/auslands-angebote";
import type { AuslandsAngebotRecord } from "@/lib/schatten/schatten-typen";

function stand(regel: "alt" | "neu", laufzeit: number) {
  let gs = structuredClone(createSingleplayerGameState()) as GameState;
  gs = { ...gs, scenarioMeta: { ...gs.scenarioMeta, gameMode: "battle" } as GameState["scenarioMeta"], gamePhase: "season_active" };
  gs = stempleVerkaeuferWichtigkeitNeuesSpiel(stempleNormalPreisNeuesSpiel(gs));
  const mw = (id: string) => marktwertFuer(gs, gs.players.find((p) => p.id === id));
  const teamId = gs.rosters[0]!.teamId;
  const beste = gs.rosters.filter((r) => r.teamId === teamId).sort((a, b) => mw(b.playerId) - mw(a.playerId))[0]!;
  const eintrag = { ...beste, contractLength: laufzeit };
  gs = {
    ...gs,
    teams: gs.teams.map((t) => (t.teamId === teamId ? { ...t, cash: 500, humanControlled: false } : t)),
    rosters: gs.rosters.map((r) => (r.id === eintrag.id ? eintrag : r)),
    seasonState: {
      ...gs.seasonState,
      auslandPreisGleich: { seasonId: gs.season.id, wechsel: [{ ab: null, format: regel }] },
      // KLUB_HALTUNG haelt die Besten reicher Klubs ganz fest; hier geht es nur um den Preis.
      klubHaltung: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "alt" }] },
    } as GameState["seasonState"],
  };
  const wert = mw(eintrag.playerId);
  const angebot = (faktor: number) => ({ teamId, playerId: eintrag.playerId, activePlayerId: eintrag.id, mw: wert, betrag: wert * faktor, preisRegel: "neu" }) as AuslandsAngebotRecord;
  const liga = verkaeuferPreis(gs, teamId, eintrag.playerId, null, null, null, false, true);
  if (!liga.ok) throw new Error(liga.grund);
  return { gs, eintrag, angebot, ligaFaktor: liga.richtpreis / wert };
}

describe("Ausland zahlt fuer den besten Spieler den Liga-Preis", () => {
  it("unter dem Liga-Preis: mit Regel abgelehnt, ohne Regel angenommen", () => {
    const neu = stand("neu", 3);
    expect(neu.ligaFaktor).toBeGreaterThan(1.5);
    const gebot = neu.ligaFaktor - 0.05;
    expect(kiAntwortAufAngebot(neu.gs, neu.angebot(gebot), neu.eintrag)).toBe("ablehnen");
    const alt = stand("alt", 3);
    expect(kiAntwortAufAngebot(alt.gs, alt.angebot(gebot), alt.eintrag)).toBe("annehmen");
  });

  it("ab dem Liga-Preis geht er, und bei auslaufendem Vertrag wie bisher auch guenstig", () => {
    const neu = stand("neu", 3);
    expect(kiAntwortAufAngebot(neu.gs, neu.angebot(neu.ligaFaktor + 0.01), neu.eintrag)).toBe("annehmen");
    const letztes = stand("neu", 1);
    expect(kiAntwortAufAngebot(letztes.gs, letztes.angebot(0.7), letztes.eintrag)).toBe("annehmen");
  });
});

describe("Hoechstgebot fuer Stammspieler", () => {
  it("bis 1,6 x nur mit Kennzeichen, sonst wie bisher", () => {
    expect(auslandsHoechstgebot(10, 0, 1, true)).toBeCloseTo(16);
    expect(auslandsHoechstgebot(10, 0, 1)).toBeCloseTo(10);
    expect(auslandsHoechstgebot(10, 1, 1)).toBeCloseTo(12);
    expect(auslandsHoechstgebot(10, 1, 0.5, true)).toBeCloseTo(8);
  });
});
