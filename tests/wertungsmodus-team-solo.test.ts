import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import type { ArenaFixtureResult } from "@/lib/battle/arena-headless-runner";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { computeArenaTeamPointsFromFixtureResults } from "@/lib/resolve/battle-mode-arena-team-points";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";
import { duellErgebnisAnzeige, duellErgebnisText } from "@/lib/foundation/ergebnis-anzeige";
import {
  SOLO_OHNE_HALBE_PAARUNG,
  WERTUNGS_MODUS_BEIDE,
  WERTUNGS_MODUS_MARKE,
  WERTUNGS_MODUS_SOLO_ZIEL,
  WERTUNGS_MODUS_TABELLE,
  stempleWertungsModi,
  waehleWertungsModi,
  wertungsModiHeute,
  wertungsModusAnders,
  wertungsModusAnzeige,
  wertungsModusFuer,
  wertungsModusUmschlag,
} from "@/lib/resolve/wertungs-modus";
import { VIERER_POD_DISCIPLINE_IDS } from "@/lib/season/season-discipline-schedule";

/**
 * WERTUNGSMODUS TEAM-SCORE / SOLO-DUELLE (28.11., docs/design/wertungsmodus-team-solo-28-11.md, lib/resolve/wertungs-modus.ts).
 *
 * Chris: „bitte auch beide varianten bauen aber klar und transparent immer nennen! das muss auch in der einsatzliste klar sein ob
 * eine diszi team score hat oder solo score 1v1 quasi [...] pro season 8 als solo und 8 als team".
 *
 *  (a) je Disziplin mit beiden Modi und je Modus: Summe der Einzelpaarungen (Solo) = Kopf = Banner = gebuchter Seitenstand =
 *      Buchung (2/1/0); im Team-Score Kopf = Banner = Buchung.
 *  (b) Solo mit ungerader Spielerzahl: ein Remis nur ueber eine ½-Paarung; Spurt/Climbing (eindeutige Plaetze) nie.
 *  (c) Saisonzuordnung: 8 Solo / 8 Team, deterministisch aus der Saison-Id, feste Disziplinen fest, Stempel-Regeln.
 *  (d) Eine Quelle fuer den Text (Motor `WM_TEXT`/`WM_HEUTE`/`WM_BEIDE` = lib/resolve/wertungs-modus.ts); Umschlag und
 *      Eingabe nur bei abweichendem Modus; die heutige Zuordnung rechnet bit-gleich (Fingerabdruck WERTUNGSMODUS-HEUTE).
 */

type Seiten = [number, number];
type Sonde = {
  disziplin: string;
  modus: "team" | "solo";
  gebucht: Seiten;
  banner: Seiten;
  kopf: string;
  bannerText?: string;
  marke: string;
  paare: Array<[number, number, number]> | null;
};
type Arena = {
  wertungsModusSonde: (d: string, saat: number) => Sonde;
  wertungsModus: (r: unknown) => unknown;
  wertungsModusVon: (d: string) => "team" | "solo" | null;
  buehneInhalt?: (r: unknown) => unknown;
  climbingRoute?: (r: unknown) => unknown;
  wertungsModusTabelle: () => { heute: Record<string, string>; beide: string[]; text: Record<string, string> };
  kaderSetzen: (k: unknown) => unknown;
  spieleBuehneAuftritt: (d: string, saat: number) => { seiten: Seiten };
  spieleBahn: (d: string, saat: number) => { seiten: Seiten };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
type KaderSpieler = { n: string };
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"))
  .varianten as Array<{ heim: KaderSpieler[]; gast: KaderSpieler[] }>;

function oeffne(umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({
      heim: familie[0]!.heim, gast: familie[0]!.gast, aufstellung: {}, mutatoren: [], formatByDisciplineId: umschlag,
    });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  return kontext;
}
async function arenaVon(kontext: ReturnType<typeof baueMotorKontext>): Promise<Arena> {
  for (let i = 0; i < 2000 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  return kontext.fenster.__arena as Arena;
}
const hash = (x: unknown) => {
  const auf = new WeakSet();
  const s = JSON.stringify(x, (_k, w) => {
    if (w && typeof w === "object") { if (auf.has(w)) return "[verweis]"; auf.add(w); }
    return w;
  });
  return createHash("sha256").update(s).digest("hex").slice(0, 12);
};
const zahl = (t: string) => Number(t.trim().replace(",", "."));
const kopfZahlen = (t: string): Seiten => { const [a, b] = t.split(":"); return [zahl(a!), zahl(b!)]; };
const buche = (seiten: Seiten) =>
  computeArenaTeamPointsFromFixtureResults([{ homeTeamId: "H", awayTeamId: "G", seiten, boxscore: [] } as ArenaFixtureResult], new Map());

let K: ReturnType<typeof baueMotorKontext>;
let A: Arena;
beforeAll(async () => {
  K = oeffne();
  A = await arenaVon(K);
}, 120_000);
afterAll(() => K?.aufraeumen());

describe("(a) Einzelpaarungen = Kopf = Banner = Buchung, je Modus", () => {
  for (const d of WERTUNGS_MODUS_BEIDE) {
    it(`${d}: heute und anders, ueber Kader, Feldgroessen und Saaten`, () => {
      const heute = WERTUNGS_MODUS_TABELLE[d]!.heute;
      for (const anders of [false, true]) {
        A.wertungsModus(anders ? "anders" : null);
        try {
          for (const [vi, v] of familie.slice(0, 2).entries()) {
            for (const feld of [3, 4, 6]) {
              A.kaderSetzen({ heim: v.heim.slice(0, feld), gast: v.gast.slice(0, feld) });
              for (const saat of [11 + vi, 4242]) {
                const s = A.wertungsModusSonde(d, saat);
                const modus = anders ? (heute === "team" ? "solo" : "team") : heute;
                expect(s.modus).toBe(modus);
                expect(s.banner).toEqual(s.gebucht);
                // Wettessen im Team-Score zeigt den Kopf in der Einheit des Tages (Wuerstchen, Austern ...) statt in Esspunkten --
                // dieselbe Reihenfolge, eine andere Skala (vor dem 28.11. so gebaut). Sonst Zahl fuer Zahl gleich.
                if (d === "wettessen" && modus === "team") {
                  const k = kopfZahlen(s.kopf);
                  expect(Math.sign(k[0] - k[1])).toBe(Math.sign(s.gebucht[0] - s.gebucht[1]));
                } else expect(kopfZahlen(s.kopf)).toEqual(s.gebucht);
                if (modus === "solo") expect(s.marke).toBe(WERTUNGS_MODUS_MARKE.solo);
                else expect(s.marke.endsWith(WERTUNGS_MODUS_MARKE.team)).toBe(true);
                if (s.bannerText) expect(s.bannerText).toContain(WERTUNGS_MODUS_MARKE[modus]);
                // Abgeleitete Solo-Paarungen (Auftritt/Bahn): Summe der Paarungen = Seitenstand, je Paarung 1 / ½ / 0.
                if (s.paare) {
                  const summe = s.paare.reduce<Seiten>((acc, [, , r]) => [acc[0] + r, acc[1] + 1 - r], [0, 0]);
                  expect(summe).toEqual(s.gebucht);
                  expect(s.paare.length).toBe(feld);
                }
                const gebucht = buche(s.gebucht).get("H")!;
                const [a, b] = s.gebucht;
                expect(gebucht.outcome).toBe(a === b ? "draw" : a > b ? "win" : "loss");
              }
            }
          }
        } finally { A.wertungsModus(null); }
      }
    }, 240_000);
  }

  it("Gewichtheben Team-Score = Gesamt-kg, Solo = gewonnene Duelle; Remis ist Remis (kein Tiebreak)", () => {
    A.kaderSetzen({ heim: familie[0]!.heim.slice(0, 6), gast: familie[0]!.gast.slice(0, 6) });
    const solo = A.wertungsModusSonde("gewichtheben", 7);
    A.wertungsModus({ gewichtheben: "team" });
    try {
      const team = A.wertungsModusSonde("gewichtheben", 7);
      expect(solo.gebucht[0] + solo.gebucht[1]).toBeLessThanOrEqual(6);
      expect(team.gebucht[0] + team.gebucht[1]).toBeGreaterThan(100);
      expect(team.bannerText).toMatch(/\d+ : \d+ Sinclair · Team-Score$/);
      expect(solo.bannerText).toMatch(/ · Solo-Duelle$/);
    } finally { A.wertungsModus(null); }
  }, 120_000);
});

describe("(b) Solo mit ungerader Spielerzahl", () => {
  it("Remis nur ueber eine ½-Paarung; Spurt/Climbing (eindeutige Plaetze) nie Remis", () => {
    A.wertungsModus("anders");
    try {
      for (const d of ["showcase", "eiskunstlauf", "wettessen", "i-spy", "spurt", "climbing", "time-trial"]) {
        for (const v of familie) {
          for (const feld of [3, 5]) {
            A.kaderSetzen({ heim: v.heim.slice(0, feld), gast: v.gast.slice(0, feld) });
            for (const saat of [3, 99]) {
              const s = A.wertungsModusSonde(d, saat);
              expect(s.modus).toBe("solo");
              const halbe = (s.paare ?? []).some(([, , r]) => r === 0.5);
              if (s.gebucht[0] === s.gebucht[1]) expect(halbe).toBe(true);
              if (SOLO_OHNE_HALBE_PAARUNG.has(d)) {
                expect(halbe).toBe(false);
                expect(s.gebucht[0]).not.toBe(s.gebucht[1]);
              }
            }
          }
        }
      }
    } finally { A.wertungsModus(null); }
  }, 240_000);

  it("die Einsatzliste sagt es bei dieser Spielerzahl", () => {
    expect(wertungsModusAnzeige("spurt", "solo", 3)!.remis).toContain("kein Unentschieden");
    expect(wertungsModusAnzeige("fechten", "solo", 3)!.remis).toContain("½ : ½");
    expect(wertungsModusAnzeige("fechten", "solo", 6)!.remis).toContain("3 : 3");
    expect(wertungsModusAnzeige("gewichtheben", "team", 3)!.remis).toContain("Gleiche Summe");
  });
});

describe("(c) Saisonzuordnung", () => {
  const ALLE = Object.keys(WERTUNGS_MODUS_TABELLE);
  it("sechzehn Disziplinen, keine Vierer-Pods; feste Disziplinen fest", () => {
    expect(ALLE).toHaveLength(16);
    for (const d of VIERER_POD_DISCIPLINE_IDS) expect(ALLE).not.toContain(d);
    expect(WERTUNGS_MODUS_BEIDE).toHaveLength(10);
  });
  it("8 Solo / 8 Team in jeder Saison, deterministisch, und sie wechselt ueber die Saisons", () => {
    const gesehen = new Set<string>();
    for (let i = 1; i <= 40; i += 1) {
      const id = `season-${i}`;
      const m = waehleWertungsModi(id);
      expect(Object.values(m).filter((x) => x === "solo")).toHaveLength(WERTUNGS_MODUS_SOLO_ZIEL);
      expect(Object.values(m).filter((x) => x === "team")).toHaveLength(16 - WERTUNGS_MODUS_SOLO_ZIEL);
      expect(waehleWertungsModi(id)).toEqual(m);
      for (const [d, e] of Object.entries(WERTUNGS_MODUS_TABELLE)) {
        if (e.zulaessig.length === 1) expect(m[d]).toBe(e.zulaessig[0]);
        else expect(e.zulaessig).toContain(m[d]);
      }
      gesehen.add(JSON.stringify(m));
    }
    expect(gesehen.size).toBeGreaterThan(10);
  });

  const spielstand = (gebucht: number, wertungsModi?: unknown, gameMode = "battle") =>
    ({
      scenarioMeta: { gameMode },
      season: { id: "s1", matchdayIds: ["md-1", "md-2"] },
      seasonState: {
        seasonId: "s1",
        matchdayResults: Array.from({ length: gebucht }, (_x, i) => ({ seasonId: "s1", matchdayId: `md-${i + 1}` })),
        ...(wertungsModi !== undefined ? { wertungsModi } : {}),
      },
    }) as never;
  const vorher = { a: process.env.OLY_WERTUNGSMODUS, b: process.env.NEXT_PUBLIC_OLY_WERTUNGSMODUS };
  afterEach(() => {
    for (const [k, v] of [["OLY_WERTUNGSMODUS", vorher.a], ["NEXT_PUBLIC_OLY_WERTUNGSMODUS", vorher.b]] as const) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });

  it("neues Spiel: Zuordnung ab Saison 1 aus der Saison-Id", () => {
    const g = stempleWertungsModi(spielstand(0)) as unknown as { seasonState: { wertungsModi: { quelle: string; modi: unknown } } };
    expect(g.seasonState.wertungsModi.quelle).toBe("saison");
    expect(g.seasonState.wertungsModi.modi).toEqual(waehleWertungsModi("s1"));
    for (const d of Object.keys(WERTUNGS_MODUS_TABELLE)) expect(wertungsModusFuer(g as never, d)).toBe(waehleWertungsModi("s1")[d]);
    expect(wertungsModusFuer(g as never, "staffel")).toBeNull();
  });
  it("laufender Spielstand (schon gebucht, kein Stempel): heutige Zuordnung bis zum Saisonwechsel", () => {
    const g = stempleWertungsModi(spielstand(1));
    for (const [d, m] of Object.entries(wertungsModiHeute())) expect(wertungsModusFuer(g, d)).toBe(m);
    expect(arenaFormatByDisciplineId(g, "md-2", "fechten")).toMatchObject({ einMass: "neu" });
    // Saisonwechsel: ein Stempel der alten Saison zaehlt nicht, die neue Saison waehlt.
    const neu = { ...(g as object), season: { id: "s2", matchdayIds: [] }, seasonState: { ...(g as { seasonState: object }).seasonState, seasonId: "s2", matchdayResults: [] } } as never;
    for (const d of Object.keys(WERTUNGS_MODUS_TABELLE)) expect(wertungsModusFuer(neu, d)).toBe(waehleWertungsModi("s2")[d]);
  });
  it("gestempelte Saison behaelt ihre Zuordnung, auch wenn danach gebucht wird", () => {
    const g = stempleWertungsModi(spielstand(0));
    const gebucht = { ...(g as object), seasonState: { ...(g as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "s1", matchdayId: "md-1" }] } } as never;
    expect(stempleWertungsModi(gebucht)).toBe(gebucht);
    for (const d of Object.keys(WERTUNGS_MODUS_TABELLE)) expect(wertungsModusFuer(gebucht, d)).toBe(waehleWertungsModi("s1")[d]);
  });
  it("Rueckweg OLY_WERTUNGSMODUS=aus: neue Saison mit der heutigen Zuordnung", () => {
    process.env.OLY_WERTUNGSMODUS = "aus";
    const g = stempleWertungsModi(spielstand(0)) as unknown as { seasonState: { wertungsModi: { quelle: string } } };
    expect(g.seasonState.wertungsModi.quelle).toBe("heute");
    for (const [d, m] of Object.entries(wertungsModiHeute())) expect(wertungsModusFuer(g as never, d)).toBe(m);
  });
  it("Manager-Spielstaende: kein Stempel, heutige Zuordnung", () => {
    const g = spielstand(0, undefined, "manager");
    expect(stempleWertungsModi(g)).toBe(g);
    for (const [d, m] of Object.entries(wertungsModiHeute())) expect(wertungsModusFuer(g, d)).toBe(m);
  });
  it("Umschlag und E1-Variante nur bei abweichendem Modus", () => {
    const g = stempleWertungsModi(spielstand(0));
    const modi = waehleWertungsModi("s1");
    const anders = WERTUNGS_MODUS_BEIDE.filter((d) => modi[d] !== WERTUNGS_MODUS_TABELLE[d]!.heute);
    expect(wertungsModusUmschlag(g, WERTUNGS_MODUS_BEIDE)).toEqual(Object.fromEntries(anders.map((d) => [d, modi[d]])));
    for (const d of WERTUNGS_MODUS_BEIDE) {
      expect(wertungsModusAnders(g, d)).toBe(anders.includes(d));
      const f = arenaFormatByDisciplineId(g, "md-1", d);
      expect(f?.wertungsModus).toEqual(anders.includes(d) ? { [d]: modi[d] } : undefined);
      // E1: fuer jede Disziplin gibt es Anker des anderen Modus.
      expect(ergebnisSkalaAnker(d, "duell", 4, "modusAnders")).not.toBeNull();
    }
  });
});

describe("(d) Eine Quelle, Umschlag, heutige Zuordnung bit-gleich", () => {
  it("Motor spiegelt Tabelle und Marken aus lib/resolve/wertungs-modus.ts", () => {
    const t = A.wertungsModusTabelle();
    expect(t.text).toEqual({ ...WERTUNGS_MODUS_MARKE });
    expect(t.heute).toEqual(wertungsModiHeute());
    expect([...t.beide].sort()).toEqual([...WERTUNGS_MODUS_BEIDE].sort());
  });
  it("Anzeige-Texte kommen aus einer Quelle (Einsatzliste, Spieltagswertung)", () => {
    for (const [d, e] of Object.entries(WERTUNGS_MODUS_TABELLE)) {
      for (const m of e.zulaessig) {
        const a = wertungsModusAnzeige(d, m, 4)!;
        expect(a.marke).toBe(WERTUNGS_MODUS_MARKE[m]);
        expect(a.titel.startsWith(WERTUNGS_MODUS_MARKE[m])).toBe(true);
      }
    }
    const solo = duellErgebnisAnzeige({ disciplineId: "fechten", seiten: [3, 3], wertungsModus: "solo" });
    expect(duellErgebnisText(solo)).toBe(`3 : 3 · ${WERTUNGS_MODUS_MARKE.solo}`);
    const team = duellErgebnisAnzeige({ disciplineId: "gewichtheben", seiten: [287, 271], wertungsModus: "team", skala: [7, 4] });
    // Gewichtheben: Hantel zaehlt Sinclair-Summen, die Sandsack-Schicht echte Silo-kg (Einheit folgt dem gebuchten Format).
    expect(duellErgebnisText(team)).toBe(`287 : 271 Sinclair · ${WERTUNGS_MODUS_MARKE.team} → 7 : 4`);
    const schicht = duellErgebnisAnzeige({ disciplineId: "gewichtheben", seiten: [287, 271], wertungsModus: "team", skala: [7, 4], gewichthebenFormat: "schicht" });
    expect(duellErgebnisText(schicht)).toBe(`287 : 271 kg · ${WERTUNGS_MODUS_MARKE.team} → 7 : 4`);
    // Ohne Modus (aeltere Zeile) unveraendert.
    expect(duellErgebnisText(duellErgebnisAnzeige({ disciplineId: "fechten", seiten: [3, 2] }))).toBe("3 : 2");
  });
  it("Kader-Umschlag wertungsModus rechnet wie der Hebel; ohne Umschlag die heutige Zuordnung", async () => {
    const mit = oeffne({ wertungsModus: { showcase: "solo", fechten: "team" } });
    const ohne = oeffne({});
    try {
      const a = await arenaVon(mit), b = await arenaVon(ohne);
      expect(a.wertungsModusVon("showcase")).toBe("solo");
      expect(a.wertungsModusVon("fechten")).toBe("team");
      expect(a.wertungsModusVon("tennis")).toBe("solo");
      expect(a.wertungsModusVon("basketball")).toBe("team");
      expect(b.wertungsModusVon("showcase")).toBe("team");
      b.wertungsModus({ showcase: "solo" });
      expect(a.spieleBuehneAuftritt("showcase", 7).seiten).toEqual(b.spieleBuehneAuftritt("showcase", 7).seiten);
      b.wertungsModus(null);
      // Ein unzulaessiger Modus (Basketball Solo) wird ignoriert.
      b.wertungsModus({ basketball: "solo" });
      expect(b.wertungsModusVon("basketball")).toBe("team");
      b.wertungsModus(null);
    } finally { mit.aufraeumen(); ohne.aufraeumen(); }
  }, 120_000);
  it("heutige Zuordnung bit-gleich zum Motor vor dem 28.11. (Fingerabdruck WERTUNGSMODUS-HEUTE, Standardkader)", async () => {
    const k = oeffne();
    try {
      const a = await arenaVon(k);
      // BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): der Motor vor dem 28.11. kannte nur EINEN Block (Showcase,
      // Wettessen) -- wie im Fingerabdruck BUEHNE-INHALT-ALT. Mit drei Bloecken steht WERTUNGSMODUS-HEUTE im Fingerabdruck neu.
      a.buehneInhalt?.("alt");
      (a as unknown as { dauerBloecke: (r: unknown) => void }).dauerBloecke("alt");
      // CLIMBING-ROUTE (30.11.): der Motor vor dem 30.11. kannte nur die eine Canyon-Wand.
      a.climbingRoute?.("kurz");
      // GAST-RUECKFALL (07.12., lib/resolve/gast-rueckfall.ts): der Motor vor dem 07.12. stellte die Gastseite ohne Aufstellung aus den
      // ersten n im Array (bewegt die Spurt-Zeilen); der Rueckweg "alt" rechnet bit-gleich wie damals.
      (a as unknown as { gastRueckfall?: (r: unknown) => unknown }).gastRueckfall?.("alt");
      // SHOWCASE DOPPELBUEHNE (S2, 18.12.): der Motor davor kannte nur die Talentshow mit den Acts nacheinander (Rueckweg OLY_SHOWCASE=alt), wie im Fingerabdruck WERTUNGSMODUS-HEUTE.
      (a as unknown as { showcaseRegel?: (r: unknown) => unknown }).showcaseRegel?.("alt");
      const zeilen: Array<[string, unknown]> = [];
      for (const d of ["showcase", "eiskunstlauf", "wettessen", "i-spy", "spurt", "climbing"]) {
        for (const s of [1, 7, 42]) {
          zeilen.push([`${d}/modus-heute ${s}`, ["spurt", "climbing"].includes(d) ? a.spieleBahn(d, s) : a.spieleBuehneAuftritt(d, s)]);
        }
      }
      a.buehneInhalt?.(null);
      a.climbingRoute?.(null);
      (a as unknown as { gastRueckfall?: (r: unknown) => unknown }).gastRueckfall?.(null);
      (a as unknown as { showcaseRegel?: (r: unknown) => unknown }).showcaseRegel?.(null);
      // I-SPY PP-RUNDE (06.12., docs/design/ispy-pp-06-12.md): neues I-Spy-Rezept bewegt die drei i-spy-Zeilen (WERTUNGSMODUS-HEUTE im Fingerabdruck neu).
      expect(hash(zeilen)).toBe("ef7ef1f681f1");
    } finally { k.aufraeumen(); }
  }, 120_000);
});
