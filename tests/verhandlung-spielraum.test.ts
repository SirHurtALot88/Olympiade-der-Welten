/**
 * VERHANDLUNG MIT VERDECKTEM SPIELRAUM (Stempel `verhandlungSpielraum`, Doku `docs/regeln/verhandlung-spielraum.md`): Schmerzgrenze unter dem Wunschpreis je Klub, Gegenangebot bewegt sich
 * Runde fuer Runde, Vorliebe Geld jetzt oder Raten, Zaehler je Saison, Rueckweg, Zeitversatz der Raten.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  preis: { ok: true, richtpreis: 70, marktwert: 70, richtpreisNormal: 70, sicht: null } as Record<string, unknown>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({ verkaeuferPreis: () => dienst.preis }));

import { bessereAngebotNach, legeAngebotAn, verhandlungsWunschFuer, verwalteAngebote } from "@/lib/market/angebot-vorgang";
import {
  SPIELRAUM,
  hash01,
  spielraumFuer,
  verhandlungsKontext,
  verhandlungsUrteil,
  verkaeuferVorliebe,
} from "@/lib/market/angebot-verhandlung";
import { alleVerkaeuferSaetze, vorliebeHinweis } from "@/lib/market/angebot-verhandlung-text";
import { verhandlungsZaehlerFuer } from "@/lib/market/verhandlung-zaehler";
import { abloeseSaisonNr, ersteRateSaisonFuerAngebot, ratenAnteilDerSaison } from "@/lib/finance/abloese-raten";
import { ratenBarwert } from "@/lib/finance/abloese-raten";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", extra: Record<string, unknown> = {}) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...extra });

function spielstand(opt: { aktuell?: number; spielraum?: "neu" | "alt" | null; raten?: boolean; cashV?: number; resolved?: boolean } = {}) {
  const aktuell = opt.aktuell ?? 4;
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: opt.resolved ? "resolved" : "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      verhandlungGeduld: stempel("neu", { ursprung: "neu" }),
      ...(opt.spielraum === null ? {} : { verhandlungSpielraum: stempel(opt.spielraum ?? "neu", { ursprung: "neu" }) }),
      ...(opt.raten ? { abloeseRaten: stempel("neu", { ursprung: "neu" }) } : {}),
      kaufVormerkungen: [],
      angebote: [],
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

type Rec = {
  id: string;
  status: string;
  grund?: string | null;
  betrag: number;
  gegenBetrag?: number | null;
  gegenSofort?: number | null;
  gegenRaten?: number | null;
  letztes?: boolean | null;
  runde?: number | null;
  geduld?: number | null;
  verhandlungForderung?: number | null;
};
const liste = (gs: unknown) => (gs as { seasonState: { angebote: Rec[] } }).seasonState.angebote;

/** Der verdeckte Spielraum von V1 gegenueber M1 fuer p1 in diesem Spielstand (Kassenlage komfortabel, ohne Druck). */
const SPIELRAUM_V1 = spielraumFuer({ lage: "komfortabel", druck: false, verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2" });
const SCHMERZ = 70 * (1 - SPIELRAUM_V1);

function runde(gs: never, betrag: number, opt: { nachbessern?: string } = {}) {
  const r = opt.nachbessern
    ? bessereAngebotNach(gs, "M1", opt.nachbessern, { betrag })
    : legeAngebotAn(gs, { kaeuferTeamId: "M1", playerId: "p1", betrag });
  if (!r.ok) throw new Error(`runde: ${r.grund}`);
  return verwalteAngebote(r.gameState, { abschluss: false, saveId: null });
}

afterEach(() => {
  dienst.preis = { ok: true, richtpreis: 70, marktwert: 70, richtpreisNormal: 70, sicht: null };
});

describe("Spielraum (rein, ohne Wuerfel)", () => {
  it("hash01 ist stabil und liegt zwischen 0 und 1", () => {
    expect(hash01("abc")).toBe(hash01("abc"));
    expect(hash01("abc")).not.toBe(hash01("abd"));
    for (const t of ["", "a", "klub:T1", "x".repeat(200)]) {
      const h = hash01(t);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });

  it("der Spielraum liegt immer zwischen 0,5 und 10 %, ist je Klub verschieden und waechst mit Geldnot und Abgabedruck", () => {
    const werte = Array.from({ length: 40 }, (_, i) => spielraumFuer({ lage: "normal", druck: false, verkaeuferTeamId: `T${i}`, kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2" }));
    for (const w of werte) {
      expect(w).toBeGreaterThanOrEqual(SPIELRAUM.min);
      expect(w).toBeLessThanOrEqual(SPIELRAUM.max);
    }
    expect(new Set(werte).size).toBeGreaterThan(20);
    const basis = { verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2" };
    expect(spielraumFuer({ ...basis, lage: "geldnot", druck: false })).toBeGreaterThan(spielraumFuer({ ...basis, lage: "komfortabel", druck: false }));
    expect(spielraumFuer({ ...basis, lage: "normal", druck: true })).toBeGreaterThan(spielraumFuer({ ...basis, lage: "normal", druck: false }));
    // Dieselbe Eingabe gibt denselben Spielraum (kein Wuerfel).
    expect(spielraumFuer({ ...basis, lage: "normal", druck: false })).toBe(spielraumFuer({ ...basis, lage: "normal", druck: false }));
  });

  it("kein fester 97-%-Trick: 97 % vom Wunschpreis werden nur von manchen Klubs angenommen", () => {
    const gs = spielstand();
    const angenommen = Array.from({ length: 40 }, (_, i) => {
      const kontext = verhandlungsKontext({ neu: true, richtpreis: 100, kasse: 50, jahresgehalt: 100, verkaeuferTeamId: `T${i}`, kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2", druck: false });
      return verhandlungsUrteil(gs, { betrag: 97, richtpreis: 100, lage: kontext.lage, geduld: 100, kontext }).art === "annehmen";
    });
    expect(angenommen.some(Boolean)).toBe(true);
    expect(angenommen.some((a) => !a)).toBe(true);
  });

  it("bis zur Schmerzgrenze Annahme, darueber ein Gegenangebot zwischen Schmerzgrenze und Wunschpreis, nie der volle Preis auf einmal", () => {
    const gs = spielstand();
    const kontext = verhandlungsKontext({ neu: true, richtpreis: 100, kasse: 50, jahresgehalt: 100, verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2", druck: false });
    const s = kontext.spielraum;
    const schmerz = 100 * (1 - s);
    expect(verhandlungsUrteil(gs, { betrag: schmerz + 0.01, richtpreis: 100, lage: kontext.lage, geduld: 100, kontext }).art).toBe("annehmen");
    const u = verhandlungsUrteil(gs, { betrag: 100 * (1 - s - 0.05), richtpreis: 100, lage: kontext.lage, geduld: 100, kontext });
    expect(u.art).toBe("gegenangebot");
    if (u.art !== "gegenangebot") return;
    expect(u.gegen.betrag).toBeGreaterThanOrEqual(schmerz - 1e-9);
    expect(u.gegen.betrag).toBeLessThan(100);
  });

  it("das Gegenangebot bewegt sich von Runde zu Runde auf den Kaeufer zu und erreicht nie weniger als die Schmerzgrenze; das Gegenangebot selbst wird angenommen", () => {
    const gs = spielstand();
    const kontext = verhandlungsKontext({ neu: true, richtpreis: 100, kasse: 50, jahresgehalt: 100, verkaeuferTeamId: "V9", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2", druck: true });
    const schmerz = 100 * (1 - kontext.spielraum);
    let forderung: number | null = null;
    let letzte = Infinity;
    for (let i = 0; i < 6; i += 1) {
      const gebot = schmerz - 3;
      const u = verhandlungsUrteil(gs, { betrag: gebot, richtpreis: 100, lage: kontext.lage, geduld: 100, kontext, vorherForderung: forderung });
      if (u.art !== "gegenangebot" && u.art !== "letztes") break;
      expect(u.forderung!).toBeGreaterThanOrEqual(schmerz - 1e-9);
      expect(u.forderung!).toBeLessThanOrEqual(letzte + 1e-9);
      letzte = u.forderung!;
      forderung = u.forderung!;
      // Wer das Gegenangebot bietet, bekommt Annahme.
      expect(verhandlungsUrteil(gs, { betrag: u.gegen.betrag, richtpreis: 100, lage: kontext.lage, geduld: 100, kontext, vorherForderung: forderung }).art).toBe("annehmen");
    }
    expect(letzte).toBeLessThan(100);
  });

  it("schwindende Geduld macht den Verkaeufer haerter: gleiche Lage, weniger Nachgeben; leere Geduld gibt das letzte Angebot knapp ueber der Schmerzgrenze", () => {
    const gs = spielstand();
    const kontext = verhandlungsKontext({ neu: true, richtpreis: 100, kasse: 50, jahresgehalt: 100, verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2", druck: false });
    const gebot = 100 * (1 - kontext.spielraum - 0.03);
    const frisch = verhandlungsUrteil(gs, { betrag: gebot, richtpreis: 100, lage: kontext.lage, geduld: 100, kontext });
    const muede = verhandlungsUrteil(gs, { betrag: gebot, richtpreis: 100, lage: kontext.lage, geduld: 45, kontext });
    expect(frisch.art).toBe("gegenangebot");
    expect(muede.art).toBe("gegenangebot");
    if (frisch.art !== "gegenangebot" || muede.art !== "gegenangebot") return;
    expect(muede.forderung!).toBeGreaterThanOrEqual(frisch.forderung!);
    const leer = verhandlungsUrteil(gs, { betrag: gebot, richtpreis: 100, lage: kontext.lage, geduld: 5, kontext });
    expect(leer.art).toBe("letztes");
    if (leer.art !== "letztes") return;
    expect(leer.forderung!).toBeGreaterThanOrEqual(100 * (1 - kontext.spielraum) - 1e-9);
    expect(leer.forderung!).toBeLessThanOrEqual(100 * (1 - kontext.spielraum * SPIELRAUM.letztesAnteil) + 1e-9);
  });

  it("weit unter dem Wunsch: letztes Angebot, noch weiter: Scheitern (Baender liegen ueber dem Spielraum)", () => {
    const gs = spielstand();
    const kontext = verhandlungsKontext({ neu: true, richtpreis: 100, kasse: 50, jahresgehalt: 100, verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2", druck: false });
    const s = kontext.spielraum;
    expect(verhandlungsUrteil(gs, { betrag: 100 * (1 - s - SPIELRAUM.mittelPlus - 0.02), richtpreis: 100, lage: kontext.lage, geduld: 100, kontext }).art).toBe("letztes");
    expect(verhandlungsUrteil(gs, { betrag: 100 * (1 - s - SPIELRAUM.letztesPlus - 0.02), richtpreis: 100, lage: kontext.lage, geduld: 100, kontext }).art).toBe("scheitert");
  });

  it("Rueckweg: ohne den Stempel gilt die feste Toleranz und das Gegenangebot ist der volle Richtpreis", () => {
    const gs = spielstand();
    const kontext = verhandlungsKontext({ neu: false, richtpreis: 100, kasse: 50, jahresgehalt: 100, verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2", druck: true });
    expect(kontext.spielraum).toBe(0.03);
    expect(kontext.vorliebe).toBe("neutral");
    const u = verhandlungsUrteil(gs, { betrag: 94, richtpreis: 100, lage: kontext.lage, geduld: 100, kontext });
    expect(u.art).toBe("gegenangebot");
    if (u.art !== "gegenangebot") return;
    expect(u.gegen).toEqual({ betrag: 100, sofort: 100, raten: 0 });
  });
});

describe("Vorliebe des Klubs: Geld jetzt oder Raten", () => {
  it("Geldnot und knappe Kasse wollen Geld jetzt, reiche und mittlere Klubs sind je nach Wesen verschieden, ein Klub bleibt bei seiner Vorliebe", () => {
    expect(verkaeuferVorliebe("geldnot", "T1")).toBe("cash");
    expect(verkaeuferVorliebe("knapp", "T1")).toBe("cash");
    const reich = new Set(Array.from({ length: 60 }, (_, i) => verkaeuferVorliebe("komfortabel", `T${i}`)));
    expect(reich.has("raten")).toBe(true);
    expect(reich.has("cash")).toBe(true);
    const mitte = new Set(Array.from({ length: 60 }, (_, i) => verkaeuferVorliebe("normal", `T${i}`)));
    expect(mitte.size).toBe(3);
    expect(verkaeuferVorliebe("normal", "T7")).toBe(verkaeuferVorliebe("normal", "T7"));
  });

  it("Raten sind einem Geld-jetzt-Klub weniger wert als einem Raten-Klub: strengerer Satz, Gebot mit Raten bekommt eine hoehere Gegenforderung", () => {
    const gs = spielstand({ raten: true });
    const finde = (v: "cash" | "raten") => {
      for (let i = 0; i < 200; i += 1) {
        const k = verhandlungsKontext({ neu: true, richtpreis: 100, kasse: 80, jahresgehalt: 100, verkaeuferTeamId: `K${i}`, kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2", druck: false });
        if (k.vorliebe === v) return k;
      }
      throw new Error("keine Vorliebe gefunden");
    };
    const cash = finde("cash");
    const raten = finde("raten");
    expect(cash.satz).toBeGreaterThan(raten.satz);
    const z = ratenAnteilDerSaison(gs, { betrag: 100, raten: 4, sofort: 20, ersteRateSaison: ersteRateSaisonFuerAngebot(gs) }).zerlegung;
    const nr = abloeseSaisonNr("season-2");
    expect(ratenBarwert(z, nr, cash.satz)).toBeLessThan(ratenBarwert(z, nr, raten.satz));
  });

  it("der Hinweis nennt die Vorliebe in einem Satz, ohne Zahl; neutral sagt nichts; Geldnot nennt Sofortzahlung", () => {
    expect(vorliebeHinweis("cash", false, "T1")).toMatch(/Geld|Bargeld|bald/);
    expect(vorliebeHinweis("raten", false, "T1")).toMatch(/Raten|Saisons|Jahre/);
    expect(vorliebeHinweis("neutral", false, "T1")).toBeNull();
    expect(vorliebeHinweis("cash", true, "T1")).toMatch(/sofort/);
    for (const satz of alleVerkaeuferSaetze()) expect(satz).not.toMatch(/\d/);
    expect(vorliebeHinweis("cash", false, "T1")).toBe(vorliebeHinweis("cash", false, "T1"));
  });

  it("der Wunsch (Route `wunsch`) liefert Vorliebe, Satz und Hinweis; ohne Stempel neutral ohne Hinweis", () => {
    const mit = verhandlungsWunschFuer(spielstand({ raten: true, cashV: 0 }), "M1", "p1");
    expect(mit.ok).toBe(true);
    if (!mit.ok) return;
    expect(mit.vorliebe).toBe("cash");
    expect(mit.hinweis).toMatch(/sofort/);
    const ohne = verhandlungsWunschFuer(spielstand({ spielraum: "alt", raten: true, cashV: 0 }), "M1", "p1");
    expect(ohne.ok).toBe(true);
    if (!ohne.ok) return;
    expect(ohne.vorliebe).toBe("neutral");
    expect(ohne.hinweis).toBeNull();
  });
});

describe("Verhandlung ueber mehrere Runden im Vorgang", () => {
  it("zwei Gebote knapp unter der Schmerzgrenze: erst Gegenangebot, dann naeher dran; die Forderung wird gemerkt, der Zaehler zaehlt", () => {
    const gebot1 = Math.floor((SCHMERZ - 1.5) * 2) / 2;
    const nach1 = runde(spielstand(), gebot1);
    const a1 = liste(nach1)[0]!;
    expect(a1.status).toBe("gegenforderung");
    expect(a1.gegenBetrag!).toBeLessThan(70);
    expect(a1.gegenBetrag!).toBeGreaterThanOrEqual(SCHMERZ - 1e-9);
    expect(a1.verhandlungForderung).toBeGreaterThanOrEqual(SCHMERZ - 1e-9);

    const gebot2 = Math.min(a1.gegenBetrag! - 0.5, Math.floor((SCHMERZ - 0.5) * 2) / 2);
    const nach2 = runde(nach1 as never, Math.max(gebot2, gebot1 + 0.5), { nachbessern: a1.id });
    const a2 = liste(nach2)[0]!;
    expect(a2.runde).toBe(2);
    if (a2.status === "gegenforderung") {
      expect(a2.gegenBetrag!).toBeLessThanOrEqual(a1.gegenBetrag! + 1e-9);
      expect(a2.verhandlungForderung!).toBeLessThanOrEqual(a1.verhandlungForderung! + 1e-9);
    }
    const z = verhandlungsZaehlerFuer(nach2 as never);
    expect(z.angebote).toBe(1);
    expect(z.runden).toBe(2);
    expect(z.gegenangebot + z.letztes + z.angenommen).toBe(2);
  });

  it("Annahme, Absage und Scheitern landen im Zaehler; Scheitern setzt die Sperre", () => {
    const angenommen = runde(spielstand(), 70);
    expect(liste(angenommen)[0]!.status).toBe("angenommen");
    expect(verhandlungsZaehlerFuer(angenommen as never)).toMatchObject({ angebote: 1, runden: 1, angenommen: 1, gescheitert: 0 });
    const gescheitert = runde(spielstand(), 20);
    expect(liste(gescheitert)[0]).toMatchObject({ status: "abgelehnt", grund: "verhandlung_geplatzt" });
    expect(verhandlungsZaehlerFuer(gescheitert as never)).toMatchObject({ angebote: 1, runden: 1, gescheitert: 1, angenommen: 0 });
  });

  it("ohne den Stempel (Rueckweg) zaehlt nichts und das Gegenangebot ist der volle Richtpreis", () => {
    const alt = runde(spielstand({ spielraum: "alt" }), 62);
    const a = liste(alt)[0]!;
    expect(a.status).toBe("gegenforderung");
    expect(a.gegenBetrag).toBe(70);
    expect(verhandlungsZaehlerFuer(alt as never)).toMatchObject({ angebote: 0, runden: 0 });
    const ohneMarke = runde(spielstand({ spielraum: null }), 62);
    expect(liste(ohneMarke)[0]!.gegenBetrag).toBe(70);
  });
});

describe("Raten-Zeitversatz (Abzinsung bei Antwort gegen Ausfuehrung)", () => {
  it("vor der Mitte (Antwort) und im Fenster nach der Mitte (Ausfuehrung) faellt die erste Rate in dieselbe Saison", () => {
    const antwort = spielstand({ aktuell: 4, raten: true });
    const ausfuehrung = spielstand({ aktuell: 11, raten: true });
    expect(ersteRateSaisonFuerAngebot(antwort)).toBe(3);
    expect(ersteRateSaisonFuerAngebot(ausfuehrung)).toBe(3);
    const z = (gs: never) => ratenAnteilDerSaison(gs, { betrag: 60, raten: 3, sofort: 30, ersteRateSaison: ersteRateSaisonFuerAngebot(gs) });
    expect(z(antwort).zerlegung.raten.map((r) => r.saison)).toEqual(z(ausfuehrung).zerlegung.raten.map((r) => r.saison));
    expect(z(antwort).dieseSaison).toBe(30);
    // Der alte Weg (erste Rate dieser Saison, solange die Mitte aussteht) rechnete vor der Mitte anders als im Fenster.
    expect(ratenAnteilDerSaison(antwort, { betrag: 60, raten: 3, sofort: 30 }).dieseSaison).toBe(40);
    expect(ratenAnteilDerSaison(ausfuehrung, { betrag: 60, raten: 3, sofort: 30 }).dieseSaison).toBe(30);
  });

  it("derselbe Barwert bei Antwort und Ausfuehrung", () => {
    const antwort = spielstand({ aktuell: 4, raten: true });
    const ausfuehrung = spielstand({ aktuell: 11, raten: true });
    const barwert = (gs: never) => ratenBarwert(ratenAnteilDerSaison(gs, { betrag: 60, raten: 3, sofort: 30, ersteRateSaison: ersteRateSaisonFuerAngebot(gs) }).zerlegung, 2, 0.12);
    expect(barwert(antwort)).toBe(barwert(ausfuehrung));
  });
});
