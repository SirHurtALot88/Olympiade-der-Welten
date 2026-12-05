/**
 * BASKETBALL-REGEL "DEFENSE" JE SPIELTAG (28.11., lib/resolve/basketball-regel.ts, docs/design/basketball-bau-28-11.md).
 *
 * Neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg OLY_BASKETBALL_REGEL=puste fuer neue
 * Saisons, Notbremse `puste-sofort` ab dem naechsten gewerteten Spieltag; gebuchte Spieltage behalten ihre Regel. Der Kader-
 * Umschlag traegt Puste- und Defense-Regel in einem Wert, der Eingabe-Hash aendert sich nur mit der Defense-Regel.
 */
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";

import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  basketballFormatFuer,
  basketballRegelFuer,
  basketballRegelSchalter,
  basketballRegelStempelNachLaden,
  stempleBasketballRegel,
} from "@/lib/resolve/basketball-regel";

// FORMAT-VARIANTEN JE SPIEL (29.11., lib/resolve/format-varianten.ts): diese Datei prueft den Weg einer Saison OHNE Ziehung je
// Spiel (laufende Saison beim Einfuehren bzw. Rueckweg OLY_FORMAT_VARIANTEN=aus) -- dort gilt alles hier unveraendert. Die Ziehung
// je Spiel prueft tests/format-varianten-29-11.test.ts.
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

function spielstand(gebucht: string[], extra: Record<string, unknown> = {}, seasonId = "s1", gameMode = "battle") {
  return {
    scenarioMeta: { gameMode },
    season: { id: seasonId, matchdayIds: IDS },
    seasonState: {
      seasonId,
      matchdayResults: gebucht.map((matchdayId) => ({ seasonId, matchdayId })),
      ...extra,
    },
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

describe("Basketball-Regel: Schalter", () => {
  it("Vorgabe ist 'defense'; puste/alt/aus = Rueckweg; puste-sofort = Notbremse", () => {
    leer();
    expect(basketballRegelSchalter()).toEqual({ regel: "defense", sofort: false });
    for (const w of ["puste", "alt", "aus", "0", "PUSTE"]) {
      process.env.OLY_BASKETBALL_REGEL = w;
      expect(basketballRegelSchalter(), w).toEqual({ regel: "puste", sofort: false });
    }
    process.env.OLY_BASKETBALL_REGEL = "puste-sofort";
    expect(basketballRegelSchalter()).toEqual({ regel: "puste", sofort: true });
    process.env.NEXT_PUBLIC_OLY_BASKETBALL_REGEL = "defense";
    expect(basketballRegelSchalter().regel).toBe("defense");
  });
});

describe("Basketball-Regel: Stempel", () => {
  it("neues Spiel (nichts gewertet): Regel 'defense' ab Saison 1", () => {
    leer();
    const g = stempleBasketballRegel(spielstand([])) as unknown as { seasonState: { basketballRegel: unknown } };
    expect(g.seasonState.basketballRegel).toEqual({ seasonId: "s1", wechsel: [{ ab: null, format: "defense" }] });
    for (const id of IDS) expect(basketballRegelFuer(g as never, id)).toBe("defense");
  });

  it("laufender Spielstand ohne Stempel: die ganze Saison 'puste', erst der Saisonwechsel bringt 'defense'", () => {
    leer();
    const g = stempleBasketballRegel(spielstand(["md-1", "md-2"]));
    for (const id of IDS) expect(basketballRegelFuer(g, id)).toBe("puste");
    // Neue Saison: der Stempel der alten Saison zaehlt nicht, nichts gewertet -> 'defense'.
    const neu = stempleBasketballRegel(spielstand([], { basketballRegel: (g as any).seasonState.basketballRegel }, "s2"));
    expect(basketballRegelFuer(neu, "md-1")).toBe("defense");
  });

  it("Rueckweg 'puste' wirkt erst ab der naechsten Saison; die laufende Saison behaelt ihre Regel", () => {
    leer();
    const s1 = stempleBasketballRegel(spielstand([]));
    process.env.OLY_BASKETBALL_REGEL = "puste";
    const weiter = stempleBasketballRegel(spielstand(["md-1"], { basketballRegel: (s1 as any).seasonState.basketballRegel }));
    for (const id of IDS) expect(basketballRegelFuer(weiter, id)).toBe("defense");
    const s2 = stempleBasketballRegel(spielstand([], {}, "s2"));
    expect(basketballRegelFuer(s2, "md-1")).toBe("puste");
  });

  it("Notbremse 'puste-sofort': ab dem naechsten gewerteten Spieltag; gebuchte Spieltage behalten 'defense'", () => {
    leer();
    const s1 = stempleBasketballRegel(spielstand([]));
    process.env.OLY_BASKETBALL_REGEL = "puste-sofort";
    const g = stempleBasketballRegel(spielstand(["md-1", "md-2"], { basketballRegel: (s1 as any).seasonState.basketballRegel }));
    expect((g as any).seasonState.basketballRegel.wechsel).toEqual([{ ab: null, format: "defense" }, { ab: "md-3", format: "puste" }]);
    expect(basketballRegelFuer(g, "md-1")).toBe("defense");
    expect(basketballRegelFuer(g, "md-2")).toBe("defense");
    expect(basketballRegelFuer(g, "md-3")).toBe("puste");
    // Idempotent.
    expect(stempleBasketballRegel(g)).toBe(g);
  });

  it("rein und nur fuer Battle-Spielstaende", () => {
    leer();
    const manager = spielstand([], {}, "s1", "manager");
    expect(stempleBasketballRegel(manager)).toBe(manager);
    const g = stempleBasketballRegel(spielstand([]));
    expect(stempleBasketballRegel(g)).toBe(g);
    expect(basketballRegelStempelNachLaden({ seasonState: null, season: null } as never)).toBeNull();
  });
});

describe("Basketball-Regel: Umschlag, Hash, Buchung", () => {
  it("der Umschlag traegt Puste- und Defense-Regel in einem Wert", () => {
    leer();
    expect(basketballFormatFuer(spielstand([]), "md-1")).toBe("defense");
    expect(arenaFormatByDisciplineId(spielstand([]), "md-1", "basketball")).toMatchObject({ basketball: "defense", spielzeit: "kurz" });
    // Laufender Spielstand von vor dem 28.11.: Puste-Regel ohne Defense.
    expect(arenaFormatByDisciplineId(spielstand(["md-1"]), "md-2", "basketball")).toMatchObject({ basketball: "neu", spielzeit: "alt" });
    // Puste-Rueckweg schaltet beides ab.
    process.env.OLY_BASKETBALL_PUSTE = "alt";
    expect(basketballFormatFuer(spielstand([]), "md-1")).toBe("alt");
  });

  it("Anker je Regel: 'defenseAlt' liest die Anker von vor der Defense-Regel, der Standard die neuen", async () => {
    const { ppSkalaAnker } = await import("@/lib/resolve/pp-skala");
    const { ergebnisSkalaAnker } = await import("@/lib/resolve/ergebnis-skala");
    const kal = JSON.parse(readFileSync("data/generated/pp-skala-kalibrierung.json", "utf8")).disziplinen;
    for (const g of [4, 5, 6]) {
      expect(ppSkalaAnker("basketball", g, "defenseAlt")).toEqual(expect.objectContaining({ rTop: kal.basketballDefenseAlt.feldgroessen[g].rTop }));
      expect(ppSkalaAnker("basketball", g)).toEqual(expect.objectContaining({ rTop: kal.basketball.feldgroessen[g].rTop }));
    }
    const e = JSON.parse(readFileSync("data/generated/ergebnis-skala-kalibrierung.json", "utf8")).disziplinen.basketball;
    expect(ergebnisSkalaAnker("basketball", "duell", 6, "defenseAlt")!.knoten).toEqual(e.duellDefenseAlt.feldgroessen["6"].knoten);
    expect(ergebnisSkalaAnker("basketball", "duell", 6)!.knoten).toEqual(e.duell.feldgroessen["6"].knoten);
    expect(e.duell.feldgroessen["6"].knoten).not.toEqual(e.duellDefenseAlt.feldgroessen["6"].knoten);
  });

  it("Eingabe-Hash, Anker und Stempelkette sind verdrahtet", () => {
    const hash = readFileSync("lib/battle/arena-eingabe-hash.ts", "utf8");
    expect(hash).toMatch(/basketballFormatFuer\(input\.gameState, input\.matchdayId\) === "defense" \? \{ basketballRegel: "defense" \} : \{\}/);
    const apply = readFileSync("lib/resolve/legacy-matchday-result-apply-service.ts", "utf8");
    expect(apply).toMatch(/stempleBasketballRegel\(stempleBasketballPuste\(/);
    const laden = readFileSync("lib/persistence/save-repository.ts", "utf8");
    expect(laden).toMatch(/stempleBasketballRegel\(stempleBasketballPuste\(/);
    const engine = readFileSync("lib/resolve/legacy-matchday-resolve-engine.ts", "utf8");
    expect(engine).toMatch(/basketballFormatFuer\(base\.gameState, base\.matchdayId\) === "neu"\s*\?\s*"defenseAlt"/);
    // Seit 28.11. (#1779) liegt die eine PP-Rechenstelle in arena-pp-referenz.ts; Buchung und Arena-HUD lesen sie beide.
    const punkte = readFileSync("lib/resolve/arena-pp-referenz.ts", "utf8");
    expect(punkte).toMatch(/input\.disciplineId === "basketball" && regel === "neu"\s*\?\s*"defenseAlt"/);
    const hud = readFileSync("app/foundation/battle-arena/ArenaHudErlebnis.tsx", "utf8");
    expect(hud).toMatch(/basketballFormatFuer\(gameState, matchdayId\)/);
  });
});
