/**
 * VERHANDLUNG MIT GEDULD (Stempel `verhandlungGeduld`, Doku `docs/regeln/verhandlung-geduld.md`): Urteil ohne Wuerfel (annehmen, Gegenangebot, letztes Angebot, Scheitern),
 * Geduld und Sperre je Paar, mehrere Runden ueber `legeAngebotAn` / `verwalteAngebote` / `bessereAngebotNach`, Rueckweg, Ton der Saetze.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  preis: { ok: true, richtpreis: 70, marktwert: 70, richtpreisNormal: 70, sicht: null } as Record<string, unknown>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({ verkaeuferPreis: () => dienst.preis }));

import {
  antworteAufGegenforderung,
  bessereAngebotNach,
  legeAngebotAn,
  verhandlungsWunschFuer,
  verwalteAngebote,
} from "@/lib/market/angebot-vorgang";
import {
  REGLER,
  VERHANDLUNG,
  aufRaster,
  schreibeVerhandlungsStand,
  verhandlungsStandFuer,
  verhandlungsUrteil,
  verhandlungsWunsch,
} from "@/lib/market/angebot-verhandlung";
import { alleVerkaeuferSaetze, verkaeuferSpruch } from "@/lib/market/angebot-verhandlung-text";
import { ratenBarwert, abzinsungssatz, ratenAnteilDerSaison, abloeseSaisonNr } from "@/lib/finance/abloese-raten";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", extra: Record<string, unknown> = {}) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...extra });

function spielstand(opt: { aktuell?: number; geduld?: "neu" | "alt"; raten?: boolean; cashV?: number; extra?: Record<string, unknown> } = {}) {
  const aktuell = opt.aktuell ?? 4;
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      verhandlungGeduld: stempel(opt.geduld ?? "neu", { ursprung: "neu" }),
      ...(opt.raten ? { abloeseRaten: stempel("neu", { ursprung: "neu" }) } : {}),
      kaufVormerkungen: [],
      angebote: [],
      ...(opt.extra ?? {}),
    },
    rosters: [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
      { id: "r-p2", playerId: "p2", teamId: "V1", contractLength: 2 },
      { id: "r-p4", playerId: "p4", teamId: "M1", contractLength: 3 },
    ],
    teams: [
      { teamId: "M1", name: "Team M1", cash: 500, humanControlled: true },
      { teamId: "V1", name: "Team V1", cash: opt.cashV ?? 50, humanControlled: false },
    ],
    players: ["p1", "p2", "p4"].map((id) => ({ id, name: id, marketValue: 70 })),
    transferHistory: [],
    logs: [],
  } as never;
}

type Rec = { id: string; status: string; grund?: string | null; betrag: number; gegenBetrag?: number | null; gegenSofort?: number | null; gegenRaten?: number | null; letztes?: boolean | null; runde?: number | null; geduld?: number | null; reserviert: number };
const liste = (gs: unknown) => (gs as { seasonState: { angebote: Rec[] } }).seasonState.angebote;

function bieteUndAntworte(gs: never, betrag: number, extra: { raten?: number; sofort?: number } = {}) {
  const r = legeAngebotAn(gs, { kaeuferTeamId: "M1", playerId: "p1", betrag, ...extra });
  if (!r.ok) throw new Error(`anlegen: ${r.grund}`);
  return verwalteAngebote(r.gameState, { abschluss: false, saveId: null });
}

afterEach(() => {
  delete process.env.OLY_VERHANDLUNG_GEDULD;
  dienst.preis = { ok: true, richtpreis: 70, marktwert: 70, richtpreisNormal: 70, sicht: null };
});

describe("Urteil (rein, ohne Wuerfel)", () => {
  const gs = spielstand();
  const urteil = (betrag: number, extra: { sofort?: number; raten?: number; geduld?: number; vorherBarwert?: number | null; lage?: "komfortabel" | "normal" | "knapp" | "geldnot"; richtpreis?: number } = {}) =>
    verhandlungsUrteil(gs, { betrag, sofort: extra.sofort, raten: extra.raten, richtpreis: extra.richtpreis ?? 70, lage: extra.lage ?? "normal", geduld: extra.geduld ?? 100, vorherBarwert: extra.vorherBarwert ?? null });

  it("Wunsch ist der Richtpreis, aufgerundet auf 0,5, alles sofort", () => {
    expect(verhandlungsWunsch(61.37)).toEqual({ betrag: 61.5, sofort: 61.5, raten: 0 });
    expect(aufRaster(70)).toBe(70);
    expect(REGLER.abloeseSchritt).toBe(0.5);
    expect(REGLER.gehaltSchritt).toBe(0.1);
    expect(REGLER.weiterverkaufProzentSchritt).toBe(5);
  });

  it("kleine Abweichung wird angenommen, auch knapp darunter", () => {
    expect(urteil(70).art).toBe("annehmen");
    expect(urteil(68).art).toBe("annehmen");
    expect(urteil(68).abstand).toBeCloseTo(0.0286, 3);
  });

  it("Gegenangebot bei kleinem und mittlerem Abstand, kostet Geduld, Gegenangebot liegt auf dem Raster und deckt den Richtpreis", () => {
    const klein = urteil(64);
    expect(klein.art).toBe("gegenangebot");
    if (klein.art !== "gegenangebot") return;
    expect(klein.stufe).toBe("klein");
    expect(klein.geduld).toBe(100 - VERHANDLUNG.kostenKlein);
    expect(klein.gegen).toEqual({ betrag: 70, sofort: 70, raten: 0 });
    const mittel = urteil(58);
    expect(mittel.art).toBe("gegenangebot");
    if (mittel.art !== "gegenangebot") return;
    expect(mittel.stufe).toBe("mittel");
    expect(mittel.geduld).toBe(100 - VERHANDLUNG.kostenMittel);
  });

  it("großer Abstand: letztes Angebot; weit daneben: Scheitern", () => {
    expect(urteil(52).art).toBe("letztes");
    expect(urteil(48).art).toBe("scheitert");
    expect(urteil(40).art).toBe("scheitert");
    expect(urteil(10).art).toBe("scheitert");
  });

  it("Chris' Beispiel: 60 in 4 Raten gegen 70 sofort ist kein Gegenangebot mehr (letztes Angebot oder Scheitern), 60 sofort schon", () => {
    const raten = urteil(60, { sofort: 0, raten: 4 });
    expect(["letztes", "scheitert"]).toContain(raten.art);
    expect(urteil(60, { sofort: 60, raten: 0 }).art).toBe("gegenangebot");
  });

  it("Gegenangebot mit Raten behaelt Sofortbetrag und Ratenzahl, hoeherer Gesamtpreis, Barwert deckt den Richtpreis", () => {
    const u = urteil(62, { sofort: 30, raten: 3 });
    expect(u.art).toBe("gegenangebot");
    if (u.art !== "gegenangebot") return;
    expect(u.gegen.sofort).toBe(30);
    expect(u.gegen.raten).toBe(3);
    expect(u.gegen.betrag).toBeGreaterThan(62);
    const z = ratenAnteilDerSaison(gs, { betrag: u.gegen.betrag, raten: u.gegen.raten, sofort: u.gegen.sofort }).zerlegung;
    expect(ratenBarwert(z, abloeseSaisonNr("season-2"), abzinsungssatz("normal"))).toBeGreaterThanOrEqual(70 - 1e-6);
  });

  it("Geldnot: Raten nimmt das Team nicht, es verlangt alles sofort", () => {
    const u = urteil(75, { sofort: 30, raten: 3, lage: "geldnot" });
    expect(u.art).toBe("gegenangebot");
    if (u.art !== "gegenangebot") return;
    expect(u.gegen).toEqual({ betrag: 70, sofort: 70, raten: 0 });
  });

  it("Geduld sinkt Runde fuer Runde; ist sie aufgebraucht, kommt das letzte Angebot", () => {
    let geduld = 100;
    let runden = 0;
    for (; runden < 20; runden += 1) {
      const u = urteil(64, { geduld });
      if (u.art === "letztes") break;
      expect(u.art).toBe("gegenangebot");
      if (u.art === "gegenangebot") geduld = u.geduld;
    }
    expect(runden).toBeGreaterThanOrEqual(5);
    expect(runden).toBeLessThan(15);
  });

  it("ein schlechteres Gebot als zuvor kostet zusaetzlich Geduld", () => {
    const vorher = urteil(64, { geduld: 100 });
    const schlechter = urteil(60, { geduld: 100, vorherBarwert: 64 });
    const gleich = urteil(60, { geduld: 100, vorherBarwert: 58 });
    if (vorher.art !== "gegenangebot" || schlechter.art !== "gegenangebot" || gleich.art !== "gegenangebot") throw new Error("erwartet Gegenangebot");
    expect(schlechter.geduld).toBe(gleich.geduld - VERHANDLUNG.kostenVerschlechterung);
  });

  it("dieselbe Eingabe, dieselbe Antwort", () => {
    expect(urteil(60, { sofort: 20, raten: 2 })).toEqual(urteil(60, { sofort: 20, raten: 2 }));
  });
});

describe("Geduld und Sperre je Paar", () => {
  it("ohne Stand: volle Geduld, keine Sperre; mit Stand erholt sich die Geduld je Spieltag bis 100", () => {
    const gs = spielstand({ aktuell: 4 });
    expect(verhandlungsStandFuer(gs, "M1", "V1")).toEqual({ geduld: 100, sperreRest: 0 });
    const g2 = schreibeVerhandlungsStand(gs, "M1", "V1", { geduld: 30 });
    expect(verhandlungsStandFuer(g2, "M1", "V1")).toEqual({ geduld: 30, sperreRest: 0 });
    const spaeter = { ...g2, season: { ...(g2 as { season: object }).season, currentMatchday: 7 } } as never;
    expect(verhandlungsStandFuer(spaeter, "M1", "V1").geduld).toBe(60);
    const vielSpaeter = { ...g2, season: { ...(g2 as { season: object }).season, currentMatchday: 19 } } as never;
    expect(verhandlungsStandFuer(vielSpaeter, "M1", "V1").geduld).toBe(100);
  });

  it("Sperre zaehlt in Spieltagen herunter", () => {
    const gs = schreibeVerhandlungsStand(spielstand({ aktuell: 4 }), "M1", "V1", { geduld: 30, sperreSpieltage: 3 });
    expect(verhandlungsStandFuer(gs, "M1", "V1").sperreRest).toBe(3);
    const spaeter = { ...gs, season: { ...(gs as { season: object }).season, currentMatchday: 6 } } as never;
    expect(verhandlungsStandFuer(spaeter, "M1", "V1").sperreRest).toBe(1);
    const danach = { ...gs, season: { ...(gs as { season: object }).season, currentMatchday: 7 } } as never;
    expect(verhandlungsStandFuer(danach, "M1", "V1").sperreRest).toBe(0);
  });
});

describe("Verhandlung ueber mehrere Runden", () => {
  it("erstes Gebot nahe am Wunsch: Annahme in einer Runde", () => {
    const gs = bieteUndAntworte(spielstand(), 69);
    expect(liste(gs)[0]!.status).toBe("angenommen");
  });

  it("Gegenangebot, nachbessern, Annahme: Runde 2, Reservierung folgt dem neuen Gebot", () => {
    let gs = bieteUndAntworte(spielstand(), 62);
    let a = liste(gs)[0]!;
    expect(a.status).toBe("gegenforderung");
    expect(a.letztes).toBeFalsy();
    expect(a.runde).toBe(1);
    expect(a.gegenBetrag).toBe(70);
    const nach = bessereAngebotNach(gs, "M1", a.id, { betrag: 68 });
    expect(nach.ok).toBe(true);
    if (!nach.ok) return;
    expect(nach.angebot.status).toBe("offen");
    expect(nach.angebot.runde).toBe(2);
    expect(nach.angebot.reserviert).toBe(68);
    expect(nach.angebot.gegenBetrag).toBeNull();
    gs = verwalteAngebote(nach.gameState, { abschluss: false, saveId: null });
    a = liste(gs)[0]!;
    expect(a.status).toBe("angenommen");
  });

  it("Geduld wird je Antwort im Stand des Paars fortgeschrieben", () => {
    const gs = bieteUndAntworte(spielstand(), 64);
    expect(verhandlungsStandFuer(gs, "M1", "V1").geduld).toBe(100 - VERHANDLUNG.kostenKlein);
  });

  it("grosser Abstand: letztes Angebot, nachbessern geht nicht mehr, annehmen geht, ablehnen sperrt einen Spieltag", () => {
    const gs = bieteUndAntworte(spielstand(), 52);
    const a = liste(gs)[0]!;
    expect(a.status).toBe("gegenforderung");
    expect(a.letztes).toBe(true);
    const nach = bessereAngebotNach(gs, "M1", a.id, { betrag: 60 });
    expect(nach).toEqual({ ok: false, grund: "letztes_angebot" });
    const ja = antworteAufGegenforderung(gs, "M1", a.id, "annehmen");
    expect(ja.ok && ja.angebot.status).toBe("angenommen");
    const nein = antworteAufGegenforderung(gs, "M1", a.id, "ablehnen");
    expect(nein.ok && nein.angebot.grund).toBe("letztes_abgelehnt");
    if (!nein.ok) return;
    expect(verhandlungsStandFuer(nein.gameState, "M1", "V1").sperreRest).toBe(VERHANDLUNG.sperreSpieltageAbgelehnt);
    const wieder = legeAngebotAn(nein.gameState, { kaeuferTeamId: "M1", playerId: "p1", betrag: 70 });
    expect(wieder).toEqual({ ok: false, grund: "verhandlung_gesperrt" });
  });

  it("weit daneben: die Verhandlung scheitert, das Team ist gesperrt (alle Spieler), nach der Sperre geht es wieder", () => {
    const gs = bieteUndAntworte(spielstand(), 20);
    const a = liste(gs)[0]!;
    expect(a.status).toBe("abgelehnt");
    expect(a.grund).toBe("verhandlung_geplatzt");
    expect(a.reserviert).toBe(0);
    const stand = verhandlungsStandFuer(gs, "M1", "V1");
    expect(stand.sperreRest).toBe(VERHANDLUNG.sperreSpieltageAbbruch);
    expect(legeAngebotAn(gs, { kaeuferTeamId: "M1", playerId: "p2", betrag: 70 })).toEqual({ ok: false, grund: "verhandlung_gesperrt" });
    const wunsch = verhandlungsWunschFuer(gs, "M1", "p1");
    expect(wunsch).toMatchObject({ ok: false, grund: "verhandlung_gesperrt", sperreRest: 3 });
    const spaeter = { ...gs, season: { ...(gs as { season: object }).season, currentMatchday: 7 } } as never;
    expect(legeAngebotAn(spaeter, { kaeuferTeamId: "M1", playerId: "p2", betrag: 70 }).ok).toBe(true);
  });

  it("Chris' Beispiel im Vorgang: 60 in 4 Raten gegen 70 sofort scheitert nicht beim ersten Mal gnadenlos, bekommt aber kein normales Gegenangebot", () => {
    const gs = bieteUndAntworte(spielstand({ raten: true }), 60, { raten: 4, sofort: 0 });
    const a = liste(gs)[0]!;
    expect(a.letztes === true || a.grund === "verhandlung_geplatzt").toBe(true);
  });

  it("Wunschvorschlag: Richtpreis, alles sofort, mit Geduld; nicht zu haben wird gemeldet", () => {
    const w = verhandlungsWunschFuer(spielstand(), "M1", "p1");
    expect(w).toMatchObject({ ok: true, richtpreis: 70, wunsch: { betrag: 70, sofort: 70, raten: 0 }, geduld: 100, sperreRest: 0 });
    dienst.preis = { ok: false, grund: "nicht_zu_haben" };
    expect(verhandlungsWunschFuer(spielstand(), "M1", "p1")).toEqual({ ok: false, grund: "nicht_zu_haben" });
  });

  it("Rueckweg alt: keine Runden, kein Wunsch, nachbessern nicht moeglich; die alte Antwort (Gegenforderung in Hoehe des Richtpreises) bleibt", () => {
    const alt = spielstand({ geduld: "alt" });
    const gs = bieteUndAntworte(alt, 62);
    const a = liste(gs)[0]!;
    expect(a.status).toBe("gegenforderung");
    expect(a.runde).toBeUndefined();
    expect(a.letztes).toBeUndefined();
    expect(bessereAngebotNach(gs, "M1", a.id, { betrag: 68 })).toEqual({ ok: false, grund: "regel_aus" });
    expect(verhandlungsWunschFuer(alt, "M1", "p1")).toEqual({ ok: false, grund: "regel_aus" });
    expect(liste(bieteUndAntworte(alt, 20))[0]!.grund).toBe("zu_niedrig");
  });

  it("Notbremse alt-sofort wirkt sofort", () => {
    process.env.OLY_VERHANDLUNG_GEDULD = "alt-sofort";
    expect(verhandlungsWunschFuer(spielstand(), "M1", "p1")).toEqual({ ok: false, grund: "regel_aus" });
  });
});

describe("Ton des Verkaeufers", () => {
  const verboten = /behindert|spast|krüppel|kruppel|mongo|idiot|schwachsinn|retard|autist|blind|taub|lahm/i;

  it("kein Satz beleidigt mit Behinderung oder aehnlichem", () => {
    for (const satz of alleVerkaeuferSaetze()) expect(satz).not.toMatch(verboten);
    expect(alleVerkaeuferSaetze().length).toBeGreaterThan(10);
  });

  it("derselbe Vorgang sagt immer denselben Satz; letztes Angebot, Absage und Abgelehnt haben je eigene Saetze", () => {
    const zahl = (w: number) => w.toFixed(1);
    const basis = { id: "angebot-a", runde: 2, betrag: 50, sofort: null, raten: null, gegenBetrag: 70, gegenSofort: 70, gegenRaten: 0, geduld: 50 };
    const g = verkaeuferSpruch({ ...basis, status: "gegenforderung", grund: null, letztes: false }, zahl);
    expect(g).toContain("70.0 C");
    expect(verkaeuferSpruch({ ...basis, status: "gegenforderung", grund: null, letztes: false }, zahl)).toBe(g);
    expect(verkaeuferSpruch({ ...basis, status: "gegenforderung", grund: null, letztes: true }, zahl)).toMatch(/letzte|einmal|Chance/i);
    expect(verkaeuferSpruch({ ...basis, status: "abgelehnt", grund: "verhandlung_geplatzt", letztes: null }, zahl)).toBeTruthy();
    expect(verkaeuferSpruch({ ...basis, status: "abgelehnt", grund: "letztes_abgelehnt", letztes: null }, zahl)).toContain("dann eben nicht");
    expect(verkaeuferSpruch({ ...basis, status: "offen", grund: null, letztes: null }, zahl)).toBeNull();
  });
});
