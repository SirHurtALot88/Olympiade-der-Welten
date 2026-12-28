/**
 * BONUS NACH EINSAETZEN (22.12., Stempel `einsatzBoni`, Doku `docs/regeln/einsatz-boni.md`): Einmalbonus ab 5 bis 30 Einsaetzen und Bonus je Spieltag
 * mit Einsatz. Geprueft: Form, Bewertung (hoehere Schwelle weniger wert), Buchung beider Seiten genau einmal, Obergrenze, Weiterverkauf, Vorschau.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({ einsaetze: {} as Record<string, number>, schnappschuss: false }));

vi.mock("@/lib/marktwert/marktwert-prognose", () => ({ marktwertPrognoseFuer: () => 0 }));
vi.mock("@/lib/foundation/player-season-performance", () => ({
  buildPlayerSeasonPerformance: (_gs: unknown, playerId: string) => ({
    appearances: dienst.einsaetze[playerId] ?? 0,
    sourceLabel: dienst.schnappschuss ? "Season Snapshot" : "Aktuelle Matchday-Results",
  }),
}));

import { KLAUSELN, jeSpieltagMaxFuer, klauselSaetze, klauselnBegrenzen } from "@/lib/market/klauseln";
import { klauselnWertFuer } from "@/lib/market/klauseln-wert";
import { bucheKlauseln, gebuchteKlauseln, registriereKlauselVertraege } from "@/lib/finance/klauseln-buchung";
import { boniZahlungBisSaisonende, offeneBoniFuer } from "@/lib/finance/einsatz-boni-offen";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { kiSpieltagBonus, KI_KAEUFER } from "@/lib/market/ki-kaeufer";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu") => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ursprung: "neu" });

function spielstand(opt: { boni?: "neu" | "alt"; aktuell?: number; vertraege?: unknown[]; transfers?: unknown[]; rosters?: unknown[] } = {}) {
  const aktuell = opt.aktuell ?? 4;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ id: `r-${i + 1}`, seasonId: "season-2", matchdayId: MD[i] })),
      einsatzBoni: stempel(opt.boni ?? "neu"),
      klauselVertraege: opt.vertraege ?? [],
    },
    rosters: opt.rosters ?? [
      { id: "r-p1", playerId: "p1", teamId: "M1", contractLength: 3 },
      { id: "r-m1", playerId: "m1", teamId: "M1", contractLength: 3 },
      { id: "r-m2", playerId: "m2", teamId: "M1", contractLength: 3 },
    ],
    teams: [
      { teamId: "M1", name: "Team M1", cash: 100 },
      { teamId: "V1", name: "Team V1", cash: 50 },
    ],
    players: [
      { id: "p1", name: "Pia", marketValue: 30, rating: 30 },
      { id: "m1", name: "Mia", marketValue: 40, rating: 40 },
      { id: "m2", name: "Max", marketValue: 10, rating: 10 },
    ],
    transferHistory: opt.transfers ?? [],
    logs: [],
  } as never;
}

type Zustand = { teams: Array<{ teamId: string; cash: number }>; seasonState: { klauselVertraege?: Array<Record<string, unknown>> } };
const kasse = (gs: unknown, teamId: string) => (gs as Zustand).teams.find((t) => t.teamId === teamId)!.cash;
const vertraege = (gs: unknown) => (gs as Zustand).seasonState.klauselVertraege ?? [];

function mitBoni(gs: unknown, klauseln: Record<string, unknown>) {
  return registriereKlauselVertraege(gs as never, { id: "a1", playerId: "p1", kaeuferTeamId: "M1", verkaeuferTeamId: "V1", klauseln: klauseln as never }, 30, "2026-12-22T10:00:00.000Z");
}

afterEach(() => {
  delete process.env.OLY_EINSATZ_BONI;
  dienst.einsaetze = {};
  dienst.schnappschuss = false;
});

describe("Form der Boni", () => {
  it("je Spieltag nur mit Erlaubnis, 5er-Spieltage bis 30, 0,1er-Betrag bis zum Hoechstwert", () => {
    const eingabe = { spieltagBonus: { spieltage: 12, betrag: 0.34 } };
    expect(klauselnBegrenzen(eingabe, 30)).toBeNull();
    expect(klauselnBegrenzen(eingabe, 30, true)).toEqual({ spieltagBonus: { spieltage: 10, betrag: 0.3 } });
    expect(klauselnBegrenzen({ spieltagBonus: { spieltage: 90, betrag: 9 } }, 30, true)).toEqual({ spieltagBonus: { spieltage: KLAUSELN.spieltageMax, betrag: jeSpieltagMaxFuer(30) } });
    expect(jeSpieltagMaxFuer(30)).toBe(0.9);
    expect(jeSpieltagMaxFuer(5)).toBe(0.5);
    expect(klauselSaetze({ spieltagBonus: { spieltage: 10, betrag: 0.3 } }, (w) => String(w))).toEqual(["0.3 C je Spieltag mit Einsatz (höchstens 10 Spieltage)"]);
  });
});

describe("Bewertung durch den Verkaeufer", () => {
  const wert = (gs: unknown, klauseln: Record<string, unknown>) => klauselnWertFuer(gs as never, { playerId: "p1", kaeuferTeamId: "M1", betrag: 30, klauseln: klauseln as never });

  it("jede hoehere Schwelle des Einmalbonus ist strikt weniger wert, auch beim Stammspieler", () => {
    const werte = [5, 10, 15, 20, 25, 30].map((einsaetze) => wert(spielstand(), { einsatzBonus: { einsaetze, betrag: 6 } }).bonus);
    for (let i = 1; i < werte.length; i += 1) expect(werte[i]).toBeLessThan(werte[i - 1]!);
    expect(werte[0]).toBeLessThan(6);
  });

  it("je Spieltag: weniger wert als dasselbe Geld sofort, mehr Spieltage mehr wert, Regel alt = nichts", () => {
    const zehn = wert(spielstand(), { spieltagBonus: { spieltage: 10, betrag: 0.5 } }).spieltag;
    const zwanzig = wert(spielstand(), { spieltagBonus: { spieltage: 20, betrag: 0.5 } }).spieltag;
    expect(zehn).toBeGreaterThan(0);
    expect(zehn).toBeLessThan(5);
    expect(zwanzig).toBeGreaterThan(zehn);
    expect(zwanzig).toBeLessThan(2 * zehn);
    expect(wert(spielstand({ boni: "alt" }), { spieltagBonus: { spieltage: 10, betrag: 0.5 } }).spieltag).toBe(0);
  });

  it("KI: kleinster Bonus je Spieltag, der die Luecke deckt, nie ueber dem Anteil der Zahlungsbereitschaft", () => {
    const bonus = kiSpieltagBonus(spielstand() as never, { playerId: "p1", kaeuferTeamId: "M1" }, { luecke: 1, zb: 30 })!;
    expect(wert(spielstand(), { spieltagBonus: bonus }).spieltag).toBeGreaterThanOrEqual(1);
    expect(bonus.spieltage * bonus.betrag).toBeLessThanOrEqual(30 * KI_KAEUFER.bonusAnteilMax + 1e-9);
    expect(kiSpieltagBonus(spielstand() as never, { playerId: "p1", kaeuferTeamId: "M1" }, { luecke: 20, zb: 30 })).toBeNull();
  });
});

describe("Buchung", () => {
  it("je Spieltag mit Einsatz genau einmal: zwei Disziplinen zaehlen einmal, ein zweiter Lauf zahlt nicht, nach Neuladen auch nicht", () => {
    let gs: unknown = mitBoni(spielstand(), { spieltagBonus: { spieltage: 5, betrag: 0.4 } });
    dienst.einsaetze = { p1: 2 };
    gs = bucheKlauseln(gs as never, MD[3]!);
    expect(kasse(gs, "M1")).toBe(99.6);
    expect(kasse(gs, "V1")).toBe(50.4);
    expect(bucheKlauseln(gs as never, MD[3]!)).toBe(gs);
    const geladen = JSON.parse(JSON.stringify(gs));
    dienst.einsaetze = { p1: 3 };
    // derselbe Spieltag noch einmal (zweite Disziplin spaeter gebucht): kein zweites Geld
    expect(kasse(bucheKlauseln(geladen, MD[3]!), "M1")).toBe(99.6);
    // naechster Spieltag ohne Einsatz: nichts
    const ohne = bucheKlauseln(bucheKlauseln(geladen, MD[3]!), MD[4]!);
    expect(kasse(ohne, "M1")).toBe(99.6);
  });

  it("hoert an der Obergrenze auf", () => {
    let gs: unknown = mitBoni(spielstand(), { spieltagBonus: { spieltage: 5, betrag: 0.4 } });
    for (let i = 0; i < 8; i += 1) {
      dienst.einsaetze = { p1: i + 1 };
      gs = bucheKlauseln(gs as never, MD[i + 3]!);
    }
    expect(kasse(gs, "M1")).toBeCloseTo(98, 2);
    expect(kasse(gs, "V1")).toBeCloseTo(52, 2);
    expect(gebuchteKlauseln(gs as never)).toHaveLength(5);
    expect(vertraege(gs)[0]!.erledigt).toBe(true);
  });

  it("Weiterverkauf oder Aufloesung: geschuldet bleibt nur, was bis dahin gebucht war", () => {
    let gs: unknown = mitBoni(spielstand(), { einsatzBonus: { einsaetze: 5, betrag: 3 }, spieltagBonus: { spieltage: 10, betrag: 0.4 } });
    dienst.einsaetze = { p1: 1 };
    gs = bucheKlauseln(gs as never, MD[3]!);
    const verkauft = { ...(gs as object), transferHistory: [{ transferType: "sell", playerId: "p1", fromTeamId: "M1", fee: 20, happenedAt: "2026-12-23T00:00:00.000Z" }] };
    dienst.einsaetze = { p1: 9 };
    const danach = bucheKlauseln(verkauft as never, MD[4]!);
    expect(kasse(danach, "M1")).toBe(99.6);
    expect(vertraege(danach).every((v) => v.erledigt)).toBe(true);
    const aufgeloest = bucheKlauseln({ ...(gs as object), rosters: [] } as never, MD[4]!);
    expect(kasse(aufgeloest, "M1")).toBe(99.6);
  });

  it("Einsaetze der Vorsaison (Schnappschuss) loesen nichts aus", () => {
    let gs: unknown = mitBoni(spielstand(), { einsatzBonus: { einsaetze: 5, betrag: 3 }, spieltagBonus: { spieltage: 10, betrag: 0.4 } });
    dienst.einsaetze = { p1: 14 };
    dienst.schnappschuss = true;
    gs = bucheKlauseln(gs as never, MD[3]!);
    expect(kasse(gs, "M1")).toBe(100);
  });

  it("beide Boni stehen bei beiden Seiten im Kontoauszug", () => {
    let gs: unknown = mitBoni(spielstand(), { einsatzBonus: { einsaetze: 5, betrag: 3 }, spieltagBonus: { spieltage: 10, betrag: 0.4 } });
    dienst.einsaetze = { p1: 5 };
    gs = bucheKlauseln(gs as never, MD[3]!);
    const auszuege = buildKontoauszuege(gs as never, "season-2");
    const zeilen = (teamId: string) => auszuege.get(teamId)!.zeilen.filter((z) => z.art === "einsatz_bonus").map((z) => z.betrag).sort((a, b) => a - b);
    expect(zeilen("M1")).toEqual([-3, -0.4]);
    expect(zeilen("V1")).toEqual([0.4, 3]);
  });
});

describe("Offene Boni in den Finanzen", () => {
  it("nennt Stand, Hoechstbetrag bis Saisonende und was noch offen ist; nur der Zahler rechnet damit", () => {
    let gs: unknown = mitBoni(spielstand(), { einsatzBonus: { einsaetze: 10, betrag: 3 }, spieltagBonus: { spieltage: 30, betrag: 0.4 } });
    dienst.einsaetze = { p1: 2 };
    gs = bucheKlauseln(gs as never, MD[3]!);
    const [einmal, jeSpieltag] = offeneBoniFuer(gs as never, "M1");
    expect(einmal).toMatchObject({ rolle: "zahlt", offen: 3, bisSaisonende: 3, stand: "2 von 10 Einsätzen" });
    // 3 Spieltage gewertet, 17 offen: hoechstens 17 weitere Zahlungen in dieser Saison, 29 insgesamt
    expect(jeSpieltag).toMatchObject({ rolle: "zahlt", offen: 11.6, bisSaisonende: 6.8, stand: "1 von 30 Spieltagen" });
    expect(boniZahlungBisSaisonende(gs as never, "M1")).toBeCloseTo(9.8, 2);
    expect(offeneBoniFuer(gs as never, "V1").map((b) => b.rolle)).toEqual(["bekommt", "bekommt"]);
    expect(boniZahlungBisSaisonende(gs as never, "V1")).toBe(0);
  });

  it("rechnet hoechstens einen Einsatz je Spieltag: was mehr Einsaetze braucht, wird diese Saison nicht faellig", () => {
    // 3 Spieltage gewertet, 17 offen: 20 Einsaetze sind nicht mehr zu schaffen, 10 schon.
    const zuViel = mitBoni(spielstand(), { einsatzBonus: { einsaetze: 20, betrag: 3 } });
    const machbar = mitBoni(spielstand(), { einsatzBonus: { einsaetze: 10, betrag: 3 } });
    expect(offeneBoniFuer(zuViel as never, "M1")[0]).toMatchObject({ offen: 3, bisSaisonende: 0 });
    expect(offeneBoniFuer(machbar as never, "M1")[0]).toMatchObject({ offen: 3, bisSaisonende: 3 });
  });
});
