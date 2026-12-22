/**
 * KAUF-ZUSAGE (Chris 22.12., Stempel `kaufZusage`, Doku `docs/regeln/kauf-zusage.md`): auf Spielstand-Attrappen.
 * Mit der Einigung stehen Ablöse und Gehalt fest, der Spieler ist vergeben und das Geld reserviert.
 */
import { describe, expect, it } from "vitest";

import { kaufReserviert, kaufVormerkungenFuer, merkeKaufVor, nimmKaufVormerkungZurueck } from "@/lib/market/kauf-vormerkung";
import {
  kaderMitZusagen,
  zugesagtAnderswo,
  zugesagteSpieler,
  zusageAusVorschau,
  zusageFensterLage,
  zusagenReserviert,
  zusageWannSatz,
  type KaufZusageKonditionen,
} from "@/lib/market/kauf-zusage";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt") => ({ seasonId: "season-2", wechsel: [{ ab: null, format }] });

function spielstand(opt: { aktuell?: number; regel?: "neu" | "alt" } = {}) {
  const aktuell = opt.aktuell ?? 4;
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      transferMitte: stempel("neu"),
      transferWechsel: stempel("neu"),
      transferImmer: stempel("neu"),
      kaufZusage: stempel(opt.regel ?? "neu"),
      kaufVormerkungen: [],
    },
    rosters: [],
    teams: [],
    players: [{ id: "p-frei" }, { id: "p-zwei" }],
    logs: [],
  } as never;
}

const zusage: KaufZusageKonditionen = {
  abloese: 20,
  gehalt: 8,
  jahresGehaelter: [6, 8, 10],
  laufzeit: 3,
  form: "back_loaded",
  klausel: 0,
  handgeld: { klasse: "B", anteil: 0.4, jahresgehalt: 8, laufzeit: 3, betrag: 3, proJahr: 1, aufschlag: 0 } as never,
};

describe("Kauf-Zusage", () => {
  it("reserviert Ablöse plus Handgeld und sperrt den Spieler für andere Teams", () => {
    const a = merkeKaufVor(spielstand(), { teamId: "T1", playerId: "p-frei", kasse: 100, zusage });
    if (!a.ok) throw new Error(a.grund);
    expect(a.vormerkung.reserviert).toBe(23);
    expect(kaufReserviert(a.gameState, "T1")).toBe(23);
    expect(zusagenReserviert(a.gameState, "T1")).toEqual({ kasse: 23, abloese: 20, gehalt: 6, kader: 1 });
    expect(zusagenReserviert(a.gameState, "T1", "p-frei").kader).toBe(0);
    expect(zugesagtAnderswo(a.gameState, "T2", "p-frei")).toBe(true);
    expect(zugesagtAnderswo(a.gameState, "T1", "p-frei")).toBe(false);
    expect([...zugesagteSpieler(a.gameState)]).toEqual(["p-frei"]);
    expect(merkeKaufVor(a.gameState, { teamId: "T2", playerId: "p-frei", kasse: 100, zusage })).toEqual({ ok: false, grund: "player_zugesagt_anderswo" });
    expect(merkeKaufVor(a.gameState, { teamId: "T2", playerId: "p-frei" })).toEqual({ ok: false, grund: "player_zugesagt_anderswo" });
  });

  it("nie mehr zusagen, als die Kasse trägt", () => {
    const a = merkeKaufVor(spielstand(), { teamId: "T1", playerId: "p-frei", kasse: 30, zusage });
    if (!a.ok) throw new Error(a.grund);
    expect(merkeKaufVor(a.gameState, { teamId: "T1", playerId: "p-zwei", kasse: 30, zusage })).toEqual({ ok: false, grund: "budget_reicht_nicht" });
  });

  it("eine bisherige bloße Vormerkung desselben Spielers wird ersetzt, ihr Geld zählt nicht doppelt", () => {
    const vor = merkeKaufVor(spielstand(), { teamId: "T1", playerId: "p-frei", preisSchaetzung: 20, kasse: 25 });
    if (!vor.ok) throw new Error(vor.grund);
    const a = merkeKaufVor(vor.gameState, { teamId: "T1", playerId: "p-frei", kasse: 25, zusage });
    if (!a.ok) throw new Error(a.grund);
    expect(kaufVormerkungenFuer(a.gameState, "T1")).toHaveLength(1);
    expect(kaufReserviert(a.gameState, "T1")).toBe(23);
    expect(merkeKaufVor(a.gameState, { teamId: "T1", playerId: "p-frei", kasse: 25, zusage })).toEqual({ ok: false, grund: "schon_vorgemerkt" });
    const zurueck = nimmKaufVormerkungZurueck(a.gameState, "T1", "p-frei");
    expect(kaufReserviert(zurueck, "T1")).toBe(0);
    expect(zugesagtAnderswo(zurueck, "T2", "p-frei")).toBe(false);
  });

  it("Regel aus: keine Einigung, das Vormerken bleibt wie bisher", () => {
    expect(zusageFensterLage(spielstand({ regel: "alt" }))).toBeNull();
    expect(merkeKaufVor(spielstand({ regel: "alt" }), { teamId: "T1", playerId: "p-frei", kasse: 100, zusage })).toEqual({ ok: false, grund: "regel_aus" });
    expect(merkeKaufVor(spielstand({ regel: "alt" }), { teamId: "T1", playerId: "p-frei" }).ok).toBe(true);
  });

  it("nennt das Fenster, in dem er kommt", () => {
    const frueh = zusageFensterLage(spielstand({ aktuell: 4 }));
    expect(frueh?.fenster).toBe("mitte");
    expect(zusageWannSatz("Er", frueh!)).toBe(`Er kommt zur Saisonmitte, nach Spieltag ${frueh!.nachSpieltag}.`);
    const spaet = zusageFensterLage(spielstand({ aktuell: 15 }));
    expect(spaet).toEqual({ fenster: "wechsel", nachSpieltag: null });
    expect(zusageWannSatz("Sie", spaet!)).toBe("Sie kommt zum Saisonwechsel.");
  });

  it("Kaderplätze: Zugesagte zählen mit, vorgemerkte Verkäufe machen Platz", () => {
    const a = merkeKaufVor(spielstand(), { teamId: "T1", playerId: "p-frei", kasse: 100, zusage });
    if (!a.ok) throw new Error(a.grund);
    expect(kaderMitZusagen(a.gameState, "T1", 16, "p-zwei", true)).toBe(17);
    const mitVerkauf = {
      ...a.gameState,
      rosters: [{ id: "r-weg", teamId: "T1", playerId: "p-weg", contractLength: 2 }],
      seasonState: { ...a.gameState.seasonState, verkaufVormerkungen: [{ teamId: "T1", playerId: "p-weg", seasonId: "season-2" }] },
    } as never;
    expect(kaderMitZusagen(mitVerkauf, "T1", 16, "p-zwei", true)).toBe(16);
    // Ein direkter Kauf ohne Zusagen bleibt wie bisher.
    expect(kaderMitZusagen(spielstand(), "T1", 16, "p-zwei", false)).toBe(16);
  });

  it("hält genau das fest, was die Vorschau zeigt", () => {
    const vorschau = {
      canBuy: true,
      purchasePrice: 20,
      salary: 7,
      offeredSalary: 8,
      gehaltMitKlausel: 8.4,
      contractLength: 2,
      contractShape: "balanced",
      yearlySalarySchedule: [{ salary: 8.4 }, { salary: 8.4 }],
      klausel: { gewaehlt: 1 },
      handgeld: null,
    } as never;
    expect(zusageAusVorschau(vorschau)).toEqual({ abloese: 20, gehalt: 8.4, jahresGehaelter: [8.4, 8.4], laufzeit: 2, form: "balanced", klausel: 1, handgeld: null });
    expect(zusageAusVorschau({ ...(vorschau as object), canBuy: false } as never)).toBeNull();
  });
});
