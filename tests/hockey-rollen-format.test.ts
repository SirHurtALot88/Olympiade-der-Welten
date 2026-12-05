/**
 * HOCKEY-ROLLEN JE SPIELTAG (28.11., lib/resolve/hockey-rollen.ts, docs/design/hockey-rollen-bau-28-11.md).
 *
 * Neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg OLY_HOCKEY_ROLLEN=alt fuer neue
 * Saisons, Notbremse `alt-sofort` ab dem naechsten gewerteten Spieltag; gebuchte Spieltage behalten ihre Regel. Der Kader-
 * Umschlag traegt Torwart- und Rollen-Regel in einem Wert, der Eingabe-Hash aendert sich nur mit der Rollen-Regel.
 */
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";

import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  hockeyFormatFuer,
  hockeyRollenFuer,
  hockeyRollenSchalter,
  hockeyRollenStempelNachLaden,
  stempleHockeyRollen,
} from "@/lib/resolve/hockey-rollen";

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

const SCHALTER = ["OLY_HOCKEY_ROLLEN", "NEXT_PUBLIC_OLY_HOCKEY_ROLLEN", "OLY_HOCKEY_TORWART", "NEXT_PUBLIC_OLY_HOCKEY_TORWART"] as const;
const vorher = Object.fromEntries(SCHALTER.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of SCHALTER) {
    if (vorher[k] === undefined) delete process.env[k];
    else process.env[k] = vorher[k];
  }
});
const leer = () => { for (const k of SCHALTER) delete process.env[k]; };

describe("Hockey-Rollen: Schalter", () => {
  it("Vorgabe ist 'rollen'; alt/neu/aus = Rueckweg; alt-sofort = Notbremse", () => {
    leer();
    expect(hockeyRollenSchalter()).toEqual({ regel: "rollen", sofort: false });
    for (const w of ["alt", "neu", "aus", "0", "ALT"]) {
      process.env.OLY_HOCKEY_ROLLEN = w;
      expect(hockeyRollenSchalter(), w).toEqual({ regel: "neu", sofort: false });
    }
    process.env.OLY_HOCKEY_ROLLEN = "alt-sofort";
    expect(hockeyRollenSchalter()).toEqual({ regel: "neu", sofort: true });
    process.env.NEXT_PUBLIC_OLY_HOCKEY_ROLLEN = "rollen";
    expect(hockeyRollenSchalter().regel).toBe("rollen");
  });
});

describe("Hockey-Rollen: Stempel", () => {
  it("neues Spiel (nichts gewertet): Regel 'rollen' ab Saison 1", () => {
    leer();
    const g = stempleHockeyRollen(spielstand([])) as unknown as { seasonState: { hockeyRollen: unknown } };
    expect(g.seasonState.hockeyRollen).toEqual({ seasonId: "s1", wechsel: [{ ab: null, format: "rollen" }] });
    for (const id of IDS) expect(hockeyRollenFuer(g as never, id)).toBe("rollen");
  });

  it("laufender Spielstand ohne Stempel: die ganze Saison 'neu', erst der Saisonwechsel bringt 'rollen'", () => {
    leer();
    const g = stempleHockeyRollen(spielstand(["md-1", "md-2"]));
    for (const id of IDS) expect(hockeyRollenFuer(g, id)).toBe("neu");
    const neu = stempleHockeyRollen(spielstand([], { hockeyRollen: (g as any).seasonState.hockeyRollen }, "s2"));
    expect(hockeyRollenFuer(neu, "md-1")).toBe("rollen");
  });

  it("Rueckweg 'alt' wirkt erst ab der naechsten Saison; die laufende Saison behaelt ihre Regel", () => {
    leer();
    const s1 = stempleHockeyRollen(spielstand([]));
    process.env.OLY_HOCKEY_ROLLEN = "alt";
    const weiter = stempleHockeyRollen(spielstand(["md-1"], { hockeyRollen: (s1 as any).seasonState.hockeyRollen }));
    for (const id of IDS) expect(hockeyRollenFuer(weiter, id)).toBe("rollen");
    const s2 = stempleHockeyRollen(spielstand([], {}, "s2"));
    expect(hockeyRollenFuer(s2, "md-1")).toBe("neu");
  });

  it("Notbremse 'alt-sofort': ab dem naechsten gewerteten Spieltag; gebuchte Spieltage behalten 'rollen'", () => {
    leer();
    const s1 = stempleHockeyRollen(spielstand([]));
    process.env.OLY_HOCKEY_ROLLEN = "alt-sofort";
    const g = stempleHockeyRollen(spielstand(["md-1", "md-2"], { hockeyRollen: (s1 as any).seasonState.hockeyRollen }));
    expect((g as any).seasonState.hockeyRollen.wechsel).toEqual([{ ab: null, format: "rollen" }, { ab: "md-3", format: "neu" }]);
    expect(hockeyRollenFuer(g, "md-1")).toBe("rollen");
    expect(hockeyRollenFuer(g, "md-2")).toBe("rollen");
    expect(hockeyRollenFuer(g, "md-3")).toBe("neu");
    expect(stempleHockeyRollen(g)).toBe(g);
  });

  it("rein und nur fuer Battle-Spielstaende", () => {
    leer();
    const manager = spielstand([], {}, "s1", "manager");
    expect(stempleHockeyRollen(manager)).toBe(manager);
    const g = stempleHockeyRollen(spielstand([]));
    expect(stempleHockeyRollen(g)).toBe(g);
    expect(hockeyRollenStempelNachLaden({ seasonState: null, season: null } as never)).toBeNull();
  });
});

describe("Hockey-Rollen: Umschlag, Hash, Buchung", () => {
  it("der Umschlag traegt Torwart- und Rollen-Regel in einem Wert", () => {
    leer();
    expect(hockeyFormatFuer(spielstand([]), "md-1")).toBe("rollen");
    expect(arenaFormatByDisciplineId(spielstand([]), "md-1", "hockey")).toMatchObject({ hockey: "rollen", spielzeit: "kurz" });
    // Laufender Spielstand von vor dem 28.11.: Torwart-Regel ohne Rollen.
    expect(arenaFormatByDisciplineId(spielstand(["md-1"]), "md-2", "hockey")).toMatchObject({ hockey: "neu", spielzeit: "alt" });
    // Torwart-Rueckweg schaltet beides ab.
    process.env.OLY_HOCKEY_TORWART = "alt";
    expect(hockeyFormatFuer(spielstand([]), "md-1")).toBe("alt");
  });

  it("Anker je Regel: 'rollenAlt' liest die Anker von vor der Rollen-Regel, der Standard die neuen", async () => {
    const { ppSkalaAnker } = await import("@/lib/resolve/pp-skala");
    const { ergebnisSkalaAnker } = await import("@/lib/resolve/ergebnis-skala");
    const kal = JSON.parse(readFileSync("data/generated/pp-skala-kalibrierung.json", "utf8")).disziplinen;
    for (const g of [2, 3, 4, 6]) {
      expect(ppSkalaAnker("hockey", g, "rollenAlt")).toEqual(expect.objectContaining({ rTop: kal.hockeyRollenAlt.feldgroessen[g].rTop }));
      expect(ppSkalaAnker("hockey", g)).toEqual(expect.objectContaining({ rTop: kal.hockey.feldgroessen[g].rTop }));
    }
    const e = JSON.parse(readFileSync("data/generated/ergebnis-skala-kalibrierung.json", "utf8")).disziplinen.hockey;
    expect(ergebnisSkalaAnker("hockey", "duell", 6, "rollenAlt")!.knoten).toEqual(e.duellRollenAlt.feldgroessen["6"].knoten);
    expect(ergebnisSkalaAnker("hockey", "duell", 6)!.knoten).toEqual(e.duell.feldgroessen["6"].knoten);
    expect(e.duell.feldgroessen["6"].knoten).not.toEqual(e.duellRollenAlt.feldgroessen["6"].knoten);
  });

  it("Eingabe-Hash, Anker und Stempelkette sind verdrahtet", () => {
    const hash = readFileSync("lib/battle/arena-eingabe-hash.ts", "utf8");
    expect(hash).toMatch(/hockeyFormatFuer\(input\.gameState, input\.matchdayId\) === "rollen" \? \{ hockeyRollen: "rollen" \} : \{\}/);
    const apply = readFileSync("lib/resolve/legacy-matchday-result-apply-service.ts", "utf8");
    expect(apply).toMatch(/stempleHockeyRollen\(stempleBreakingFormat\(/);
    const laden = readFileSync("lib/persistence/save-repository.ts", "utf8");
    expect(laden).toMatch(/stempleHockeyRollen\(stempleBreakingFormat\(/);
    const engine = readFileSync("lib/resolve/legacy-matchday-resolve-engine.ts", "utf8");
    expect(engine).toMatch(/hockeyFormatFuer\(base\.gameState, base\.matchdayId\) === "neu"\s*\?\s*"rollenAlt"/);
    const punkte = readFileSync("lib/resolve/arena-pp-referenz.ts", "utf8");
    expect(punkte).toMatch(/input\.disciplineId === "hockey" && regel === "neu"\s*\?\s*"rollenAlt"/);
    const hud = readFileSync("app/foundation/battle-arena/ArenaHudErlebnis.tsx", "utf8");
    // Seit dem Hockey-Shootout (29.11.) ueber hockeyRegelFuer (= hockeyFormatFuer, im Shootout "shootout").
    expect(hud).toMatch(/hockey(Format|Regel)Fuer\(gameState, matchdayId\)/);
    const team = readFileSync("lib/resolve/battle-mode-arena-team-points.ts", "utf8");
    expect(team).toMatch(/hockey(Format|Regel)Fuer\(gameState, matchdayId\)/);
  });
});
