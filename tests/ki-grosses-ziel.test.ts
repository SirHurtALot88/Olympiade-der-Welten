/** DAS GROSSE ZIEL (29.12., `docs/regeln/ki-grosses-ziel.md`): ein KI-Klub mit Geld bündelt es auf einen starken Spieler, am frischen Spiel geprüft. */
import { describe, expect, it } from "vitest";

import { darfSparen, grossesZielFuer, merkeSparziele, sparzielLaeuft } from "@/lib/ai/ki-grosses-ziel";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { achsWerte, ACHSEN } from "@/lib/ai/klub-philosophie";
import { berechneKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import { umschichtKandidat } from "@/lib/ai/ki-grosses-ziel-umschichten";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";

const stempel = (format: "alt" | "neu") => ({ seasonId: "season-1", wechsel: [{ ab: null, format }] });

/** Frisches Spiel; jeder der ersten sechs KI-Klubs bekommt 13 Spieler, der erste die schwächsten und viel Geld. */
function stand(format: "alt" | "neu", geld = 500): { gs: GameState; teamId: string } {
  const basis = createFreshSeasonOneGameState();
  const teams = basis.teams.filter((t) => istKiTeam(basis, t.teamId)).slice(0, 6);
  const spieler = [...basis.players].filter((p) => p.marketValue > 0).sort((a, b) => a.marketValue - b.marketValue || (a.id < b.id ? -1 : 1));
  const rosters = teams.flatMap((t, ti) =>
    spieler.slice(ti * 13, ti * 13 + 13).map((p) => ({ id: `r-${p.id}`, teamId: t.teamId, playerId: p.id, contractLength: 3, salary: 0.5, currentValue: p.marketValue })),
  );
  const teamId = teams[0]!.teamId;
  const gs = {
    ...basis,
    rosters,
    seasonState: { ...basis.seasonState, kiGrossesZiel: stempel(format), verhandlungRegel: stempel("neu"), kaeuferGebot: stempel("neu") },
    teams: basis.teams.map((t) => (t.teamId === teamId ? { ...t, cash: geld } : t)),
  } as unknown as GameState;
  return { gs, teamId };
}

const gesamtwert = (gs: GameState, playerId: string) => {
  const w = achsWerte(gs.players.find((p) => p.id === playerId));
  return ACHSEN.reduce((s, a) => s + w[a], 0);
};

describe("Das große Ziel", () => {
  it("Regel alt: kein großes Ziel", () => {
    const { gs, teamId } = stand("alt");
    expect(grossesZielFuer(gs, teamId)).toBeNull();
  });

  it("Regel neu: mit Geld ist es tragbar, ohne Geld bleibt nur das Sparziel", () => {
    const reich = stand("neu");
    expect(grossesZielFuer(reich.gs, reich.teamId)?.tragbar).toBeGreaterThan(0);
    const arm = stand("neu", -500);
    expect(grossesZielFuer(arm.gs, arm.teamId)!.tragbar).toBeLessThanOrEqual(0);
  });

  it("Grundbedarf geht vor: unter dem Mindestkader kein großes Ziel", () => {
    const { gs, teamId } = stand("neu");
    let behalten = 3;
    const klein = { ...gs, rosters: gs.rosters.filter((r) => r.teamId !== teamId || behalten-- > 0) };
    expect(grossesZielFuer(klein, teamId)).toBeNull();
  });

  it("ein großer Einkauf je Fenster: ein offenes Angebot für einen Spitzenspieler zählt", () => {
    const { gs, teamId } = stand("neu");
    const ziel = grossesZielFuer(gs, teamId)!;
    const bester = [...gs.players].sort((a, b) => ziel.staerke(achsWerte(b)) - ziel.staerke(achsWerte(a)))[0]!;
    const mit = {
      ...gs,
      seasonState: { ...gs.seasonState, angebote: [{ seasonId: "season-1", kaeuferTeamId: teamId, playerId: bester.id, status: "offen" }] },
    } as unknown as GameState;
    expect(grossesZielFuer(mit, teamId)!.erledigt).toBe(true);
  });

  it("er bietet für einen mindestens so starken Spieler wie vorher", () => {
    const groesstes = (format: "alt" | "neu") => {
      const { gs, teamId } = stand(format);
      const gebote = berechneKaeuferGebote(gs, { teamIds: [teamId] }).gebote;
      return { gs, werte: gebote.map((g) => gesamtwert(gs, g.playerId)), gebote };
    };
    const alt = groesstes("alt");
    const neu = groesstes("neu");
    expect(neu.gebote.length).toBeGreaterThan(0);
    expect(Math.max(...neu.werte)).toBeGreaterThanOrEqual(Math.max(0, ...alt.werte));
  });

  it("Sparziel läuft höchstens zwei Saisons, dann ist eine Saison Pause", () => {
    const { gs, teamId } = stand("neu");
    const inSaison = (n: number, g: GameState) => ({ ...g, season: { ...g.season, id: `season-${n}` } }) as GameState;
    const begonnen = merkeSparziele(inSaison(2, gs), new Set([teamId]));
    expect(begonnen.seasonState.kiSparziel?.[teamId]).toEqual({ seit: 2 });
    expect(sparzielLaeuft(inSaison(3, begonnen), teamId)).toBe(true);
    expect(sparzielLaeuft(inSaison(4, begonnen), teamId)).toBe(false);
    expect(darfSparen(inSaison(4, begonnen), teamId)).toBe(false);
    const bereinigt = merkeSparziele(inSaison(5, begonnen), new Set());
    expect(bereinigt.seasonState.kiSparziel?.[teamId]).toBeUndefined();
    expect(sparzielLaeuft(inSaison(3, stand("alt").gs), teamId)).toBe(false);
  });

  it("Umschichten: nicht unter Regel alt und nur einmal je Saison", () => {
    expect(umschichtKandidat(stand("alt").gs, stand("alt").teamId)).toBeNull();
    const { gs, teamId } = stand("neu");
    const schon = { ...gs, seasonState: { ...gs.seasonState, kiSparziel: { [teamId]: { seit: 1, verkauft: 1 } } } } as GameState;
    expect(umschichtKandidat(schon, teamId)).toBeNull();
  });
});
