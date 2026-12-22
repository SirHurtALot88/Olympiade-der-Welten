import { describe, expect, it } from "vitest";
import { LOHN_FAKTOR_LAND } from "@/lib/schatten/lohn-land";
import { gehaltZiel, mitLohnKurve, schattenJahresabschluss, schattenNachruecken, type LandLohn } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { KontinentId, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const landLohn = (treu: boolean): LandLohn => ({
  forderung: () => 2,
  fuellJeMw: 0.1,
  handgeld: (_id, gehalt) => 0.4 * gehalt,
  loyal: () => treu,
  wunschLaufzeit: () => 4,
});

/** Ein Klub mit einem Star (MW 80) und elf Mitspielern (MW 20), der Star laeuft aus. */
function abschluss(kontinent: KontinentId, treu: boolean, seed: string) {
  const stamm = SCHATTEN_STAMM.find((s) => s.kontinent === kontinent && s.ligaStufe === 1)!;
  const mws = new Map<string, number>([["star", 80]]);
  // Sein heutiges Gehalt ist schon das neue Ziel, sonst gaebe der Klub ihn als zu teuer von selbst ab.
  const spieler = [{ p: "star", g: 2 * LOHN_FAKTOR_LAND[kontinent], e: 1 }];
  for (let i = 0; i < 11; i += 1) {
    mws.set(`m-${i}`, 20);
    spieler.push({ p: `m-${i}`, g: 2, e: 5 });
  }
  const welt: SchattenWeltDaten = { version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [{ id: stamm.id, k: kontinent, liga: 1, kasse: 500, spieler }], verlauf: [] };
  const ergebnis = mitLohnKurve(
    null,
    () => schattenJahresabschluss({ welt, stamm: SCHATTEN_STAMM, mwVon: (id) => mws.get(id), freiePool: [], besetzt: new Set(), unserBestes6: 300, faktor: 1, saison: 1, seed, geldKreislauf: "neu", bremse: "neu" }),
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    landLohn(treu),
  );
  return ergebnis.welt.teams[0]!.spieler.find((v) => v.p === "star");
}

/** Ein Saatwert, bei dem der Klub den Star behalten WILL (mit treuem Star bleibt er). */
const seedMitAngebot = (kontinent: KontinentId) => Array.from({ length: 50 }, (_, i) => `s-${i}`).find((seed) => abschluss(kontinent, true, seed))!;

describe("auslandLohn: der Spieler entscheidet bei der Verlaengerung mit", () => {
  it("treuer Star bleibt, zur neuen Forderung mal Laenderfaktor und auf seine Wunschlaufzeit", () => {
    const star = abschluss("VES", true, seedMitAngebot("VES"));
    expect(star).toMatchObject({ g: 1.3, e: 5 });
  });

  it("untreuer Star in Vesperia sagt ab, weil anderswo deutlich mehr gezahlt wird", () => {
    expect(abschluss("VES", false, seedMitAngebot("VES"))).toBeUndefined();
  });

  it("in Aurelien sagt er nicht ab, dort zahlt niemand deutlich mehr", () => {
    expect(abschluss("AUR", false, seedMitAngebot("AUR"))).toBeDefined();
  });

  it("ohne Lohn je Land bleibt die alte Formel", () => {
    expect(gehaltZiel(50, "VES", "star")).toBeGreaterThan(5);
  });
});

describe("auslandLohn: nach dem Fenster rueckt nach, wer noch Plaetze offen hat", () => {
  const stamm = SCHATTEN_STAMM.find((s) => s.kontinent === "AUR" && s.ligaStufe === 1)!;
  const spieler = Array.from({ length: 12 }, (_, i) => ({ p: `m-${i}`, g: 2, e: 5 }));
  const welt: SchattenWeltDaten = { version: 1, angelegtNach: 0, letzterAbschluss: 1, teams: [{ id: stamm.id, k: "AUR", liga: 1, kasse: 500, spieler }], verlauf: [] };
  const freiePool = Array.from({ length: 10 }, (_, i) => ({ id: `frei-${i}`, mw: 5 }));
  const rechne = (lohn: LandLohn | null) =>
    mitLohnKurve(
      null,
      () => schattenNachruecken({ welt, stamm: SCHATTEN_STAMM, freiePool, saison: 1, kennung: "1:ende", seed: "s", bremse: "neu" }),
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      lohn,
    );

  it("fuellt bis zum Zielkader, wenn das Budget reicht", () => {
    const ergebnis = rechne(landLohn(true));
    const kader = ergebnis.teams[0]!.spieler;
    expect(kader.length).toBeGreaterThan(12);
    expect(kader.length).toBeLessThanOrEqual(18);
    expect(ergebnis.teams[0]!.kasse).toBeLessThan(500);
  });

  it("ohne Lohn je Land aendert sich nichts", () => {
    expect(rechne(null)).toBe(welt);
  });
});
