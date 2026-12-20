/**
 * BASKETBALL-REGEL "RANG" (07.12., lib/resolve/basketball-regel.ts, docs/design/basketball-rho-sym-07-12.md).
 *
 * Die Defense-Regel plus Rangtreue-Paket (Rebound-Gerangel naeher an der Eignung, Beteiligungsboden nur fuer
 * Unterbeteiligte). Neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel; Rueckweg
 * OLY_BASKETBALL_REGEL=defense, Notbremse `defense-sofort`. Gebuchte Spieltage behalten ihre Regel (Anker `rangAlt`).
 */
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  basketballFormatFuer,
  basketballRangAltAnker,
  basketballRegelFuer,
  basketballRegelSchalter,
  stempleBasketballRegel,
} from "@/lib/resolve/basketball-regel";

const formatVariantenVorher = { s: process.env.OLY_FORMAT_VARIANTEN, b: process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN };
beforeAll(() => {
  process.env.OLY_FORMAT_VARIANTEN = "aus";
  delete process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN;
});
afterAll(() => {
  if (formatVariantenVorher.s === undefined) delete process.env.OLY_FORMAT_VARIANTEN;
  else process.env.OLY_FORMAT_VARIANTEN = formatVariantenVorher.s;
  if (formatVariantenVorher.b !== undefined) process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN = formatVariantenVorher.b;
});

const IDS = ["md-1", "md-2", "md-3", "md-4"];
function spielstand(gebucht: string[], extra: Record<string, unknown> = {}, seasonId = "s1") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: IDS },
    seasonState: { seasonId, matchdayResults: gebucht.map((matchdayId) => ({ seasonId, matchdayId })), ...extra },
  } as never;
}
const SCHALTER = ["OLY_BASKETBALL_REGEL", "NEXT_PUBLIC_OLY_BASKETBALL_REGEL", "OLY_BASKETBALL_PUSTE", "NEXT_PUBLIC_OLY_BASKETBALL_PUSTE"] as const;
const vorher = Object.fromEntries(SCHALTER.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of SCHALTER) {
    if (vorher[k] === undefined) delete process.env[k];
    else process.env[k] = vorher[k];
  }
});
const leer = () => { for (const k of SCHALTER) delete process.env[k]; };
const stempel = (g: unknown) => (g as { seasonState: { basketballRegel: unknown } }).seasonState.basketballRegel;

describe("Basketball-Regel 'rang': Schalter und Stempel", () => {
  it("Vorgabe 'rang'; 'defense' = Rueckweg, 'defense-sofort' = Notbremse dorthin", () => {
    leer();
    expect(basketballRegelSchalter()).toEqual({ regel: "rang", sofort: false });
    process.env.OLY_BASKETBALL_REGEL = "defense";
    expect(basketballRegelSchalter()).toEqual({ regel: "defense", sofort: false });
    process.env.OLY_BASKETBALL_REGEL = "defense-sofort";
    expect(basketballRegelSchalter()).toEqual({ regel: "defense", sofort: true });
  });

  it("laufende Saison mit Stempel 'defense' behaelt ihn; erst die naechste Saison bekommt 'rang'", () => {
    leer();
    const alt = { seasonId: "s1", wechsel: [{ ab: null, format: "defense" }] };
    const weiter = stempleBasketballRegel(spielstand(["md-1"], { basketballRegel: alt }));
    expect(stempel(weiter)).toEqual(alt);
    for (const id of IDS) expect(basketballRegelFuer(weiter, id)).toBe("defense");
    const s2 = stempleBasketballRegel(spielstand([], { basketballRegel: alt }, "s2"));
    expect(basketballRegelFuer(s2, "md-1")).toBe("rang");
    expect(basketballFormatFuer(s2, "md-1")).toBe("rang");
  });

  it("Rueckweg 'defense' wirkt ab der naechsten Saison", () => {
    leer();
    const s1 = stempleBasketballRegel(spielstand([]));
    process.env.OLY_BASKETBALL_REGEL = "defense";
    const weiter = stempleBasketballRegel(spielstand(["md-1"], { basketballRegel: stempel(s1) }));
    for (const id of IDS) expect(basketballRegelFuer(weiter, id)).toBe("rang");
    expect(basketballRegelFuer(stempleBasketballRegel(spielstand([], {}, "s2")), "md-1")).toBe("defense");
  });

  it("Notbremse 'defense-sofort': ab dem naechsten gewerteten Spieltag, gebuchte behalten 'rang'; nie von 'puste' nach vorn", () => {
    leer();
    const s1 = stempleBasketballRegel(spielstand([]));
    process.env.OLY_BASKETBALL_REGEL = "defense-sofort";
    const g = stempleBasketballRegel(spielstand(["md-1", "md-2"], { basketballRegel: stempel(s1) }));
    expect((stempel(g) as { wechsel: unknown }).wechsel).toEqual([{ ab: null, format: "rang" }, { ab: "md-3", format: "defense" }]);
    expect(basketballRegelFuer(g, "md-2")).toBe("rang");
    expect(basketballRegelFuer(g, "md-3")).toBe("defense");
    expect(stempleBasketballRegel(g)).toBe(g);
    // Ein Spielstand auf "puste" wird von "defense-sofort" nicht nach vorn geschoben.
    const puste = { seasonId: "s1", wechsel: [{ ab: null, format: "puste" }] };
    const p = stempleBasketballRegel(spielstand(["md-1"], { basketballRegel: puste }));
    expect(stempel(p)).toEqual(puste);
  });
});

describe("Basketball-Regel 'rang': Anker, Hash, Motor", () => {
  it("Anker: 'rangAlt' liest die Anker der Regel 'defense', der Standard die neuen", async () => {
    const { ppSkalaAnker } = await import("@/lib/resolve/pp-skala");
    const { ergebnisSkalaAnker } = await import("@/lib/resolve/ergebnis-skala");
    const kal = JSON.parse(readFileSync("data/generated/pp-skala-kalibrierung.json", "utf8")).disziplinen;
    for (const g of [4, 5, 6]) {
      expect(ppSkalaAnker("basketball", g, "rangAlt")).toEqual(expect.objectContaining({ rTop: kal.basketballRangAlt.feldgroessen[g].rTop }));
      expect(ppSkalaAnker("basketball", g)).toEqual(expect.objectContaining({ rTop: kal.basketball.feldgroessen[g].rTop }));
    }
    const e = JSON.parse(readFileSync("data/generated/ergebnis-skala-kalibrierung.json", "utf8")).disziplinen.basketball;
    expect(ergebnisSkalaAnker("basketball", "duell", 6, "rangAlt")!.knoten).toEqual(e.duellRangAlt.feldgroessen["6"].knoten);
    expect(ergebnisSkalaAnker("basketball", "duell", 6)!.knoten).toEqual(e.duell.feldgroessen["6"].knoten);
  });

  it("Hash, PP-Variante und E1-Variante kennen 'rang' bzw. 'rangAlt'", () => {
    const hash = readFileSync("lib/battle/arena-eingabe-hash.ts", "utf8");
    expect(hash).toMatch(/=== "rang" \? \{ basketballRegel: "rang" \} : \{\}/);
    const punkte = readFileSync("lib/resolve/arena-pp-referenz.ts", "utf8");
    expect(punkte).toMatch(/input\.disciplineId === "basketball" && regel === "defense"\s*\?\s*"rangAlt"/);
    const engine = readFileSync("lib/resolve/legacy-matchday-resolve-engine.ts", "utf8");
    expect(engine).toMatch(/disciplineId === "basketball" && basketballRangAltAnker\(base\.gameState, base\.matchdayId\)\s*\?\s*"rangAlt"/);
    // Reihenfolge: der rangAlt-Zweig steht vor dem spielzeitAlt-Zweig, darf ihn aber nur ohne alte Spielzeit ueberholen (Helfer unten).
    expect(engine.indexOf('"rangAlt"')).toBeLessThan(engine.indexOf('? "spielzeitAlt"'));
  });

  it("E1-Anker: 'defense' mit alter Spielzeit bucht wie vor 'rang' die spielzeitAlt-Anker, nicht rangAlt (Review S1)", () => {
    leer();
    const defense = { seasonId: "s1", wechsel: [{ ab: null, format: "defense" }] };
    const rang = { seasonId: "s1", wechsel: [{ ab: null, format: "rang" }] };
    const altZeit = { seasonId: "s1", regel: "alt" };
    const kurzZeit = { seasonId: "s1", regel: "kurz" };
    const g = (regel: unknown, zeit: unknown) => spielstand(["md-1"], { basketballRegel: regel, spielzeitRegel: zeit, basketballPuste: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }] } });
    // Altkombination: Defense + alte Spielzeit -> kein rangAlt (die Kette faellt weiter auf spielzeitAlt).
    expect(basketballFormatFuer(g(defense, altZeit), "md-2")).toBe("defense");
    expect(basketballRangAltAnker(g(defense, altZeit), "md-2")).toBe(false);
    // Defense + neue Spielzeit -> rangAlt.
    expect(basketballRangAltAnker(g(defense, kurzZeit), "md-2")).toBe(true);
    // Rang -> Standard bzw. spielzeitAlt, nie rangAlt.
    expect(basketballRangAltAnker(g(rang, kurzZeit), "md-2")).toBe(false);
    expect(basketballRangAltAnker(g(rang, altZeit), "md-2")).toBe(false);
  });

  it("Motor: Umschlag 'defense' schaltet das Paket ab, fehlend/'rang' schaltet es ein; Lesestellen nur ueber bbRang", () => {
    const modul = readFileSync("arena-engine/31-05-basketball-puste-defense.js", "utf8");
    expect(modul).toMatch(/const BB_RANG_KONSTANTE=\{an:true, rebKappa:5, bodenNach:60\}/);
    expect(modul).toMatch(/return f==="defense"\?false:BB_RANG\.an;/);
    expect(modul).toMatch(/bbRang=\(bbR&&bbRangAn\(\)\)\?BB_RANG:null;/);
    const wurf = readFileSync("arena-engine/34-01-feldspiel-live-ballaktion-wurf.js", "utf8");
    expect(wurf).toMatch(/\(fsT-\(BB_ANGESPIELT\.get\(m\)\|\|0\)\)>=bbRang\.bodenNach\?zusatz:0/);
    const schritt = readFileSync("arena-engine/34-03-feldspiel-live-bewegung-schritt.js", "utf8");
    // REBOUND KRAFT (19.12.): das Gewicht liest `bbRebWert(k)`, ohne Regel exakt `k.ZWEITCHANCE`.
    expect(schritt).toMatch(/losGewicht\(bbRebWert\(k\),bbRang\?bbRang\.rebKappa:undefined\)/);
  });
});
