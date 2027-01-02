/** Niemand verlaesst das Transferfenster mit zu vollem Kader (Chris, 02.01.): KI baut ab, der Mensch wird gehalten, keiner haengt fest. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const markt = vi.hoisted(() => ({ kaeufer: true, save: null as unknown as { saveId: string; status: string; gameState: never }, verkauft: [] as string[], aufgeloest: [] as string[] }));
vi.mock("@/lib/ai/ki-tausch-abnehmer", () => ({
  abnehmerKandidat: (_: unknown, r: { playerId: string }) => ({ playerId: r.playerId, wert: 5, preisMin: 4 }),
  abnehmerInteresse: (_: unknown, liste: Array<{ playerId: string }>) => new Map(liste.map((k) => [k.playerId, markt.kaeufer ? [{ teamId: "K", zb: 5 }] : []])),
  mitFreiemPlatz: (_: unknown, liste: unknown[]) => liste,
  auslandsAbnehmer: () => [],
}));
vi.mock("@/lib/schatten/auslands-angebote", () => ({ verkaufeUeberVermittlerInsAusland: () => false }));
vi.mock("@/lib/market/transfermarkt-local-service", () => ({
  executeLocalTransfermarktSell: (p: { activePlayerId: string; vermittlerPreis?: number }) => {
    const gs = markt.save.gameState as { rosters: Array<{ id: string; playerId: string }> };
    const weg = gs.rosters.find((r) => r.id === p.activePlayerId)!;
    (p.vermittlerPreis == null ? markt.aufgeloest : markt.verkauft).push(weg.playerId);
    markt.save = { ...markt.save, gameState: { ...gs, rosters: gs.rosters.filter((r) => r !== weg) } as never };
    return { activePlayerRemoved: true };
  },
  executeLocalTransfermarktBuy: () => ({ activePlayerCreated: true }),
}));

import type { GameState } from "@/lib/data/olyDataTypes";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { raeumeKaderUeberhang, schliesseMittelFenster } from "@/lib/market/fenster-ueberhang-schluss";
import { ueberMax } from "@/lib/market/kader-zu-voll";
import type { PersistenceService } from "@/lib/persistence/types";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { meldeKalenderFertig } from "@/lib/season/kalender-halt";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
type Opt = { zuViel?: Record<string, number>; erledigtBis?: number; menschen?: [string[], string[]]; delegiert?: string[]; aufgestellt?: string[] };

/** Saisonmitte, das Fenster ist offen. `zuViel`: Spieler ueber dem Hoechstkader je Team. Spielernamen `<Team>-<nr>`, Marktwert steigt mit der Nummer. */
function spiel({ zuViel = {}, erledigtBis = 15, menschen = [["A"], ["F"]], delegiert = [], aufgestellt = [] }: Opt = {}): GameState {
  const teams = ["A", "F", "K"].map((teamId) => ({ teamId, name: `Klub ${teamId}`, cash: 50 })) as unknown as GameState["teams"];
  const bau = (je: (t: string) => number) => teams.flatMap((t) => Array.from({ length: je(t.teamId) }, (_, i) => ({ id: `r-${t.teamId}-${i}`, teamId: t.teamId, playerId: `${t.teamId}-${i}`, contractLength: 2, salary: 1 })));
  const settings = applyChrisFrankyOwnershipToTeamControlSettings(teams, menschen[0], menschen[1], null, []);
  for (const id of delegiert) settings[id] = { ...settings[id]!, delegation: { bereiche: { transfers: "ki" } } } as never;
  const roh = {
    scenarioMeta: { gameMode: "battle" }, gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: MD, currentMatchday: 11 },
    matchdayState: { matchdayId: "md-11", status: "planning" },
    teams, players: [], rosters: bau(() => 1), disciplines: [], teamIdentities: [], transferHistory: [],
    seasonState: {
      seasonId: "season-1", teamControlSettings: settings,
      matchdayResults: MD.slice(0, 10).map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
      lineupDrafts: aufgestellt.length ? [{ seasonId: "season-1", matchdayId: "md-11", teamId: "K", status: "submitted", entries: aufgestellt.map((playerId) => ({ playerId, disciplineSide: "d1" })) }] : [],
    },
  } as unknown as GameState;
  let max = 1;
  while (ueberMax({ ...roh, rosters: bau(() => max + 1) } as never, "A") === 0) max += 1;
  const rosters = bau((t) => max + (zuViel[t] ?? 0));
  const gs = stempleSaisonKalenderNeuesSpiel({ ...roh, rosters, players: rosters.map((r) => ({ id: r.playerId, name: r.playerId, marketValue: 1 + Number(r.playerId.split("-")[1]) })) } as never) as GameState;
  return { ...gs, seasonState: { ...gs.seasonState, kalender: { seasonId: "season-1", erledigtBis } } };
}

const persistence = {
  getSaveById: () => markt.save,
  saveSingleplayerState: (_: string, gameState: never) => (markt.save = { ...markt.save, gameState }),
} as unknown as PersistenceService;
const lade = (gs: GameState) => void (markt.save = { saveId: "s", status: "active", gameState: gs as never });
const jetzt = () => markt.save.gameState as unknown as GameState;

beforeEach(() => {
  markt.kaeufer = true;
  markt.verkauft = [];
  markt.aufgeloest = [];
});

describe("KI-Klubs und Delegierte bauen ab", () => {
  it("verkauft die Billigsten, aber nie jemanden aus der Aufstellung des Spieltags", () => {
    lade(spiel({ zuViel: { K: 2 }, aufgestellt: ["K-0", "K-2"] }));
    raeumeKaderUeberhang({ saveId: "s", persistence });
    expect(ueberMax(jetzt(), "K")).toBe(0);
    expect(markt.verkauft).toEqual(["K-1", "K-3"]);
    expect(markt.aufgeloest).toEqual([]);
  });

  it("will keiner kaufen, wird aufgeloest statt mit vollem Kader weiterzuspielen", () => {
    markt.kaeufer = false;
    lade(spiel({ zuViel: { K: 2 }, aufgestellt: ["K-0"] }));
    raeumeKaderUeberhang({ saveId: "s", persistence });
    expect(ueberMax(jetzt(), "K")).toBe(0);
    expect(markt.aufgeloest).toHaveLength(2);
    expect(markt.aufgeloest).not.toContain("K-0");
  });

  it("wer seine Transfers abgegeben hat, haelt den Spieltag nicht auf; wer selbst verkauft, bekommt den Grund und niemand wird verkauft", () => {
    lade(spiel({ zuViel: { A: 1 }, delegiert: ["A"] }));
    expect(schliesseMittelFenster({ saveId: "s", persistence })).toEqual([]);
    expect(ueberMax(jetzt(), "A")).toBe(0);

    markt.verkauft = [];
    lade(spiel({ zuViel: { A: 1, K: 1 } }));
    expect(schliesseMittelFenster({ saveId: "s", persistence })).toEqual(["kader_ueberhang:A:1"]);
    expect(markt.verkauft).toEqual([]);
  });

  it("steht schon ein Ergebnis von Spieltag 11, wird niemand mehr verkauft", () => {
    const gs = spiel({ zuViel: { K: 1 } });
    lade({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [...gs.seasonState.matchdayResults!, { seasonId: "season-1", matchdayId: "md-11" } as never] } });
    expect(schliesseMittelFenster({ saveId: "s", persistence })).toEqual([]);
    expect(markt.verkauft).toEqual([]);
  });
});

describe("Ende der Winterpause", () => {
  const fertig = (gs: GameState, teamId: string, wocheNr = 16) => meldeKalenderFertig(gs, { teamId, wocheNr });

  it("Woche 3 endet nicht mit zu vollem Kader, mit Grund; Woche 2 schon", () => {
    const voll = fertig(spiel({ zuViel: { A: 1 } }), "A");
    expect(voll).toMatchObject({ ok: false, grund: "kader_zu_voll" });
    expect(voll.ok ? "" : voll.meldung).toContain("Klub A hat 1 Spieler zu viel");
    expect(fertig(spiel({ zuViel: { A: 1 }, erledigtBis: 14 }), "A", 15).ok).toBe(true);
    expect(fertig(spiel(), "A").ok).toBe(true);
  });

  it("zu zweit: wer nach seinem Fertig zu voll wurde, muss noch einmal ran, der andere haengt nicht fest", () => {
    const erst = fertig(spiel(), "A");
    if (!erst.ok) throw new Error(erst.meldung);
    const zugang = { id: "neu", teamId: "A", playerId: "neu", contractLength: 1, salary: 1 } as never;
    const zweit = fertig({ ...erst.gameState, rosters: [...erst.gameState.rosters, zugang] }, "F");
    expect(zweit).toMatchObject({ ok: true, weiter: false });
    if (!zweit.ok) return;
    expect(zweit.wartetAuf).toHaveLength(1);
    const wieder = fertig({ ...zweit.gameState, rosters: erst.gameState.rosters }, "A");
    expect(wieder).toMatchObject({ ok: true, weiter: true });
  });

  it("nach der Pause kauft sich keiner mehr ueber den Hoechstkader", () => {
    const offen = spiel();
    const n = offen.rosters.filter((r) => r.teamId === "A").length;
    expect(kaderVollFuerKauf(offen, "A", "neu", n, n)).toBe(false);
    expect(kaderVollFuerKauf(spiel({ erledigtBis: 16 }), "A", "neu", n, n)).toBe(true);
  });
});
