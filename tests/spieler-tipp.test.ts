/**
 * SPIELER-TIPP S38 (02.01.): Brief nur bei Lücke und bekanntem Helfer, ersetzt S36, Antworten werden gebucht, Abrechnung nach fünf
 * Einsätzen, Namensvetter-Satz, Charakter-Typ, Wort für die Beziehung, ohne Stempel bleibt alles beim Alten.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheBeziehungPaar, leereSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { EREIGNIS_VORLAGEN, type EreignisKontext } from "@/lib/ereignisse/katalog";
import { beziehungsWort, tippSatz, tippTyp } from "@/lib/ereignisse/katalog-tipp";
import { kabineKandidaten } from "@/lib/ereignisse/katalog-kabine";
import { familienPaare } from "@/lib/beziehungen/familie";
import { tippKontakte } from "@/lib/ereignisse/tipp-regel";
import { tippErgebnis } from "@/lib/ereignisse/takt-tipp";
import { stelleBriefZu } from "@/lib/ereignisse/takt";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const stempel = { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const slot = (disciplineId: string) => ({ disciplineId, displayName: disciplineId, playerCount: 2 });
const TEILE = ["beziehungen", "versprechen", "kabine", "kabine-paare", "tipp"];

function spielstand(opt: { teile?: string[]; freund?: boolean; eigeneStaerke?: number } = {}): GameState {
  let beziehungen = leereSpielerBeziehungen();
  if (opt.freund !== false) beziehungen = bucheBeziehungPaar(beziehungen, "p1", "f1", { laufend: 50, einsaetze: 0 }, { laufend: 50, einsaetze: 0 });
  const kader: Array<[string, string, number]> = [
    ["M", "p1", opt.eigeneStaerke ?? 20],
    ["M", "p2", opt.eigeneStaerke ?? 20],
    ["K", "k1", 60],
    ["L", "x1", 55],
  ];
  const spieler = (id: string, wert: number) => ({
    id,
    name: id,
    gender: "male",
    marketValue: 5,
    traitsPositive: [],
    traitsNegative: [],
    disciplineRatings: { sprint: wert },
  });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: MD, currentMatchday: 9 },
    matchdayState: { matchdayId: "md-9", status: "open" },
    teams: ["M", "K", "L"].map((teamId) => ({ teamId, name: teamId, humanControlled: teamId === "M", cash: 80 })),
    players: [...kader.map(([, id, wert]) => spieler(id, wert)), spieler("f1", 70)],
    rosters: kader.map(([teamId, playerId]) => ({ id: playerId, teamId, playerId, contractLength: 3, salary: 1 })),
    playerMoraleState: kader.map(([teamId, playerId]) => ({ teamId, playerId, morale: 60, lastUpdatedSeasonId: "s1", reasons: [] })),
    disciplines: [{ id: "sprint", name: "Sprint" }],
    teamCaptains: [],
    transferHistory: [],
    teamIdentities: [],
    seasonState: {
      seasonId: "s1",
      ereignisse: stempel,
      menschenRegel: { ...stempel, teile: opt.teile ?? TEILE },
      spielerBeziehungen: beziehungen,
      boardConfidence: { M: { value: 5 } },
      teamGeneralManagers: {},
      teamControlSettings: { M: { controlMode: "manual", ownerId: "user_local" }, K: { controlMode: "ai" }, L: { controlMode: "ai" } },
      playerAvailabilityState: [],
      matchdayResults: [],
      disciplineResults: [],
      lineupDrafts: [],
      disciplineSchedule: MD.map((matchdayId) => ({ seasonId: "s1", matchdayId, discipline1: slot("sprint"), discipline2: slot("sprint") })),
    },
  } as unknown as GameState;
}

const ctx = (gameState: GameState, spieltag = 9): EreignisKontext => ({ gameState, teamId: "M", saveId: "s", seasonId: "s1", spieltag, halbserie: 1 });

describe("S38 Ich kenne da jemanden", () => {
  it("nennt den Bekannten zur Lücke, mit Spannen und ohne Werte im Text", () => {
    const b = EREIGNIS_VORLAGEN.S38.baue(ctx(spielstand()))!;
    expect(b.partnerId).toBe("f1");
    expect(b.optionen.map((o) => o.id)).toEqual(["scout", "zusagen", "ablehnen"]);
    expect(b.standardOptionId).toBe("ablehnen");
    expect(b.tipp).toMatchObject({ disziplinId: "sprint", typ: "ehrlich", ligaGroesse: 3, anlass: null });
    expect(b.tipp!.rangVon).toBeLessThanOrEqual(b.tipp!.rang);
    expect(b.tipp!.staerkeVon).toBeLessThanOrEqual(b.tipp!.staerkeBis);
    expect(b.text[0]).toContain("Sprint");
    expect(b.text[0]!.replace("f1", "")).not.toMatch(/\d|~/);
  });

  it("kein Brief ohne Lücke, ohne Bekannten, weit weg vom Fenster oder ohne Teil „tipp“", () => {
    expect(EREIGNIS_VORLAGEN.S38.baue(ctx(spielstand({ eigeneStaerke: 90 })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.S38.baue(ctx(spielstand({ freund: false })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.S38.baue(ctx(spielstand(), 3))).toBeNull();
    const alt = spielstand({ teile: TEILE.filter((t) => t !== "tipp") });
    expect(EREIGNIS_VORLAGEN.S38.baue(ctx(alt))).toBeNull();
    // S36 bleibt in alten Ständen, in neuen ersetzt sie der Tipp.
    expect(kabineKandidaten(ctx(alt))).toContain("S36");
    expect(kabineKandidaten(ctx(spielstand()))).not.toContain("S36");
  });

  it("Scout hinschicken und Zusage werden gebucht, derselbe Bekannte kommt nicht zweimal", () => {
    const gs = spielstand();
    const zugestellt = stelleBriefZu(gs, ctx(gs), "S38", "kabine", gs.teams[0]!)!;
    const brief = ereignisEintraege(zugestellt).find((e) => e.katalogNr === "S38")!;
    expect(brief.tipp).toBeTruthy();
    expect(EREIGNIS_VORLAGEN.S38.baue(ctx(zugestellt))).toBeNull();
    for (const optionId of ["scout", "zusagen", "ablehnen"]) {
      const r = beantworteEreignis(zugestellt, { eintragId: brief.id, optionId, von: "mensch", saveId: "s", spieltag: 9 });
      if (!r.ok) throw new Error(r.fehler);
      const nach = ereignisEintraege(r.gameState).find((e) => e.id === brief.id)!;
      expect(nach.antwort!.optionId).toBe(optionId);
      expect(nach.tipp).toBeTruthy();
      const moral = r.gameState.playerMoraleState!.find((m) => m.playerId === "p1")!.morale;
      if (optionId === "ablehnen") expect(moral).toBeLessThan(60);
      else expect(moral).toBeGreaterThan(60);
    }
  });
});

describe("Tipp beim Neuzugang (Teil „bekannte“)", () => {
  const mitNeu = (bekannte: string[]) => {
    const gs = spielstand();
    gs.seasonState.bekannte = { verein: {}, neu: [{ spielerId: "p1", teamId: "M", seasonId: "s1", spieltag: 2, bekannte }] };
    return gs;
  };

  it("der Neuzugang redet auch ausserhalb der Fenster, aber nur über die Mitgebrachten, und nur einmal", () => {
    const b = EREIGNIS_VORLAGEN.S38.baue(ctx(mitNeu(["f1"]), 3))!;
    expect(b.partnerId).toBe("f1");
    expect(b.tipp!.neuzugang).toBe(true);
    expect(EREIGNIS_VORLAGEN.S38.baue(ctx(mitNeu(["x1"]), 3))).toBeNull();
    const gs = mitNeu(["f1"]);
    const zugestellt = stelleBriefZu(gs, ctx(gs, 3), "S38", "tipp", gs.teams[0]!)!;
    expect(EREIGNIS_VORLAGEN.S38.baue(ctx(zugestellt, 4))).toBeNull();
  });
});

describe("Familie (Teil „familie“)", () => {
  const paar = familienPaare().find((x) => x.band === "eltern-kind")!;

  it("Verwandte heissen wie in der Familie und zaehlen auch ohne Beziehungseintrag", () => {
    const wort = beziehungsWort(paar.a, { id: paar.b, gender: "female" } as never, 70);
    expect(wort).toMatch(/^meine? /);
    expect(wort).not.toMatch(/Freund|Bekannt/);
    const mit = spielstand({ teile: [...TEILE, "familie"] });
    expect(tippKontakte(mit, paar.a)).toContainEqual(expect.objectContaining({ zu: paar.b, familie: true }));
    expect(tippKontakte(spielstand(), paar.a).some((k) => k.familie)).toBe(false);
  });
});

describe("Typ, Satz, Urteil", () => {
  it("Typ folgt den Eigenschaften", () => {
    const p = (...traits: string[]) => ({ traitsPositive: traits, traitsNegative: [] }) as never;
    expect(tippTyp(p())).toBe("ehrlich");
    expect(tippTyp(p("Mercenary"))).toBe("eigennuetzig");
    expect(tippTyp(p("Caring"))).toBe("schwaermer");
    expect(tippTyp(p("Timid"))).toBe("still");
  });

  it("Namensvetter bekommen ihren eigenen Satz, ein Wort für die Beziehung an einer Stelle", () => {
    expect(tippSatz("ehrlich", "sofort", "Gewichtheben", "mein alter Freund", "Johnny", "Johnny Smoke")).toContain("heißt auch Johnny");
    expect(tippSatz("ehrlich", "sofort", "Sprint", "mein alter Freund", "Vex", "Johnny Smoke")).toContain("Mein alter Freund Vex würde bei uns sofort spielen.");
    expect(tippSatz("ehrlich", "beste", "Sprint", "meine Bekannte", "Dorga", "Jin", false, true)).toContain("wäre eine der Besten bei uns.");
    expect(tippSatz("ehrlich", "beste", "Sprint", "meine Bekannte", "Alex Kay", "Alex", false, true)).toContain("Eine der Besten bei uns!");
    expect(beziehungsWort("p1", { id: "f1", gender: "female" } as never, 70)).toBe("meine beste Freundin");
    expect(beziehungsWort("p1", { id: "f1", gender: "male" } as never, 15)).toBe("mein Bekannter");
  });

  it("Tipp gut, mäßig oder enttäuschend nach PP je Spiel", () => {
    expect(tippErgebnis(2, 2)).toBe("gut");
    expect(tippErgebnis(1.6, 2)).toBe("ok");
    expect(tippErgebnis(1.3, 2)).toBe("enttaeuscht");
  });
});
