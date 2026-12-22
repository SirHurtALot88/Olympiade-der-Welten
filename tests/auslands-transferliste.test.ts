/**
 * TRANSFERLISTE UND AUSLAND (22.12.): wer als Mensch listet, bekommt Angebote aus dem Ausland, und der Spielervermittler findet dieselben Klubs.
 */
import { describe, expect, it, vi } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { setzeAufTransferliste } from "@/lib/market/transferliste";
import { stempleAuslandsAngebote } from "@/lib/resolve/auslands-angebote";
import { stempleSchattenWelt } from "@/lib/resolve/schatten-welt";
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { erzeugeAuslandsAngebote, sucheAuslandsKaeufer, verkaufeUeberVermittlerInsAusland } from "@/lib/schatten/auslands-angebote";
import { AUSLAND_LISTE_ABSCHRECKEN, AUSLAND_LISTE_MITGEHEN, gebotAufListe } from "@/lib/schatten/auslands-transferliste";
import { legeSchattenWeltBeiStart } from "@/lib/schatten/schatten-spielstand";

vi.mock("@/lib/market/transfer-window-policy", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isTransferSellPhaseOpen: () => true,
}));

/** Neuer Spielstand mit Welt im Ausland, ein gebuchter Spieltag (kein Wellen-Spieltag), ein Team in Menschenhand. */
function stand(): { gs: GameState; teamId: string; rosterId: string; playerId: string } {
  let gs = structuredClone(createSingleplayerGameState()) as GameState;
  gs = { ...gs, scenarioMeta: { ...gs.scenarioMeta, gameMode: "battle" } as GameState["scenarioMeta"], gamePhase: "season_active" };
  gs = stempleTransferlisteRegel(stempleVerhandlungRegel(stempleTransferMitte(stempleAuslandsAngebote(stempleSchattenWelt(gs)))));
  gs = legeSchattenWeltBeiStart(gs);
  gs = { ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: gs.season.id, matchdayId: gs.season.matchdayIds[0]! }] as never } };
  const eintrag = gs.rosters[0]!;
  const bisher = gs.seasonState.teamControlSettings ?? {};
  gs = { ...gs, seasonState: { ...gs.seasonState, teamControlSettings: { ...bisher, [eintrag.teamId]: { ...bisher[eintrag.teamId], teamId: eintrag.teamId, controlMode: "manual" } } } as GameState["seasonState"] };
  return { gs, teamId: eintrag.teamId, rosterId: eintrag.id, playerId: eintrag.playerId };
}

describe("gebotAufListe", () => {
  it("ohne Preis die eigene Schaetzung, niedrig wird genommen, zu hoch schreckt ab", () => {
    expect(gebotAufListe(20, null)).toBe(20);
    expect(gebotAufListe(20, 8)).toBe(8);
    expect(gebotAufListe(20, 20 * AUSLAND_LISTE_MITGEHEN)).toBeCloseTo(23);
    expect(gebotAufListe(20, 27)).toBe(20);
    expect(gebotAufListe(20, 20 * AUSLAND_LISTE_ABSCHRECKEN + 0.1)).toBeNull();
  });
});

describe("Auslandsklubs und Transferliste", () => {
  it("ohne Liste gibt es an diesem Spieltag nichts, mit Liste ein Angebot zum (niedrigen) Wunschpreis", () => {
    const s = stand();
    expect(erzeugeAuslandsAngebote(s.gs).neu).toHaveLength(0);
    const gelistet = setzeAufTransferliste(s.gs, { teamId: s.teamId, activePlayerId: s.rosterId, quelle: "mensch", wunschpreis: 1 });
    if (!gelistet.ok) throw new Error(gelistet.grund);
    const welle = erzeugeAuslandsAngebote(gelistet.gameState);
    expect(welle.neu).toHaveLength(1);
    expect(welle.neu[0]).toMatchObject({ playerId: s.playerId, teamId: s.teamId, betrag: 1, status: "offen", verkaufsweg: { art: "transferliste", wunschpreis: 1 } });
    // Einmal je Spieler und Saison.
    expect(erzeugeAuslandsAngebote(welle.gameState).neu).toHaveLength(0);
  });

  it("ein viel zu hoher Wunschpreis bringt kein Angebot", () => {
    const s = stand();
    const gelistet = setzeAufTransferliste(s.gs, { teamId: s.teamId, activePlayerId: s.rosterId, quelle: "mensch", wunschpreis: 100000 });
    if (!gelistet.ok) throw new Error(gelistet.grund);
    expect(erzeugeAuslandsAngebote(gelistet.gameState).neu).toHaveLength(0);
  });

  it("der Spielervermittler findet Auslandsklubs in seiner Spanne", () => {
    const s = stand();
    const treffer = sucheAuslandsKaeufer(s.gs, [{ playerId: s.playerId, preisMin: 1, preisMax: 2 }]).get(s.playerId) ?? [];
    expect(treffer.length).toBeGreaterThan(0);
    for (const k of treffer) {
      expect(k.preis).toBeLessThanOrEqual(2);
      expect(k.preis).toBeGreaterThanOrEqual(1);
      expect(k.name.length).toBeGreaterThan(0);
    }
  });

  it("der Vermittler verkauft wirklich ins Ausland: Spieler weg, Erloes gebucht, Klub hat ihn", () => {
    const s = stand();
    const klub = sucheAuslandsKaeufer(s.gs, [{ playerId: s.playerId, preisMin: 1, preisMax: 2 }]).get(s.playerId)![0]!;
    let gespeichert: GameState | null = null;
    const persistence = {
      getSaveById: () => ({ saveId: "s", status: "active", gameState: gespeichert ?? s.gs }),
      saveSingleplayerState: (_id: string, gs: GameState) => {
        gespeichert = gs;
        return { saveId: "s", status: "active", gameState: gs };
      },
    };
    const ergebnis = verkaufeUeberVermittlerInsAusland({ saveId: "s", persistence: persistence as never, teamId: s.teamId, activePlayerId: s.rosterId, klubId: klub.klubId, preis: klub.preis });
    expect(ergebnis).not.toBeNull();
    const nach = gespeichert as unknown as GameState;
    expect(nach.rosters.some((r) => r.id === s.rosterId)).toBe(false);
    const dort = nach.schattenWelt!.teams.find((t) => t.id === klub.klubId)!;
    expect(dort.spieler.some((v) => v.p === s.playerId)).toBe(true);
    const kasse = (gs: GameState) => gs.teams.find((t) => t.teamId === s.teamId)!.cash;
    expect(kasse(nach) - kasse(s.gs)).toBeCloseTo(ergebnis!.erloes, 1);
    expect(nach.seasonState.auslandsAngebotListe?.at(-1)).toMatchObject({ status: "vollzogen", verkaufsweg: { art: "vermittler" } });
  });
});
