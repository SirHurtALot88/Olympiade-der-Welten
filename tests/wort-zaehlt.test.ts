/**
 * DAS WORT ZAEHLT (28.12., lib/morale/wort-zaehlt.ts): jeder Vertrag traegt eine Rolle, Sperre und Verletzung brechen kein Wort,
 * ein schwaecher gewordener Star fragt nach, der Abgangsgrund wird gemerkt, ohne Stempel aendert sich nichts.
 */
import { describe, expect, it } from "vitest";

import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { stelleBriefZu } from "@/lib/ereignisse/takt";
import { mitAbgangsGrund } from "@/lib/morale/abgangs-grund";
import { buildPlayerDemands } from "@/lib/morale/player-demands-service";
import { rollenSoll, stelleRollenSicher, zaehleAusfaelle } from "@/lib/morale/wort-zaehlt";
import { stempleWortZaehlt, stempleWortZaehltNeuesSpiel } from "@/lib/resolve/wort-zaehlt";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const neu = { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

const blatt = (w: number) =>
  Object.fromEntries(["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"].map((a) => [a, w]));

type Opt = { regel?: boolean; gewertet?: number; sperre?: boolean; verletzt?: boolean };

function spielstand(opt: Opt = {}): GameState {
  const ids = Array.from({ length: 14 }, (_, i) => `p${i + 1}`);
  const gewertet = opt.gewertet ?? 0;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: MD },
    matchdayState: { matchdayId: MD[gewertet] },
    teams: [{ teamId: "M", name: "M", humanControlled: true, cash: 50 }],
    players: ids.map((id, i) => ({
      id,
      name: id,
      gender: "m",
      rating: 90 - i * 3,
      marketValue: 40 - i * 2,
      coreStats: { pow: 90 - i * 3, spe: 90 - i * 3, men: 90 - i * 3, soc: 90 - i * 3 },
      attributeSheetStats: blatt(90 - i * 3),
      traitsPositive: [],
      traitsNegative: [],
      disciplineRatings: {},
    })),
    rosters: ids.map((id) => ({ id: `r-${id}`, teamId: "M", playerId: id, contractLength: 3, contractEndSeasonNumber: 3 })),
    disciplines: [],
    teamIdentities: [],
    logs: [],
    transferHistory: [],
    playerMoraleState: [],
    seasonState: {
      seasonId: "s1",
      matchdayResults: Array.from({ length: gewertet }, (_, i) => ({ seasonId: "s1", matchdayId: MD[i] })),
      disciplineSchedule: [],
      verhandlungSpieler: neu,
      ereignisse: neu,
      menschenRegel: undefined,
      ...(opt.regel === false ? {} : { wortZaehlt: neu }),
      ...(opt.sperre ? { kartenKonto: { version: 1, spieler: {}, gebucht: [], sperren: [{ spielerId: "p1", sperreSaisonId: "s1", sperreMatchdayId: MD[gewertet], gebuchtSaisonId: "s1", gebuchtMatchdayId: MD[0], grund: "rot" }] } } : {}),
      ...(opt.verletzt ? { playerAvailabilityState: [{ playerId: "p1", teamId: "M", injuryStatus: "injured" }] } : {}),
    },
  } as unknown as GameState;
}

const rolle = (gs: GameState, id = "p1") => gs.rosters.find((r) => r.playerId === id)!.rollenVersprechen!;
const forderung = (gs: GameState, id = "p1") => buildPlayerDemands(gs, id, "M").find((d) => d.type === "appearances");
/** Der Star von einst: alle Kernwerte auf 60. */
const schwaecher = (gs: GameState): GameState => ({ ...gs, players: gs.players.map((p) => (p.id === "p1" ? { ...p, rating: 60, marketValue: 20, coreStats: { pow: 60, spe: 60, men: 60, soc: 60 }, attributeSheetStats: blatt(60) } : p)) });
const brief = (gs: GameState) => stelleBriefZu(gs, { gameState: gs, teamId: "M", saveId: "x", seasonId: "s1", spieltag: 7, halbserie: 1 }, "S90", "nachtrag", gs.teams[0]!);

describe("Das Wort zaehlt", () => {
  it("nur neue Spiele: Laden schaltet ein altes Spiel nicht ein, und ohne Stempel bleibt alles", () => {
    const alt = spielstand({ regel: false });
    expect(stelleRollenSicher(alt)).toBe(alt);
    expect((stempleWortZaehlt(alt).seasonState as { wortZaehlt?: { wechsel: { format: string }[] } }).wortZaehlt?.wechsel[0]!.format).toBe("alt");
    expect(stempleWortZaehltNeuesSpiel(alt).seasonState.wortZaehlt?.ursprung).toBe("neu");
  });

  it("jeder Vertrag traegt eine Rolle, eine Verlaengerung bekommt eine neue", () => {
    const gs = stelleRollenSicher(spielstand());
    expect(gs.rosters.every((r) => r.rollenVersprechen?.vertrag)).toBe(true);
    expect(rolle(gs).rolle).toBe("star");
    expect(rolle(gs, "p14").rolle).toBe("reserve");
    expect(stelleRollenSicher(gs)).toBe(gs);
    const verlaengert = { ...schwaecher(gs), rosters: gs.rosters.map((r) => (r.playerId === "p1" ? { ...r, contractEndSeasonNumber: 5 } : r)) };
    expect(rolle(stelleRollenSicher(verlaengert)).bis).toBe(5);
    expect(rolle(stelleRollenSicher(verlaengert)).rolle).not.toBe("star");
  });

  it("Sperre und Verletzung: keine Beschwerde, verpasste Spieltage senken das Soll", () => {
    const rollen = stelleRollenSicher(spielstand({ gewertet: 6 }));
    expect(forderung(rollen)).toBeDefined();
    for (const opt of [{ sperre: true }, { verletzt: true }]) {
      const gs = stelleRollenSicher(spielstand({ gewertet: 6, ...opt }));
      expect(forderung(gs)).toBeUndefined();
      const gezaehlt = zaehleAusfaelle(gs, { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: MD[6]! } }, 7);
      expect(rolle(gezaehlt).ausfall).toEqual({ saison: "s1", tage: 1 });
    }
    expect(rollenSoll(rollen, { ...rolle(rollen), ausfall: { saison: "s1", tage: 8 } }, 20)).toBe(9);
    expect(rollenSoll(rollen, { ...rolle(rollen), ausfall: { saison: "s1", tage: 20 } }, 20)).toBe(0);
  });

  it("schwaecher geworden: er fragt nach; ehrlich senkt die Rolle, Stern behaelt die volle Erwartung", () => {
    const voll = stelleRollenSicher(spielstand({ gewertet: 6 }));
    expect(brief(voll)).toBeNull();
    const gefallen = schwaecher(voll);
    expect(forderung(gefallen)!.moralePenalty).toBe(-3);
    const mitBrief = brief(gefallen)!;
    const eintrag = ereignisEintraege(mitBrief)[0]!;
    const passend = eintrag.standardOptionId!;
    const ids = eintrag.optionen!.map((o) => o.id);
    expect(ids[0]).toBe("rolle:star");
    expect(ids[ids.length - 1]).toBe("rolle:reserve");
    expect(ids).toContain(passend);
    const moral = (id: string) => eintrag.optionen!.find((o) => o.id === id)!.folgen.reduce((n, f) => (f.art === "moral" ? n + f.punkte : n), 0);
    expect(moral("rolle:star")).toBeGreaterThan(0);
    expect(moral(passend)).toBeGreaterThanOrEqual(-1);
    if (passend !== "rolle:reserve") expect(moral("rolle:reserve")).toBeLessThan(moral(passend));
    const antworte = (optionId: string) => beantworteEreignis(mitBrief, { eintragId: eintrag.id, optionId, von: "mensch", saveId: "x", spieltag: 7 }).gameState;
    const ehrlich = antworte(passend);
    expect(rolle(ehrlich).rolle).not.toBe("star");
    expect(rolle(ehrlich).vertrag).toBeUndefined();
    const stern = antworte("rolle:star");
    expect(rolle(stern)).toMatchObject({ rolle: "star", stern: true });
    expect(forderung(stern)!.moralePenalty).toBeLessThan(-10);
    expect(brief(ehrlich)).toBeNull();
  });

  it("ohne gefallene Werte zieht die Ausrede nicht", () => {
    const gs = stelleRollenSicher(spielstand({ gewertet: 6 }));
    expect(forderung(gs)!.moralePenalty).toBeLessThan(-10);
    expect(brief(gs)).toBeNull();
  });

  it("nach dem ersten Spieltag meckert noch niemand", () => {
    const gs = stelleRollenSicher(spielstand({ gewertet: 1 }));
    expect(gs.players.map((p) => forderung(gs, p.id)?.status).filter((s) => s === "at_risk")).toEqual([]);
  });

  it("merkt den wichtigsten Abgangsgrund", () => {
    const eintrag = { id: "h", playerId: "p1", fromTeamId: "M", transferType: "sell", grund: "cash_verkauf" } as unknown as TransferHistoryEntry;
    expect(mitAbgangsGrund(stelleRollenSicher(spielstand({ gewertet: 8 })), eintrag).abgang).toBe("spielzeit");
    expect(mitAbgangsGrund(stelleRollenSicher(spielstand()), eintrag).abgang).toBe("geld");
    expect(mitAbgangsGrund(spielstand({ regel: false }), eintrag).abgang).toBeUndefined();
  });
});
