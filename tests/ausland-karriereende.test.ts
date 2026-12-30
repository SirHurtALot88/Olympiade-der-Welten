/**
 * Fehler 29.12.: Zwischen Karriereende (Saisonende) und Wiedergeburt (Saisonwechsel) galt ein Ruhestaendler als vereinslos, ein Auslandsklub
 * verpflichtete ihn, und mit dem Nachfolger verschwand seine Kennung aus `players`: der Kadereintrag zeigte ins Leere.
 * Waechter: jede Kennung im Auslandskader gibt es in `players`.
 */
import { describe, expect, it } from "vitest";

import { freieNach, schattenSaisonende, schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { zufall } from "@/lib/schatten/schatten-kern";

type Stand = Parameters<typeof schattenSaisonende>[0];

function spielstand(): Stand {
  const r = zufall(3);
  const players = Array.from({ length: 2900 }, (_, i) => ({ id: `p${i}`, marketValue: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
  const nachMw = [...players].sort((a, b) => b.marketValue - a.marketValue);
  const rosters = Array.from({ length: 40 * 14 }, (_, i) => ({ teamId: `T${i % 40}`, playerId: nachMw[i * 2]!.id }));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-3", matchdayIds: [] },
    seasonState: { seasonId: "season-3", seasonEconomyFactors: [{ seasonId: "season-3", factor: 1.1 }] },
    teams: Array.from({ length: 40 }, (_, i) => ({ teamId: `T${i}` })),
    players,
    rosters,
  } as never as Stand;
}

const unbekannt = (gs: Stand) => {
  const da = new Set(gs.players.map((p) => p.id));
  return [...schattenSpielerIds(gs)].filter((id) => !da.has(id));
};

function mitBuch(gs: Stand, ids: string[], wiedergeboren = false): Stand {
  const entscheidungen = ids.map((playerId) => ({ playerId, teamId: null, alter: 38, zusatzJahre: 1, chance: 0.2, ende: true }));
  return { ...gs, seasonState: { ...gs.seasonState, karriereBuch: { seasonId: "season-4", saison: 4, spieltag: 10, ausgefuehrt: true, wiedergeboren, entscheidungen } } } as Stand;
}

/** Welt nach Saison 3, Saison 4 laeuft; ein Klub hat leere Plaetze. */
function welt(): Stand {
  const gs = schattenSaisonende(spielstand());
  const teams = gs.schattenWelt!.teams.map((t, i) => (i < 20 ? { ...t, spieler: t.spieler.slice(0, 4) } : t));
  return { ...gs, schattenWelt: { ...gs.schattenWelt!, teams }, season: { ...gs.season, id: "season-4" }, seasonState: { ...gs.seasonState, seasonId: "season-4" } } as Stand;
}

describe("Karriereende und Auslandskader", () => {
  it("Ruhestaendler sind bis zur Wiedergeburt fuer das Ausland nicht frei, danach wieder", () => {
    const gs = welt();
    const frei = freieNach(gs, gs.schattenWelt!).map((s) => s.id);
    expect(freieNach(mitBuch(gs, frei), gs.schattenWelt!)).toHaveLength(0);
    expect(freieNach(mitBuch(gs, frei, true), gs.schattenWelt!)).toHaveLength(frei.length);
  });

  it("der Jahresabschluss verpflichtet keinen Ruhestaendler", () => {
    const gs = welt();
    const enden = freieNach(gs, gs.schattenWelt!).map((s) => s.id).filter((_, i) => i % 2 === 0);
    const nachher = schattenSaisonende(mitBuch(gs, enden));
    const imAusland = schattenSpielerIds(nachher);
    expect(enden.filter((id) => imAusland.has(id))).toEqual([]);
    expect(unbekannt(nachher)).toEqual([]);
  });

  it("Waechter: tote Kennungen aus laufenden Staenden fliegen beim naechsten Saisonende raus", () => {
    const gs = welt();
    const tot = gs.schattenWelt!.teams[30]!.spieler[0]!.p;
    // Wie im echten Stand: der Vertrag laeuft noch Jahre.
    const teams = gs.schattenWelt!.teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => (v.p === tot ? { ...v, e: 9 } : v)) }));
    const kaputt = { ...gs, schattenWelt: { ...gs.schattenWelt!, teams }, players: gs.players.filter((p) => p.id !== tot) } as Stand;
    expect(unbekannt(kaputt)).toEqual([tot]);
    expect(unbekannt(schattenSaisonende(kaputt))).toEqual([]);
  });
});
