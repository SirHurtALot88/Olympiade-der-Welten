import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";
import { arenaPpsRolle, ppFuerArenaBoxscoreEintrag, resolveArenaPpsReferenz } from "@/lib/resolve/arena-pp-referenz";
import {
  hockeyModusFuer,
  hockeyModusStempelNachLaden,
  hockeyModusUmschlag,
  hockeyRegelFuer,
  hockeyWertungFuer,
  istShootoutSaison,
  shootoutWertungFuerSaison,
  stempleHockeyModus,
} from "@/lib/resolve/hockey-modus";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { wertungsModusFuer, wertungsModusUmschlag } from "@/lib/resolve/wertungs-modus";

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


/**
 * HOCKEY-SHOOTOUT (29.11., docs/design/hockey-shootout-bau-29-11.md).
 *
 *  1. STEMPEL: Saison 1 Feldspiel, Shootout ab Saison 2 etwa jede zweite bis dritte Saison (2, 4, 7, 9, ...), jede dritte
 *     Shootout-Saison Solo-Duelle; laufender Spielstand ab dem naechsten Saisonwechsel; Rueckweg `OLY_HOCKEY_MODUS=feld`,
 *     Notbremse `aus-sofort`; Umschlag `hockeyModus: "shootout"` nur im Shootout (Feldspiel-Umschlag byte-gleich).
 *  2. ANKER UND REFERENZ: C2 `hockeyShootout`, E1 `duellShootout`/`duellShootoutSolo`, PPS-Referenz `feldgroessenShootout`;
 *     der Torwart liest im Shootout die Feldspieler-Skala.
 *  3. MOTOR: der Umschlag schaltet den Shootout; der Feldspiel-Pfad ist bit-identisch (Fingerabdruck `spiele hockey`);
 *     Stand = Tore bzw. gewonnene Duelle (gezeigt = gebucht), Torwart schiesst nicht, Pucks 2,0 m + 1,6 m, keine Spruenge.
 */

const IDS = ["md-1", "md-2", "md-3", "md-4"];
function spielstand(seasonId: string, gebucht: string[] = [], extra: Record<string, unknown> = {}, gameMode = "battle") {
  return {
    scenarioMeta: { gameMode },
    season: { id: seasonId, matchdayIds: IDS },
    seasonState: { seasonId, matchdayResults: gebucht.map((matchdayId) => ({ seasonId, matchdayId })), ...extra },
  } as never;
}
const SCHALTER = ["OLY_HOCKEY_MODUS", "NEXT_PUBLIC_OLY_HOCKEY_MODUS"] as const;
const vorher = Object.fromEntries(SCHALTER.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of SCHALTER) {
    if (vorher[k] === undefined) delete process.env[k];
    else process.env[k] = vorher[k];
  }
});

describe("Hockey-Modus je Saison (Stempel)", () => {
  it("Spielplan: Saison 1 Feldspiel, Shootout in 2, 4, 7, 9, 12, 14; jede dritte Shootout-Saison Solo", () => {
    const shootout = Array.from({ length: 15 }, (_, i) => i + 1).filter((n) => istShootoutSaison(n));
    expect(shootout).toEqual([2, 4, 7, 9, 12, 14]);
    expect(shootout.map((n) => shootoutWertungFuerSaison(n))).toEqual(["team", "team", "solo", "team", "team", "solo"]);
  });

  it("neues Spiel / Saisonwechsel bekommt den Spielplan, eine schon begonnene Saison bleibt Feldspiel", () => {
    expect(hockeyModusFuer(spielstand("season-1"))).toBe("feld");
    expect(hockeyModusFuer(spielstand("season-2"))).toBe("shootout");
    expect(hockeyModusFuer(spielstand("season-3"))).toBe("feld");
    expect(hockeyModusFuer(spielstand("season-2", ["md-1"]))).toBe("feld");
    expect(hockeyModusFuer(spielstand("season-2"), "md-3")).toBe("shootout");
    // Nur Battle-Spielstaende kennen den Shootout.
    expect(hockeyModusFuer(spielstand("season-2", [], {}, "manager"))).toBe("feld");
  });

  it("Rueckweg OLY_HOCKEY_MODUS=feld fuer neue Saisons, Notbremse ab dem naechsten Spieltag, gebuchte bleiben", () => {
    process.env.OLY_HOCKEY_MODUS = "feld";
    expect(hockeyModusFuer(spielstand("season-2"))).toBe("feld");
    delete process.env.OLY_HOCKEY_MODUS;
    const gestempelt = stempleHockeyModus(spielstand("season-2", ["md-1"], {}) as never) as never;
    // Laufender Spielstand ohne Stempel -> Feldspiel fuer die ganze Saison.
    expect((gestempelt as { seasonState: { hockeyModus: { wechsel: unknown[] } } }).seasonState.hockeyModus.wechsel).toEqual([{ ab: null, modus: "feld" }]);
    const shootoutStempel = { seasonId: "season-2", wechsel: [{ ab: null, modus: "shootout" }], wertung: "team" };
    process.env.OLY_HOCKEY_MODUS = "aus-sofort";
    const neu = hockeyModusStempelNachLaden(spielstand("season-2", ["md-1", "md-2"], { hockeyModus: shootoutStempel }) as never);
    expect(neu!.wechsel).toEqual([{ ab: null, modus: "shootout" }, { ab: "md-3", modus: "feld" }]);
    const mitNotbremse = spielstand("season-2", ["md-1", "md-2"], { hockeyModus: neu });
    expect(hockeyModusFuer(mitNotbremse, "md-2")).toBe("shootout");
    expect(hockeyModusFuer(mitNotbremse, "md-3")).toBe("feld");
  });

  it("Umschlag und Wertungsmodus: hockeyModus nur im Shootout, Solo ueber wertungsModus.hockey", () => {
    expect(hockeyModusUmschlag(spielstand("season-1"))).toEqual({});
    expect(arenaFormatByDisciplineId(spielstand("season-1"), "md-1", "hockey")).toEqual({ hockey: "rollen", spielzeit: "kurz" });
    expect(arenaFormatByDisciplineId(spielstand("season-2"), "md-1", "hockey")).toEqual({ hockey: "rollen", hockeyModus: "shootout", spielzeit: "kurz" });
    expect(wertungsModusFuer(spielstand("season-2"), "hockey")).toBe("team");
    const solo = spielstand("season-7");
    expect(hockeyWertungFuer(solo)).toBe("solo");
    expect(wertungsModusFuer(solo, "hockey")).toBe("solo");
    expect(wertungsModusUmschlag(solo, ["hockey"])).toEqual({ hockey: "solo" });
    expect(arenaFormatByDisciplineId(solo, "md-1", "hockey")).toEqual({ hockey: "rollen", hockeyModus: "shootout", spielzeit: "kurz", wertungsModus: { hockey: "solo" } });
    expect(hockeyRegelFuer(solo, "md-1")).toBe("shootout");
    expect(hockeyRegelFuer(spielstand("season-1"), "md-1")).toBe("rollen");
  });
});

describe("Anker und PP-Referenz des Shootouts", () => {
  it("C2-, E1-Anker und Referenz je Feldgroesse sind da; der Torwart liest die Feldspieler-Skala", () => {
    for (const n of [2, 3, 4, 5, 6]) {
      expect(ppSkalaAnker("hockey", n, "shootout")).not.toBeNull();
      expect(ergebnisSkalaAnker("hockey", "duell", n, "shootout")).not.toBeNull();
      expect(ergebnisSkalaAnker("hockey", "duell", n, "shootoutSolo")).not.toBeNull();
      const ref = resolveArenaPpsReferenz("hockey", n, "torwart", "shootout");
      expect(ref.feldgroesseGenutzt).toBe(n);
      expect(ref.referenz).toEqual(resolveArenaPpsReferenz("hockey", n, "feld", "shootout").referenz);
      // Eine andere Referenz als das Feldspiel.
      expect(ref.referenz.iMittel).not.toBe(resolveArenaPpsReferenz("hockey", n, "feld", "neu").referenz.iMittel);
    }
    expect(arenaPpsRolle("hockey", true, "shootout")).toBe("feld");
    expect(ergebnisSkalaAnker("hockey", "duell", 6, "shootout")!.knoten).not.toEqual(ergebnisSkalaAnker("hockey", "duell", 6)!.knoten);
    const pp = (regel: "rollen" | "shootout") => ppFuerArenaBoxscoreEintrag({ disciplineId: "hockey", wert: 3, playerCount: 6, ppSkala: "an", regel });
    expect(pp("shootout")).toBeGreaterThan(0);
    expect(pp("shootout")).not.toBe(pp("rollen"));
  });
});

// ------------------------------------------------------------------------------------------------------------------------
type Arena = {
  spiele: (d: string, saat: number) => unknown;
  spieleFeldspiel: (d: string, saat: number) => { seiten: number[]; tore?: number[]; hockeyModus?: string; wertungsModus?: string; boxscore: Array<{ name: string; wert: number; torwart?: boolean }> };
  hockeyModus: (m: unknown) => unknown;
  hockeyShootoutBewegung: (saat: number, js: number) => { ticks: number; stapel: number; spieler: Array<{ spruenge: number; maxSchritt: number }> };
  disziplinProbe: (d: string, o: Record<string, unknown>) => { varianten?: unknown; spiele: Array<{ hsTore?: number[]; hsSeiten?: number[]; hsN?: number; teilnehmer: Array<{ n: string; torwart?: boolean; hs?: { tw: boolean; schuesse: number; tore: number; twSchuesse: number } }> }> };
};
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
async function motor(umschlag?: Record<string, unknown>): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim: familie[0]!.heim, gast: familie[0]!.gast, aufstellung: {}, mutatoren: [], ...(umschlag ? { formatByDisciplineId: umschlag } : {}) });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const h = (x: unknown) => createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12);

describe("Shootout im Motor", () => {
  let standard: Arena;
  let shootout: Arena;
  let solo: Arena;
  beforeAll(async () => {
    standard = await motor();
    shootout = await motor({ hockey: "rollen", hockeyModus: "shootout" });
    solo = await motor({ hockey: "rollen", hockeyModus: "shootout", wertungsModus: { hockey: "solo" } });
  }, 120_000);

  it("ohne Umschlag bleibt das Feldspiel; der Umschlag schaltet den Shootout, gezeigt = gebucht", () => {
    expect(standard.spieleFeldspiel("hockey", 7).hockeyModus).toBeUndefined();
    const a = shootout.spieleFeldspiel("hockey", 7);
    expect(a.hockeyModus).toBe("shootout");
    expect(a.wertungsModus).toBe("team");
    expect(a.seiten).toEqual(a.tore);
    // Der Messhebel rechnet dasselbe wie der Umschlag.
    standard.hockeyModus("shootout");
    expect(h(standard.spieleFeldspiel("hockey", 7))).toBe(h(a));
    standard.hockeyModus(null);
    const s = solo.spieleFeldspiel("hockey", 7);
    expect(s.wertungsModus).toBe("solo");
    expect(s.tore).toEqual(a.tore);
    // Sechs Duelle bei 6 je Seite (fuenf Schuetzen-Paare + Torwart): die Duellpunkte summieren sich auf 6.
    expect(s.seiten[0]! + s.seiten[1]!).toBe(6);
  });

  it("Torwart schiesst nicht, jeder Feldspieler schiesst; bei 2 bis 4 je Seite zwei Durchgaenge", () => {
    for (const js of [2, 3, 4, 6]) {
      shootout.hockeyModus({ jeSeite: js });
      const x = shootout.disziplinProbe("hockey", { n: 2, jeSeite: js, hockeyShootoutDiag: true });
      shootout.hockeyModus(null);
      for (const sp of x.spiele) {
        expect(sp.hsN).toBe(js);
        const tw = sp.teilnehmer.filter((t) => t.torwart);
        expect(tw.length).toBe(js >= 3 ? 2 : 0);
        for (const t of tw) expect(t.hs!.schuesse).toBe(0);
        for (const t of sp.teilnehmer.filter((u) => !u.torwart)) {
          expect(t.hs!.schuesse).toBeGreaterThan(js <= 4 ? 7 : 3);
          // 2 je Seite: jeder steht einmal im Tor.
          if (js === 2) expect(t.hs!.twSchuesse).toBeGreaterThan(0);
        }
        expect(sp.hsTore![0]! + sp.hsTore![1]!).toBe(sp.teilnehmer.reduce((a, t) => a + (t.hs?.tore ?? 0), 0));
      }
    }
  });

  it("Bewegung ohne Spruenge (Wege statt Teleports)", () => {
    const b = shootout.hockeyShootoutBewegung(42, 6);
    expect(b.ticks).toBeGreaterThan(60 * 180);
    for (const sp of b.spieler) {
      expect(sp.spruenge).toBe(0);
      expect(sp.maxSchritt).toBeLessThan(12);
    }
  });
});
