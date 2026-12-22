/**
 * VERKAEUFER_WICHTIGKEIT (22.12., Stempel `verkaeuferWichtigkeit`, Doku `docs/regeln/verkaeufer-wichtigkeit.md`): Stufen, Aufschlag, Daempfer,
 * Deckel und Stempel (nur neue Spiele, Rueckweg).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { preisMitWichtigkeit, restAnteil, WICHTIGKEIT, wichtigkeitFaktor, wichtigkeitPunktwert, wichtigkeitStufe } from "@/lib/market/spieler-wichtigkeit";
import { stempleVerkaeuferWichtigkeit, stempleVerkaeuferWichtigkeitNeuesSpiel, verkaeuferWichtigkeitAktivFuer } from "@/lib/resolve/verkaeufer-wichtigkeit";

const ENV = ["OLY_VERKAEUFER_WICHTIGKEIT", "NEXT_PUBLIC_OLY_VERKAEUFER_WICHTIGKEIT"] as const;
const gemerkt: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

const ruhig = { restSaisonen: 2, willAbgeben: false, wechsel: "keiner" as const, kasse: "sonst" as const, saisonziel: false };

describe("Wichtigkeit eines Spielers fuer den eigenen Klub", () => {
  it("der Beste ohne Ersatz ist Leistungstraeger, der Letzte Ergaenzung", () => {
    const beste = wichtigkeitPunktwert({ punkteRang: 1, wertRang: 1, ohneErsatz: WICHTIGKEIT.ersatzVoll, liebling: true, kapitaen: false });
    const letzter = wichtigkeitPunktwert({ punkteRang: 12, wertRang: 12, ohneErsatz: 0, liebling: false, kapitaen: false });
    expect(wichtigkeitStufe(beste)).toBe("leistungstraeger");
    expect(wichtigkeitStufe(letzter)).toBe("ergaenzung");
  });

  it("je wichtiger, desto teurer", () => {
    const faktoren = (["ergaenzung", "rotation", "stamm", "leistungstraeger"] as const).map((s) => wichtigkeitFaktor(s, ruhig));
    expect([...faktoren].sort((a, b) => a - b)).toEqual(faktoren);
    expect(faktoren[0]).toBeGreaterThan(1);
    expect(faktoren[3]).toBeGreaterThan(faktoren[0]! + 0.5);
  });

  it("Wechselwunsch, Vertragsende und Geldnot senken den Aufschlag, das Saisonziel hebt ihn, nie ueber den Deckel", () => {
    const basis = wichtigkeitFaktor("leistungstraeger", ruhig);
    for (const grund of [{ wechsel: "willWeg" as const }, { wechsel: "unzufrieden" as const }, { restSaisonen: 1 }, { kasse: "geldnot" as const }, { kasse: "knapp" as const }]) {
      expect(wichtigkeitFaktor("leistungstraeger", { ...ruhig, ...grund })).toBeLessThan(basis);
    }
    const ziel = wichtigkeitFaktor("leistungstraeger", { ...ruhig, saisonziel: true });
    expect(ziel).toBeGreaterThan(basis);
    expect(ziel).toBeLessThanOrEqual(WICHTIGKEIT.faktorMax);
  });

  it("Restlaufzeit: ab zwei Saisons voll, letztes Vertragsjahr die Haelfte, ab Saisonmitte ein Viertel, weich dazwischen", () => {
    expect(restAnteil(4)).toBe(1);
    expect(restAnteil(2)).toBe(1);
    expect(restAnteil(1.5)).toBe(0.75);
    expect(restAnteil(1)).toBe(0.5);
    expect(restAnteil(0.75)).toBe(0.375);
    expect(restAnteil(0.5)).toBe(0.25);
    expect(restAnteil(0)).toBe(0.25);
  });

  it("der Aufschlag sinkt mit der Restlaufzeit, der Richtpreis selbst bleibt unberuehrt", () => {
    expect(wichtigkeitFaktor("leistungstraeger", { ...ruhig, restSaisonen: 3 })).toBe(2.3);
    expect(wichtigkeitFaktor("leistungstraeger", { ...ruhig, restSaisonen: 1 })).toBe(1.65);
    expect(wichtigkeitFaktor("leistungstraeger", { ...ruhig, restSaisonen: 0.5 })).toBe(1.325);
    expect(wichtigkeitFaktor("ergaenzung", { ...ruhig, restSaisonen: 1 })).toBe(1.175);
  });

  it("keine feste Obergrenze: ueber dem Vielfachen des Marktwerts nur noch gedaempft, nie unter dem Richtpreis", () => {
    // darunter unveraendert
    expect(preisMitWichtigkeit(8, 10, 1.6)).toBeCloseTo(12.8, 5);
    // darueber: mehr als die Schwelle (25), deutlich weniger als roh (34,5 bzw. 46)
    const knapp = preisMitWichtigkeit(15, 10, 2.3);
    const weit = preisMitWichtigkeit(20, 10, 2.3);
    expect(knapp).toBeGreaterThan(25);
    expect(knapp).toBeLessThan(34.5);
    expect(weit).toBeGreaterThan(knapp);
    expect(weit).toBeLessThan(46);
    // Richtpreis schon ueber der Schwelle: ein gedaempfter Aufschlag, kein Abschlag
    expect(preisMitWichtigkeit(30, 10, 2.3)).toBeGreaterThan(30);
    expect(preisMitWichtigkeit(30, 10, 1)).toBe(30);
  });
});

describe("verkaeuferWichtigkeit: Stempel, nur neue Spiele, Rueckweg", () => {
  function spielstand(saison = 1, rest: Record<string, unknown> = {}) {
    const id = `season-${saison}`;
    return { scenarioMeta: { gameMode: "battle" }, season: { id, matchdayIds: [`${id}-matchday-1`] }, seasonState: { seasonId: id, matchdayResults: [], ...rest } } as never;
  }

  it("neues Spiel stempelt neu und traegt die Marke weiter; laufender Stand bleibt alt", () => {
    const s1 = stempleVerkaeuferWichtigkeitNeuesSpiel(spielstand());
    expect(verkaeuferWichtigkeitAktivFuer(s1)).toBe(true);
    const marke = (s1 as { seasonState: { verkaeuferWichtigkeit: unknown } }).seasonState.verkaeuferWichtigkeit;
    expect(verkaeuferWichtigkeitAktivFuer(stempleVerkaeuferWichtigkeit(spielstand(2, { verkaeuferWichtigkeit: marke })))).toBe(true);
    expect(verkaeuferWichtigkeitAktivFuer(stempleVerkaeuferWichtigkeit(spielstand(3)))).toBe(false);
  });

  it("Notbremse alt-sofort wirkt sofort", () => {
    const gs = stempleVerkaeuferWichtigkeitNeuesSpiel(spielstand());
    process.env.OLY_VERKAEUFER_WICHTIGKEIT = "alt-sofort";
    expect(verkaeuferWichtigkeitAktivFuer(gs)).toBe(false);
  });
});
