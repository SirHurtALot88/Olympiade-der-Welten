/**
 * ERST_VERLAENGERN (28.12.): einen auslaufenden Leistungsträger gibt die KI nicht unter Marktwert ans Ausland, solange sie ihm nicht abgesagt hat.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { stempleVertragsMitteNeuesSpiel } from "@/lib/resolve/vertrags-mitte";
import { kiAntwortAufAngebot } from "@/lib/schatten/auslands-angebote";
import type { AuslandsAngebotRecord } from "@/lib/schatten/schatten-typen";

function stand(opts: { regel?: "alt" | "neu"; cash?: number; abgesagt?: boolean; fragen?: boolean } = {}) {
  let gs = structuredClone(createSingleplayerGameState()) as GameState;
  gs = { ...gs, scenarioMeta: { ...gs.scenarioMeta, gameMode: "battle" } as GameState["scenarioMeta"], gamePhase: "season_active" };
  gs = stempleVertragsMitteNeuesSpiel(gs);
  const mw = (id: string) => marktwertFuer(gs, gs.players.find((p) => p.id === id));
  const teamId = gs.rosters[0]!.teamId;
  const beste = gs.rosters.filter((r) => r.teamId === teamId).sort((a, b) => mw(b.playerId) - mw(a.playerId))[0]!;
  const eintrag = { ...beste, contractLength: 1 };
  gs = {
    ...gs,
    teams: gs.teams.map((t) => (t.teamId === teamId ? { ...t, cash: opts.cash ?? 500, humanControlled: false } : t)),
    rosters: gs.rosters.map((r) => (r.id === eintrag.id ? eintrag : r)),
    seasonState: {
      ...gs.seasonState,
      ...(opts.fragen ? { verlaengernVorVerkauf: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
      erstVerlaengern: { seasonId: gs.season.id, wechsel: [{ ab: null, format: opts.regel ?? "neu" }] },
      ...(opts.abgesagt
        ? { vertragsMitteAbgabe: { seasonId: gs.season.id, liste: [{ teamId, playerId: eintrag.playerId, rang: 1, grund: "heuristic", willVerlaengern: false, neuesGehalt: null }] } }
        : {}),
    } as GameState["seasonState"],
  };
  const wert = mw(eintrag.playerId);
  const angebot = (faktor: number) => ({ teamId, playerId: eintrag.playerId, activePlayerId: eintrag.id, mw: wert, betrag: wert * faktor, preisRegel: "neu" }) as AuslandsAngebotRecord;
  return { gs, eintrag, angebot };
}

const antwort = (s: ReturnType<typeof stand>, faktor: number) => kiAntwortAufAngebot(s.gs, s.angebot(faktor), s.eintrag);

describe("erst fragen, dann verkaufen", () => {
  it("unter Marktwert abgelehnt, ab Marktwert angenommen", () => {
    expect(antwort(stand(), 0.7)).toBe("ablehnen");
    expect(antwort(stand(), 1.01)).toBe("annehmen");
  });

  it("nach einer Absage, bei Kasse im Minus und mit Rueckweg wie bisher", () => {
    expect(antwort(stand({ abgesagt: true }), 0.7)).toBe("annehmen");
    // Verlaengerung nicht bezahlbar (Kasse reicht nicht): auch unter Marktwert.
    expect(antwort(stand({ cash: 1 }), 0.7)).toBe("annehmen");
    expect(antwort(stand({ cash: -1 }), 0.7)).toBe("annehmen");
    expect(antwort(stand({ regel: "alt" }), 0.7)).toBe("annehmen");
  });
});

describe("verlaengern vor verkauf (neue Spiele)", () => {
  it("haelt er ihn, lehnt er auch ueber Marktwert ab; die alte Regel nimmt an", () => {
    expect(antwort(stand({ fragen: true }), 1.2)).toBe("ablehnen");
    expect(antwort(stand(), 1.2)).toBe("annehmen");
  });

  it("nach Nein oder ohne Geld wird verkauft, aber nicht unter der Untergrenze", () => {
    for (const s of [stand({ fragen: true, abgesagt: true }), stand({ fragen: true, cash: 1 }), stand({ fragen: true, cash: -1 })]) {
      expect(antwort(s, 1.01)).toBe("annehmen");
      expect(antwort(s, 0.3)).toBe("ablehnen");
    }
  });
});
