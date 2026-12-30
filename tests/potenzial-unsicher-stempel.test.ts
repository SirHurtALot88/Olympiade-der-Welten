import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleAlterRegel } from "@/lib/resolve/alter-regel";
import {
  mindestSpanneFuer,
  mitWahremPotenzial,
  potenzialUnsicherFuer,
  potenzialUnsicherSchalter,
  stemplePotenzialUnsicher,
  stemplePotenzialUnsicherNachLaden,
  stemplePotenzialUnsicherNeuesSpiel,
  wahreSicht,
  zieheFehlendeWahrePotenziale,
} from "@/lib/resolve/potenzial-unsicher";

const ENV = "OLY_POTENZIAL_UNSICHER";
let gemerkt: string | undefined;

function spielstand(saison = "season-1") {
  const ids = Array.from({ length: 60 }, (_, i) => `p${i}`);
  return stempleAlterRegel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: saison, matchdayIds: ["md-1"] },
    seasonState: { seasonId: saison, matchdayResults: [] },
    players: ids.map((id) => ({ id, attributeSheetStats: { power: 40, health: 40, stamina: 40, speed: 40 } })),
    playerPotential: ids.map((id) => ({ playerId: id, hiddenPotentialScore: 80, hiddenAttributeCeiling: { power: 80 } })),
    playerLifecycle: ids.map((id) => ({ playerId: id, alterBasis: 19, basisSaison: 1, verlauf: "normal", entwicklung: "normal" })),
  } as never) as any;
}

const eintraege = (gs: any) => gs.playerPotential as any[];

describe("potenzial-unsicher: Stempel, Rueckweg, Ziehung, Sicht", () => {
  beforeEach(() => {
    gemerkt = process.env[ENV];
    delete process.env[ENV];
  });
  afterEach(() => {
    if (gemerkt === undefined) delete process.env[ENV];
    else process.env[ENV] = gemerkt;
  });

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(potenzialUnsicherSchalter()).toBe("neu");
    for (const wert of ["alt", "aus", "aus-sofort", " ALT "]) {
      process.env[ENV] = wert;
      expect(potenzialUnsicherSchalter()).toBe("alt");
    }
  });

  it("neues Spiel: Stempel mit Marke, Saisonwechsel behaelt `seit`, idempotent", () => {
    const neu = stemplePotenzialUnsicherNeuesSpiel(spielstand(), "save-a");
    expect(neu.seasonState.potenzialUnsicher).toEqual({ seit: "season-1", ursprung: "neu" });
    expect(stemplePotenzialUnsicher(neu, "save-a")).toBe(neu);
    const spaeter = stemplePotenzialUnsicher({ ...neu, season: { ...neu.season, id: "season-2" } }, "save-a");
    expect(spaeter.seasonState.potenzialUnsicher).toEqual({ seit: "season-1", ursprung: "neu" });
    const laufend = spielstand("season-3");
    expect(stemplePotenzialUnsicher(laufend, "save-a")).toBe(laufend);
  });

  it("Laden schaltet nie ein; Schalter alt setzt beim neuen Spiel nichts", () => {
    const alt = spielstand();
    expect(stemplePotenzialUnsicherNachLaden(alt, "save-a")).toBe(alt);
    expect(potenzialUnsicherFuer(alt)).toBe("alt");
    process.env[ENV] = "alt";
    expect(stemplePotenzialUnsicherNeuesSpiel(alt, "save-a")).toBe(alt);
  });

  it("Rueckweg beim Laden: Regel aus, wahre Werte bleiben liegen, und wieder an", () => {
    const neu = stemplePotenzialUnsicherNeuesSpiel(spielstand(), "save-a");
    process.env[ENV] = "alt";
    const zurueck = stemplePotenzialUnsicherNachLaden(neu, "save-a");
    expect(zurueck.seasonState.potenzialUnsicher).toEqual({ seit: "season-1", aus: true, ursprung: "neu" });
    expect(potenzialUnsicherFuer(zurueck)).toBe("alt");
    expect(zurueck.playerPotential).toBe(neu.playerPotential);
    expect(wahreSicht(zurueck)).toBe(zurueck);
    expect(mindestSpanneFuer(zurueck, "p0")).toBe(0);
    delete process.env[ENV];
    const wieder = stemplePotenzialUnsicherNachLaden(zurueck, "save-a");
    expect(wieder.seasonState.potenzialUnsicher).toEqual({ seit: "season-1", ursprung: "neu" });
    expect(wieder.playerPotential).toBe(neu.playerPotential);
  });

  it("Ziehung: wiederholbar je Spielstand und Spieler, idempotent, Schaetzung unveraendert, neue Spieler beim Laden", () => {
    const a = stemplePotenzialUnsicherNeuesSpiel(spielstand(), "save-a");
    const nochmal = stemplePotenzialUnsicherNeuesSpiel(spielstand(), "save-a");
    const b = stemplePotenzialUnsicherNeuesSpiel(spielstand(), "save-b");
    expect(eintraege(nochmal)).toEqual(eintraege(a));
    expect(eintraege(b)).not.toEqual(eintraege(a));
    expect(eintraege(a).every((r) => typeof r.wahresPotenzial === "number" && r.potenzialFall && r.potenzialKlarheit)).toBe(true);
    expect(eintraege(a).every((r) => r.hiddenPotentialScore === 80)).toBe(true);
    expect(zieheFehlendeWahrePotenziale(a, "anderer-save")).toBe(a);

    const mitNeuem = { ...a, playerPotential: eintraege(a).map((r, i) => (i === 0 ? { playerId: r.playerId, hiddenPotentialScore: 80 } : r)) };
    const geladen = stemplePotenzialUnsicherNachLaden(mitNeuem, "save-a");
    expect(eintraege(geladen)[0].wahresPotenzial).toBe(eintraege(a)[0].wahresPotenzial);
  });

  it("wahreSicht / mitWahremPotenzial: gerechnet wird mit dem wahren Wert, zurueck kommen Schaetzung und Lebenslauf", () => {
    const basis = stemplePotenzialUnsicherNeuesSpiel(spielstand(), "save-a");
    const gs = {
      ...basis,
      playerPotential: eintraege(basis).map((r, i) => (i === 0 ? { ...r, wahresPotenzial: 55, potenzialFall: "frueh" } : r)),
    };
    const sicht = wahreSicht(gs) as any;
    expect(eintraege(sicht)[0].hiddenPotentialScore).toBe(55);
    expect(eintraege(sicht)[0].hiddenAttributeCeiling.power).toBe(55);
    expect(sicht.playerLifecycle[0].verlauf).toBe("fruehbluether");

    expect(mitWahremPotenzial(gs, (s) => s)).toBe(gs);
    let gesehen = 0;
    const ergebnis = mitWahremPotenzial(gs, (s: any) => {
      gesehen = s.playerPotential[0].hiddenPotentialScore;
      return { ...s, players: [...s.players] };
    });
    expect(gesehen).toBe(55);
    expect(ergebnis.playerPotential).toBe(gs.playerPotential);
    expect(ergebnis.playerLifecycle).toBe(gs.playerLifecycle);
    expect(eintraege(ergebnis)[0].hiddenPotentialScore).toBe(80);
    expect(ergebnis.playerLifecycle[0].verlauf).toBe("normal");
  });

  it("mindestSpanneFuer: ohne Regel 0, mit Regel mindestens 7", () => {
    expect(mindestSpanneFuer(spielstand(), "p0")).toBe(0);
    expect(mindestSpanneFuer(null, "p0")).toBe(0);
    expect(mindestSpanneFuer(stemplePotenzialUnsicherNeuesSpiel(spielstand(), "save-a"), "p0")).toBeGreaterThanOrEqual(7);
  });
});
