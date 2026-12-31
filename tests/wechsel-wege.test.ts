import { describe, expect, it } from "vitest";
import type { GameState, RosterEntry, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { resolveRosterEntry } from "@/lib/foundation/player-discipline-rank-core";
import { fensterWort, saisonStationen, wechselKlubs } from "@/lib/foundation/wechsel-wege";
import { bucheKauf, pruefeKauf, schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { gehaltZiel } from "@/lib/schatten/schatten-kern";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

/** Chris 26.12.: wohin und wann ein Spieler gewechselt ist, und wer ihn im Ausland behält. */

const eintrag = (e: Partial<TransferHistoryEntry>): TransferHistoryEntry =>
  ({
    id: "t",
    playerId: "p1",
    seasonId: "season-1",
    seasonLabel: "Season 1",
    matchdayId: "season-1-matchday-11",
    phase: "season_active",
    happenedAt: "2026-12-26T10:00:00Z",
    fromTeamId: null,
    toTeamId: null,
    fee: 5,
    transferType: "buy",
    source: "angebot_vorgang",
    ...e,
  }) as TransferHistoryEntry;

const spielstand = (historie: TransferHistoryEntry[]): GameState =>
  ({
    teams: [{ teamId: "A", name: "Alpha" }, { teamId: "B", name: "Beta" }],
    season: { id: "season-1", matchdayIds: Array.from({ length: 20 }, (_, i) => `season-1-matchday-${i + 1}`) },
    seasonState: {},
    transferHistory: historie,
    rosters: [],
  }) as unknown as GameState;

const verkauf = eintrag({ id: "s", transferType: "sell", fromTeamId: "A" });
const kauf = eintrag({ id: "b", transferType: "buy", toTeamId: "B", happenedAt: "2026-12-26T10:00:01Z" });

describe("wechsel-wege", () => {
  it("fügt Verkauf und Kauf auch bei verschiedenen Quellen zusammen (Vormerkung und Vermittler)", () => {
    const v = eintrag({ id: "s2", transferType: "sell", fromTeamId: "A", source: "verkauf_vormerkung" });
    const k = eintrag({ id: "b2", transferType: "buy", toTeamId: "B", source: "spielervermittler" });
    expect(wechselKlubs(spielstand([v, k]), v)).toEqual({ vonId: "A", anId: "B" });
  });

  it("beide Haelften eines Klubwechsels nennen Von und An", () => {
    const gs = spielstand([verkauf, kauf]);
    expect(wechselKlubs(gs, verkauf)).toEqual({ vonId: "A", anId: "B" });
    expect(wechselKlubs(gs, kauf)).toEqual({ vonId: "A", anId: "B" });
  });

  it("ein Verkauf ins Ausland nennt den Kaeufer, auch wenn das Angebot schon weg ist", () => {
    const gs = spielstand([]);
    expect(wechselKlubs(gs, eintrag({ transferType: "sell", fromTeamId: "A", source: "auslandsangebot", zielKlubId: "AUR-1-01" })).anId).toBe("AUR-1-01");
  });

  it("die Pause zur Saisonmitte heisst Saisonmitte, nicht ST 11", () => {
    expect(fensterWort({ spieltag: 11, phase: "season_active" }, 10)).toBe("Saisonmitte");
    expect(fensterWort({ spieltag: 14, phase: "season_active" }, 10)).toBe("ST 14");
    expect(fensterWort({ spieltag: 1, phase: "draft" }, 10)).toBe("Vor Saison");
  });

  it("je Klub eine Station, der alte bis, der neue ab Saisonmitte", () => {
    expect(saisonStationen(spielstand([verkauf, kauf]), "p1", "season-1", ["A"], "B")).toEqual([
      { klubId: "A", ab: null, bis: "bis Saisonmitte" },
      { klubId: "B", ab: "ab Saisonmitte", bis: null },
    ]);
  });

  it("ein Kauf vor der Saison erfindet keine Station beim alten Klub", () => {
    const gs = spielstand([eintrag({ matchdayId: "season-1-matchday-1", phase: "preseason", fromTeamId: "A", toTeamId: "B" })]);
    expect(saisonStationen(gs, "p1", "season-1", [], "B").map((s) => s.klubId)).toEqual(["B"]);
  });
});

describe("Profil: Kader des Spielers", () => {
  it("eine Kader-Kennung ohne Treffer faellt auf den Kader des Spielers zurueck, statt ihn vertragslos zu zeigen", () => {
    const rosters = [{ id: "r1", playerId: "p1", teamId: "B" }] as unknown as RosterEntry[];
    expect(resolveRosterEntry(rosters, "p1", "p1")?.teamId).toBe("B");
    expect(resolveRosterEntry(rosters, "p1", "r1")?.teamId).toBe("B");
    expect(resolveRosterEntry(rosters, "p2", "p2")).toBeNull();
  });
});

describe("Ausland: von uns gekauft bleibt bis zum Jahresende", () => {
  const mws = new Map<string, number>();
  const klub = (id: string, k: SchattenTeam["k"], n: number, mw: number, kasse: number): SchattenTeam => ({
    id,
    k,
    liga: 1,
    kasse,
    spieler: Array.from({ length: n }, (_, i) => {
      mws.set(`${id}-${i}`, mw);
      return { p: `${id}-${i}`, g: gehaltZiel(mw, k), e: 9 };
    }),
  });
  const stamm = (t: SchattenTeam) => ({ id: t.id, kontinent: t.k, ligaStufe: 1 as const, ruf: 50 });

  it("der Schwaechste wird nicht fuer einen Neuzugang ersetzt, wenn er von uns kommt", () => {
    const t = klub("AUR-1-02", "AUR", 14, 10, 200);
    mws.set("AUR-1-02-3", 6);
    t.spieler[3]!.fest = 1;
    mws.set("neu", 12);
    const r = pruefeKauf({ team: t, stamm: stamm(t), mw: 12, preis: 20, mwVon: (id) => mws.get(id), unserBestes6: 300 });
    expect(r.ok && r.ersetzt).not.toBe("AUR-1-02-3");
    if (!r.ok) return;
    const nach = bucheKauf({ team: t, spielerId: "neu", mw: 12, preis: 20, ersetzt: r.ersetzt, vertragsEnde: 9, mwVon: (id) => mws.get(id) });
    expect(nach.team.spieler.some((v) => v.p === "AUR-1-02-3")).toBe(true);
  });

  it("der Handel unter den Klubs gibt ihn weder ab noch frei", () => {
    const teams = [
      ...Array.from({ length: 8 }, (_, i) => klub(`AUR-1-0${i + 1}`, "AUR", 12, 10 + i, 400 - i * 20)),
      ...Array.from({ length: 8 }, (_, i) => klub(`VES-1-0${i + 1}`, "VES", 10, 5 + i * 0.5, 100)),
    ];
    const fest = teams.flatMap((t) => t.spieler.map((v) => ({ ...v, fest: 1 as const, klub: t.id })));
    for (const t of teams) for (const v of t.spieler) v.fest = 1;
    const welt = { version: 1 as const, angelegtNach: 1, letzterAbschluss: 1, teams, verlauf: [] };
    const r = schattenHandelsrunde({ welt, stamm: teams.map(stamm), mwVon: (id) => mws.get(id), unserBestes6: 600, saison: 3, kennung: "3:mitte", seed: "t" });
    expect(r.freigesetzt).toEqual([]);
    for (const v of fest) expect(r.welt.teams.find((t) => t.id === v.klub)!.spieler.some((x) => x.p === v.p)).toBe(true);
  });
});
