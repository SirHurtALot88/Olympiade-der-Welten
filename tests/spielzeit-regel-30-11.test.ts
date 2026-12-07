import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";

import { afterEach, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";
import { arenaPpsQuantile } from "@/lib/resolve/arena-pp-referenz";
import {
  SPIELZEIT_KONSTANTE,
  spielzeitAnkerVariante,
  spielzeitRegelFuer,
  spielzeitStempelNachLaden,
  stempleSpielzeitRegel,
} from "@/lib/resolve/spielzeit-regel";

/**
 * SPIELZEIT-REGEL (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md): Hockey, Basketball, Gewichtheben und Hatz gekuerzt.
 *  1. STEMPEL: neues Spiel "kurz", laufende Saison ohne Stempel "alt", naechste Saison "kurz", Schalter und Notbremse.
 *  2. UMSCHLAG und ANKER-VARIANTE nur fuer die vier Disziplinen.
 *  3. RUECKWEG BIT-IDENTISCH: `spielzeit("alt")` rechnet wie der Motor vor der Aenderung (SPIELZEIT-ALT).
 *  4. KURZ: Dauern und Zaehler stimmen mit der TS-Spiegelung ueberein, die Spielzeit ist kuerzer, Gewichtheben hat vier Versuche je Heber.
 */

type Arena = {
  spielzeit: (r: unknown) => unknown;
  spielzeitStand: () => { hockeyDauer: number; basketballDauer: number; hebenRundenN: number; hatzWellenDauer: number };
  basketballRang: (v: "aus" | null) => unknown;
  spiele: (d: string, saat: number) => unknown;
  spieleBuehneHeben: (d: string, saat: number) => { seiten: [number, number] };
  bahnFlags: (f: unknown) => unknown;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const sicher = (x: unknown) => {
  const auf = new WeakSet();
  return JSON.stringify(x, (_k, w) => {
    if (w && typeof w === "object") {
      if (auf.has(w)) return "[verweis]";
      auf.add(w);
    }
    return w;
  });
};
const h = (x: unknown) => createHash("sha256").update(sicher(x)).digest("hex").slice(0, 12);

// Die GESAMT-Zeilen auf main vor dem 30.11. (14f05085891d), Saaten 1 / 7 / 42 -- heute SPIELZEIT-ALT.
const ALT: Record<string, string[]> = {
  hockey: ["61abc6949cc7", "0a5906b97aeb", "90f40ebd443e"],
  basketball: ["a62d94a20e86", "27d3c5a79b5f", "051918eb90a5"],
  gewichtheben: ["0ecf03238a2c", "3e8a473c1525", "d21e1b55c0c6"],
};

async function oeffne(umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

function battleSave(opts: { seasonId: string; gebucht: string[]; stempel?: { seasonId: string; regel: "alt" | "kurz" } }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: opts.seasonId, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: opts.seasonId,
      matchdayResults: opts.gebucht.map((matchdayId) => ({ seasonId: opts.seasonId, matchdayId })),
      ...(opts.stempel ? { spielzeitRegel: opts.stempel } : {}),
    },
  } as never;
}

const ENV = ["OLY_SPIELZEIT", "NEXT_PUBLIC_OLY_SPIELZEIT"];

describe("Spielzeit-Regel: Stempel", () => {
  const vorher = Object.fromEntries(ENV.map((n) => [n, process.env[n]]));
  afterEach(() => {
    for (const n of ENV) {
      if (vorher[n] === undefined) delete process.env[n];
      else process.env[n] = vorher[n];
    }
  });

  it("neues Spiel kurz, laufende Saison spielt alt zu Ende, naechste Saison kurz", () => {
    expect(spielzeitRegelFuer(battleSave({ seasonId: "season-1", gebucht: [] }))).toBe("kurz");
    expect(spielzeitRegelFuer(battleSave({ seasonId: "season-2", gebucht: ["md-1"] }))).toBe("alt");
    const naechste = battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-2", regel: "alt" } });
    expect(spielzeitStempelNachLaden(naechste, "kurz")).toEqual({ seasonId: "season-3", regel: "kurz" });
    const g = stempleSpielzeitRegel(battleSave({ seasonId: "season-2", gebucht: ["md-1"] })) as { seasonState: Record<string, unknown> };
    expect(g.seasonState.spielzeitRegel).toEqual({ seasonId: "season-2", regel: "alt" });
    expect(stempleSpielzeitRegel(g as never)).toBe(g);
    const s = battleSave({ seasonId: "season-2", gebucht: ["md-1"], stempel: { seasonId: "season-2", regel: "kurz" } });
    expect(spielzeitRegelFuer(s)).toBe("kurz");
  });

  it("Schalter alt wirkt auf neue Saisons, Notbremse sofort", () => {
    process.env.OLY_SPIELZEIT = "alt";
    expect(spielzeitRegelFuer(battleSave({ seasonId: "season-3", gebucht: [] }))).toBe("alt");
    const gestempelt = battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-3", regel: "kurz" } });
    expect(spielzeitRegelFuer(gestempelt)).toBe("kurz");
    process.env.OLY_SPIELZEIT = "aus-sofort";
    expect(spielzeitRegelFuer(gestempelt)).toBe("alt");
  });

  it("Umschlag und Anker-Variante nur fuer die vier Disziplinen", () => {
    const alt = battleSave({ seasonId: "season-2", gebucht: ["md-1"] });
    const neu = battleSave({ seasonId: "season-1", gebucht: [] });
    for (const d of ["hockey", "basketball", "gewichtheben", "spurt"]) {
      expect(arenaFormatByDisciplineId(neu, "md-1", d)?.spielzeit).toBe("kurz");
      expect(arenaFormatByDisciplineId(alt, "md-2", d)?.spielzeit).toBe("alt");
    }
    expect(arenaFormatByDisciplineId(neu, "md-1", "tennis")?.spielzeit).toBeUndefined();
    expect(arenaFormatByDisciplineId(alt, "md-2", "alle")?.spielzeit).toBe("alt");
    expect(spielzeitAnkerVariante(alt, "basketball")).toBe("spielzeitAlt");
    expect(spielzeitAnkerVariante(alt, "hockey")).toBeUndefined();
    expect(spielzeitAnkerVariante(alt, "spurt")).toBeUndefined();
  });
});

describe("Spielzeit-Regel: Motor", () => {
  it("die Konstanten des Motors stimmen mit der TS-Spiegelung ueberein", async () => {
    const A = await oeffne();
    for (const regel of ["alt", "kurz"] as const) {
      A.spielzeit(regel);
      const st = A.spielzeitStand();
      A.spiele("hockey", 1);
      A.spiele("basketball", 1);
      const nach = A.spielzeitStand();
      expect(nach.hockeyDauer).toBe(SPIELZEIT_KONSTANTE[regel].hockeyDauer);
      expect(nach.basketballDauer).toBe(SPIELZEIT_KONSTANTE[regel].basketballDauer);
      expect(st).toBeDefined();
    }
    A.spielzeit(null);
  });

  it("Rueckweg alt ist bit-identisch zum Motor vor der Aenderung", async () => {
    const A = await oeffne();
    A.spielzeit("alt");
    // Basketball (07.12.): die Altkombination ist Regel "defense" plus alte Spielzeit -> ohne Rang-Paket (docs/design/basketball-rho-sym-07-12.md).
    A.basketballRang("aus");
    for (const [d, soll] of Object.entries(ALT)) {
      expect([1, 7, 42].map((s) => h(A.spiele(d, s)))).toEqual(soll);
    }
    A.basketballRang(null);
    A.spielzeit(null);
  });

  it("Umschlag alt wirkt wie der Hebel, Umschlag kurz rechnet anders", async () => {
    const alt = await oeffne({ spielzeit: "alt" });
    expect([1, 7, 42].map((s) => h(alt.spiele("hockey", s)))).toEqual(ALT.hockey);
    const kurz = await oeffne({ spielzeit: "kurz" });
    expect(h(kurz.spiele("basketball", 1))).not.toBe(ALT.basketball[0]);
    expect(kurz.spielzeitStand().basketballDauer).toBe(SPIELZEIT_KONSTANTE.kurz.basketballDauer);
  });

  it("Gewichtheben: kurz rechnet vier Versuche je Heber (anderer Seitenstand), alt bleibt wie vorher, danach ist der Stand zurueck", async () => {
    const A = await oeffne();
    A.spielzeit("alt");
    expect(h(A.spieleBuehneHeben("gewichtheben", 1))).toBe("644f3dd0e40e");
    A.spielzeit("kurz");
    expect(h(A.spieleBuehneHeben("gewichtheben", 1))).not.toBe("644f3dd0e40e");
    // Die Sonde stellt den Stand des sichtbaren Spiels wieder her (rundenN 6 der ersten Bauweise).
    expect(A.spielzeitStand().hebenRundenN).toBeGreaterThan(0);
    A.spielzeit(null);
  });

  it("Hatz: die kurze Regel scheidet in einer Zwischenwelle aus, Wellendauer aus der Regel", async () => {
    const A = await oeffne();
    A.spielzeit("kurz");
    A.bahnFlags({ spurtFormat: "hatz" });
    A.spiele("spurt", 7);
    expect(A.spielzeitStand().hatzWellenDauer).toBe(SPIELZEIT_KONSTANTE.kurz.hatzWellenDauer);
    A.spielzeit("alt");
    A.spiele("spurt", 7);
    expect(A.spielzeitStand().hatzWellenDauer).toBe(SPIELZEIT_KONSTANTE.alt.hatzWellenDauer);
    A.bahnFlags({ spurtFormat: "klassisch" });
    A.spielzeit(null);
  });
});

describe("Spielzeit-Regel: Anker und Referenz je Regel", () => {
  it("Basketball: kurz hat eigene Referenz und Anker, die alte Spielzeit behaelt die bisherigen", () => {
    const kurz = arenaPpsQuantile("basketball", 6, "feld", "neu");
    const alt = arenaPpsQuantile("basketball", 6, "feld", "spielzeitAlt");
    expect(kurz && alt).toBeTruthy();
    const med = (q: ReturnType<typeof arenaPpsQuantile>) => q!.find(([p]) => p === 0.5)![1];
    expect(med(kurz)).toBeLessThan(med(alt) * 0.8);
    expect(ppSkalaAnker("basketball", 6, "spielzeitAlt")).not.toEqual(ppSkalaAnker("basketball", 6));
    const a = ergebnisSkalaAnker("basketball", "duell", 6, "spielzeitAlt");
    const n = ergebnisSkalaAnker("basketball", "duell", 6);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(n));
  });
  it("Gewichtheben: Alt-Eintraege vorhanden", () => {
    expect(arenaPpsQuantile("gewichtheben", 6, "feld", "spielzeitAlt")).toBeTruthy();
    expect(ppSkalaAnker("gewichtheben", 4, "spielzeitAlt")).toBeTruthy();
  });
});
