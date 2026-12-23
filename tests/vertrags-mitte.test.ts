/**
 * VERTRAGS-MITTE: Fristen, Merker, Transferliste (`lib/contracts/vertrags-mitte.ts`, `lib/market/ki-markt-liste.ts`, `docs/regeln/vertrags-mitte.md`).
 */
import { describe, expect, it } from "vitest";

import { entscheidungsSpieltag, istErgaenzung, klubHaeltIhn, pruefSpieltagBisMitte, sprengtGehaltsbudget, UEBER_GEHALTSBUDGET, verkaufVereinbart, vertragsMitteFristenGelten } from "@/lib/contracts/vertrags-mitte";
import { abgabeMerker, mitAbgabeMerker, ohneAbgabeMerker, type AbgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import { waehleStaffelLaufzeit } from "@/lib/contracts/laufzeit-plan";
import { bandInReichweite } from "@/lib/contracts/laufzeit-plan-spielstand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { kiMarktListeAbschluss } from "@/lib/market/ki-markt-liste";
import { alleTransferlisten, steuertKiTeam } from "@/lib/market/transferliste";
import { stempleKiMarktListeNeuesSpiel } from "@/lib/resolve/ki-markt-liste";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { stempleVertragsMitteNeuesSpiel } from "@/lib/resolve/vertrags-mitte";

const merker = (mehr: Partial<AbgabeMerker> = {}): AbgabeMerker => ({
  teamId: "A-A",
  playerId: "p1",
  rang: 1,
  grund: "heuristic",
  willVerlaengern: false,
  neuesGehalt: 3,
  ...mehr,
});

describe("Fristen bei 20 Spieltagen", () => {
  it("entschieden wird zur Saisonmitte", () => {
    expect(entscheidungsSpieltag(20)).toBe(10);
    expect(entscheidungsSpieltag(3)).toBe(2);
  });

  it("die sechs Wertvollsten an Spieltag 4 bis 6, alle anderen an 7 bis 9", () => {
    const sterne = [1, 2, 3, 4, 5, 6].map((rang) => pruefSpieltagBisMitte(rang, 16, 20));
    expect(sterne).toEqual([4, 4, 5, 5, 6, 6]);
    const rest = Array.from({ length: 10 }, (_, i) => pruefSpieltagBisMitte(7 + i, 16, 20));
    expect(Math.min(...rest)).toBe(7);
    expect(Math.max(...rest)).toBe(9);
  });

  it("auch bei kurzer Saison nie nach der Mitte", () => {
    for (const rang of [1, 6, 7, 16]) expect(pruefSpieltagBisMitte(rang, 16, 4)).toBeLessThanOrEqual(entscheidungsSpieltag(4));
  });
});

describe("Laufzeit bei enger Kasse", () => {
  const stand = stempleVertragsMitteNeuesSpiel({
    ...createFreshSeasonOneGameState(),
    gamePhase: "season_active",
  });
  const laeuft = { ...stand, seasonState: { ...stand.seasonState, matchdayResults: [{ seasonId: stand.season.id, matchdayId: stand.season.matchdayIds![0] }] } } as GameState;
  const band = { rolle: "traeger", min: 5, ziel: 5, max: 5 } as const;

  it("staffelt zwischen der hoechsten erlaubten Laenge und einer Saison weniger", () => {
    const eng = bandInReichweite(laeuft, band, [1, 2, 3]);
    expect(eng).toMatchObject({ min: 2, ziel: 3, max: 3 });
    expect(waehleStaffelLaufzeit(eng, new Map(), [1, 2, 3])).toBe(3);
    expect(waehleStaffelLaufzeit(eng, new Map([[3, 4], [2, 1]]), [1, 2, 3])).toBe(2);
  });

  it("aendert nichts, wenn die Spanne erreichbar ist", () => {
    expect(bandInReichweite(laeuft, band, [1, 2, 3, 4, 5])).toBe(band);
  });
});

describe("Ergaenzungsspieler und Gehaltsbudget", () => {
  const stand = createFreshSeasonOneGameState();

  it("ab Kaderplatz 10 angeboten statt verlaengert", () => {
    expect(istErgaenzung(stand, "A-A", "unbekannt", 9)).toBe(false);
    expect(istErgaenzung(stand, "A-A", "unbekannt", 10)).toBe(true);
  });

  it("ueber dem Budget haelt der Klub nur die Leistungstraeger zurueck", () => {
    expect(klubHaeltIhn(stand, merker({ grund: UEBER_GEHALTSBUDGET, willVerlaengern: true, rang: 6 }))).toBe(true);
    expect(klubHaeltIhn(stand, merker({ grund: UEBER_GEHALTSBUDGET, willVerlaengern: true, rang: 7 }))).toBe(false);
  });

  it("gleiches oder niedrigeres Gehalt geht immer", () => {
    expect(sprengtGehaltsbudget(stand, "A-A", 5, 5)).toBe(false);
    expect(sprengtGehaltsbudget(stand, "A-A", 5, 4)).toBe(false);
  });
});

describe("Laufendes Spiel", () => {
  const stand = createFreshSeasonOneGameState();
  const ids = stand.season.matchdayIds!;
  const mitStempel = (ab: string) => ({ ...stand, seasonState: { ...stand.seasonState, vertragsMitte: { seasonId: stand.season.id, wechsel: [{ ab: null, format: "alt" }, { ab, format: "neu" }] } } }) as GameState;

  it("nach der Saisonmitte dazugenommen: diese Saison wie bisher", () => {
    const mitte = entscheidungsSpieltag(ids.length);
    expect(vertragsMitteFristenGelten(mitStempel(ids[0]!))).toBe(true);
    expect(vertragsMitteFristenGelten(mitStempel(ids[mitte]!))).toBe(false);
  });

  it("vereinbarte Abgaenge werden nicht mehr verlaengert", () => {
    const zusage = { ...stand, seasonState: { ...stand.seasonState, verkaufVormerkungen: [{ playerId: "p1" }] } } as unknown as GameState;
    expect(verkaufVereinbart(zusage, "p1")).toBe(true);
    expect(verkaufVereinbart(zusage, "p2")).toBe(false);
  });
});

describe("Merker", () => {
  const stand = { season: { id: "season-2" }, rosters: [], seasonState: {} } as unknown as GameState;

  it("je Spieler ein Eintrag, nur in der laufenden Saison", () => {
    const eins = mitAbgabeMerker(mitAbgabeMerker(stand, merker()), merker({ grund: "bad_value" }));
    expect(abgabeMerker(eins)).toEqual([merker({ grund: "bad_value" })]);
    expect(abgabeMerker({ ...eins, season: { id: "season-3" } } as unknown as GameState)).toEqual([]);
    expect(abgabeMerker(ohneAbgabeMerker(eins, "A-A", "p1"))).toEqual([]);
    expect(ohneAbgabeMerker(eins, "A-A", "anderer")).toBe(eins);
  });

  it("wen der Klub nicht will, haelt er auch nicht", () => {
    expect(klubHaeltIhn(stand, merker())).toBe(false);
    expect(klubHaeltIhn(stand, merker({ grund: "cash_gate", willVerlaengern: false }))).toBe(false);
  });
});

describe("Transferliste", () => {
  function welt() {
    const basis = createFreshSeasonOneGameState();
    const vergeben = new Set(basis.rosters.map((r) => r.playerId));
    const kiTeam = basis.teams.find((t) => steuertKiTeam(basis, t.teamId))!.teamId;
    const rosters = basis.players
      .filter((p) => !vergeben.has(p.id) && p.marketValue >= 10)
      .slice(0, 14)
      .sort((a, b) => b.marketValue - a.marketValue)
      .map((p, i) => ({ id: `r${i}`, teamId: kiTeam, playerId: p.id, contractLength: 1, salary: 2, upkeep: 2 }));
    const gs = stempleKiMarktListeNeuesSpiel(
      stempleTransferlisteRegel(stempleVerhandlungRegel({ ...basis, rosters: [...basis.rosters.filter((r) => r.teamId !== kiTeam), ...rosters] } as GameState)),
    );
    return { gs, kiTeam, stern: rosters[0]!.playerId };
  }

  it("wen der Klub nicht verlaengert, der steht drauf, auch als Bester", () => {
    const { gs, kiTeam, stern } = welt();
    const neu = stempleVertragsMitteNeuesSpiel(gs);
    const mit = mitAbgabeMerker(neu, merker({ teamId: kiTeam, playerId: stern }));
    const eintrag = alleTransferlisten(kiMarktListeAbschluss(mit)).find((e) => e.playerId === stern);
    expect(eintrag).toMatchObject({ teamId: kiTeam, grund: "letztes-jahr", drang: 0.7 });
    expect(alleTransferlisten(kiMarktListeAbschluss(neu)).some((e) => e.playerId === stern)).toBe(false);
  });

  it("ohne Stempel zaehlt der Merker nicht", () => {
    const { gs, kiTeam, stern } = welt();
    const mit = mitAbgabeMerker(gs, merker({ teamId: kiTeam, playerId: stern }));
    expect(alleTransferlisten(kiMarktListeAbschluss(mit)).some((e) => e.playerId === stern)).toBe(false);
  });
});
