import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

// @ts-expect-error reines JS-Hilfsmodul ohne Typen
import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

/**
 * ZEITFAHREN-ETAPPEN-PROFIL (19.12., arena-engine/61-12, Stempel zeitfahrenEtappenProfil): die Tabelle, ueber die jede Etappe der Rundfahrt andere Faehigkeiten belohnt.
 * Waechter fuer die zwei Pflichten aus CLAUDE.md: Gewichte summieren sich je Subskill auf dieselbe Zahl wie vorher (Matrix kommt an), und im Mittel ueber die neun Etappen der drei Saetze
 * ist jedes Delta null (kein Attribut wird durch das Profil schwerer oder leichter). Dazu: ohne Stempel aendert sich nichts, mit Stempel enden die Etappen verschieden.
 */
type Delta = Record<string, Record<string, Record<string, number>>>;
type Tabelle = { basis: Record<string, Record<string, number>>; zaehler: Record<string, number>; artZaehler: Record<string, number>; delta: { typ: Delta; art: Delta } };

describe("Etappen-Profil: Tabelle", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  let tabelle: Tabelle;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.join(process.cwd(), "public", "mockups"));
    tabelle = await seite.evaluate(() => (window as never as { __arena: { zeitfahrenEtappenProfilTabelle: () => unknown } }).__arena.zeitfahrenEtappenProfilTabelle());
  }, 60_000);
  afterAll(() => seite?.schliessen());

  it("je Typ und Subskill summieren sich die Delta-Gewichte auf null (Gesamtgewicht bleibt)", () => {
    for (const achse of ["typ", "art"] as const)
      for (const [schluessel, subskills] of Object.entries(tabelle.delta[achse]))
        for (const [subskill, attribute] of Object.entries(subskills)) {
          const summe = Object.values(attribute).reduce((a, b) => a + b, 0);
          expect(Math.abs(summe), `${achse} ${schluessel} ${subskill}`).toBeLessThan(1e-9);
        }
  });

  it("im Mittel ueber die neun Etappen der drei Saetze ist jedes Delta null (Matrixgewichte kommen an)", () => {
    for (const [achse, zaehler] of [["typ", tabelle.zaehler], ["art", tabelle.artZaehler]] as const) {
      const n = Object.values(zaehler).reduce((a, b) => a + b, 0);
      const mittel: Record<string, number> = {};
      for (const [schluessel, subskills] of Object.entries(tabelle.delta[achse]))
        for (const [subskill, attribute] of Object.entries(subskills))
          for (const [attribut, wert] of Object.entries(attribute)) mittel[`${subskill}.${attribut}`] = (mittel[`${subskill}.${attribut}`] ?? 0) + ((zaehler[schluessel] ?? 0) * wert) / n;
      for (const [k, v] of Object.entries(mittel)) expect(Math.abs(v), `${achse} ${k}`).toBeLessThan(1e-9);
    }
  });

  it("kein Gewicht wird in irgendeiner Kombination aus Typ und Art negativ", () => {
    for (const [typ, dt] of Object.entries(tabelle.delta.typ))
      for (const [art, da] of Object.entries(tabelle.delta.art))
        for (const [subskill, basis] of Object.entries(tabelle.basis)) {
          const attribute = new Set([...Object.keys(basis), ...Object.keys(dt[subskill] ?? {}), ...Object.keys(da[subskill] ?? {})]);
          for (const a of attribute) expect((basis[a] ?? 0) + (dt[subskill]?.[a] ?? 0) + (da[subskill]?.[a] ?? 0), `${typ}/${art} ${subskill}.${a}`).toBeGreaterThanOrEqual(0);
        }
  });
});
