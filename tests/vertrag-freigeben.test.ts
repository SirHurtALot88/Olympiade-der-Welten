import { describe, expect, it } from "vitest";

import { darfFreigegebenWerden, freigabeMoralPunkte, gibSpielerFrei, istFreigegeben, nimmFreigabeZurueck } from "@/lib/contracts/vertrag-freigeben";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { legeAuslandVorvertragAn } from "@/lib/market/vorvertrag-lesen";
import { stempleVerlaengerungPlanNeuesSpiel } from "@/lib/resolve/verlaengerung-plan";
import { stempleVorvertragNeuesSpiel } from "@/lib/resolve/vorvertrag";

const spieler = (id: string, mw: number, traits: string[] = []) => ({ id, name: id, marketValue: mw, traitsPositive: traits, traitsNegative: [] }) as unknown as Player;
const eintrag = (playerId: string, contractLength = 1) => ({ id: `r-${playerId}`, teamId: "A", playerId, contractLength, salary: 5 }) as unknown as RosterEntry;

function stand(players: Player[], rosters: RosterEntry[], neu = true): GameState {
  const basis = {
    season: { id: "season-1", name: "S1", matchdayIds: ["m1", "m2"] },
    matchdayState: { matchdayId: "m1" },
    gamePhase: "season_active",
    players,
    rosters,
    teams: [],
    seasonState: { matchdayResults: [] },
  } as unknown as GameState;
  return neu ? stempleVerlaengerungPlanNeuesSpiel(basis) : basis;
}

const kader = () => {
  const players = Array.from({ length: 12 }, (_, i) => spieler(`p${i}`, 100 - i * 5));
  return { players, rosters: players.map((p) => eintrag(p.id)) };
};

describe("Spieler freigeben (Chris 22.12.)", () => {
  it("nur im letzten Jahr, nur neue Spiele; der Stand merkt sich Saison und Team", () => {
    const { players, rosters } = kader();
    expect(gibSpielerFrei(stand(players, rosters, false), { teamId: "A", playerId: "p0", von: "mensch", spieltag: 1 })).toMatchObject({ ok: false, grund: "regel_aus" });
    const lang = stand(players, [eintrag("p0", 3)]);
    expect(gibSpielerFrei(lang, { teamId: "A", playerId: "p0", von: "mensch", spieltag: 1 })).toMatchObject({ ok: false, grund: "nicht_letztes_jahr" });
    const ergebnis = gibSpielerFrei(stand(players, rosters), { teamId: "A", playerId: "p0", von: "mensch", spieltag: 1 });
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    const e = ergebnis.gameState.rosters.find((r) => r.playerId === "p0")!;
    expect(istFreigegeben(ergebnis.gameState, e)).toBe(true);
    expect(darfFreigegebenWerden(ergebnis.gameState, e)).toBe(false);
    expect(istFreigegeben({ ...ergebnis.gameState, season: { ...ergebnis.gameState.season, id: "season-2" } }, e)).toBe(false);
  });

  it("Moral: Traeger deutlich, Ergaenzungsspieler kaum, Charakter zaehlt; zuruecknehmen laesst die Haelfte", () => {
    const { players, rosters } = kader();
    const frei = (id: string, liste: Player[] = players) => {
      const r = gibSpielerFrei(stand(liste, rosters), { teamId: "A", playerId: id, von: "mensch", spieltag: 1 });
      if (!r.ok) throw new Error(r.grund);
      return r.gameState;
    };
    const punkte = (gs: GameState, id: string) => freigabeMoralPunkte(gs, gs.rosters.find((r) => r.playerId === id)!, gs.players.find((p) => p.id === id)!);
    expect(punkte(frei("p0"), "p0")).toBe(-14);
    expect(punkte(frei("p11"), "p11")).toBe(-2);
    const soeldner = players.map((p) => (p.id === "p0" ? spieler("p0", 100, ["mercenary"]) : p));
    expect(punkte(frei("p0", soeldner), "p0")).toBe(-7);

    const zurueck = nimmFreigabeZurueck(frei("p0"), { teamId: "A", playerId: "p0" });
    expect(zurueck.ok).toBe(true);
    if (!zurueck.ok) return;
    expect(punkte(zurueck.gameState, "p0")).toBe(-7);
    expect(istFreigegeben(zurueck.gameState, zurueck.gameState.rosters[0])).toBe(false);
  });

  it("wer schon woanders unterschrieben hat, laesst sich nicht zurueckholen", () => {
    const { players, rosters } = kader();
    const r = gibSpielerFrei(stand(players, rosters), { teamId: "A", playerId: "p0", von: "ki", spieltag: 1 });
    if (!r.ok) throw new Error(r.grund);
    const gs = { ...r.gameState, seasonState: { ...r.gameState.seasonState, vorvertraege: [{ seasonId: "season-1", playerId: "p0", status: "zugesagt" }] } } as unknown as GameState;
    expect(nimmFreigabeZurueck(gs, { teamId: "A", playerId: "p0" })).toMatchObject({ ok: false, grund: "schon_unterschrieben" });
  });

  it("ist nur eine Information: vor der Saisonmitte darf ihn trotzdem niemand ansprechen", () => {
    const { players, rosters } = kader();
    const bei = (gespielt: number) => {
      const basis = stand(players, rosters);
      const ids = Array.from({ length: 20 }, (_, i) => `m${i + 1}`);
      const gs = stempleVorvertragNeuesSpiel({
        ...basis,
        season: { ...basis.season, matchdayIds: ids },
        matchdayState: { ...basis.matchdayState, matchdayId: ids[gespielt]! },
        seasonState: { ...basis.seasonState, matchdayResults: ids.slice(0, gespielt).map((matchdayId) => ({ seasonId: "season-1", matchdayId, status: "preview_applied" })) },
      } as unknown as GameState);
      const r = gibSpielerFrei(gs, { teamId: "A", playerId: "p0", von: "mensch", spieltag: gespielt });
      if (!r.ok) throw new Error(r.grund);
      return r.gameState;
    };
    const angebot = { klubId: "X", klubName: "X", playerId: "p0", mw: 10, gehalt: 8, laufzeit: 2 };
    const frueh = bei(9);
    expect(legeAuslandVorvertragAn(frueh, angebot)).toBe(frueh);
    expect(legeAuslandVorvertragAn(bei(10), angebot).seasonState.vorvertraege).toHaveLength(1);
  });
});

