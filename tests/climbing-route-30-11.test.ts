import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  climbingRouteAnkerVariante,
  climbingRouteFuer,
  climbingRouteStempelNachLaden,
  stempleClimbingRoute,
} from "@/lib/resolve/climbing-route";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";

/**
 * CLIMBING-ROUTE (30.11., docs/design/climbing-lange-route-30-11.md).
 *
 *  1. STEMPEL: neues Spiel / neue Saison "lang", laufende Saison ohne Stempel "kurz", Schalter und Notbremse; Umschlag und Anker-Variante.
 *  2. RUECKWEG BIT-IDENTISCH: `climbingRoute("kurz")` und der Umschlag `climbingRoute: "kurz"` rechnen Climbing wie der Motor vor
 *     der Aenderung (die frueheren GESAMT-Zeilen, heute `CLIMBING-ROUTE-KURZ`).
 *  3. KEINE ZEITLUPE (Chris 30.11.): kein Climbing-Eintrag in ANZEIGE_BREMSE, kein Zeitraffer nach dem ersten Ziel.
 *  4. ANKER: die kurze Route liest die alten E1-Anker (`duellRouteKurz`); compose/Dockerfile/Workflow kennen den Schalter.
 */

type Arena = {
  climbingRoute: (r: unknown) => unknown;
  spiele: (d: string, saat: number) => unknown;
};

const WURZEL = process.cwd();
const MOCKUPS = path.resolve(WURZEL, "public", "mockups");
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

// Die GESAMT-Zeilen von Climbing vor dem 30.11. (`14f05085891d`), Saaten 1 / 7 / 42.
const KURZ_SPIELE = ["310b216c1cc8", "727f3c3d16ef", "8f7923e36b5e"];
const SAATEN = [1, 7, 42];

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
  return { kontext, A: kontext.fenster.__arena as Arena };
}

function battleSave(opts: { seasonId: string; gebucht: string[]; stempel?: { seasonId: string; regel: "kurz" | "lang" } }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: opts.seasonId, matchdayIds: ["md-1", "md-2"] },
    matchdayState: { matchdayId: "md-2" },
    seasonState: {
      seasonId: opts.seasonId,
      matchdayResults: opts.gebucht.map((matchdayId) => ({ seasonId: opts.seasonId, matchdayId })),
      ...(opts.stempel ? { climbingRoute: opts.stempel } : {}),
    },
  } as never;
}

describe("Climbing-Route: Stempel je Saison", () => {
  const altEnv = { a: process.env.OLY_CLIMBING_ROUTE, b: process.env.NEXT_PUBLIC_OLY_CLIMBING_ROUTE };
  afterEach(() => {
    process.env.OLY_CLIMBING_ROUTE = altEnv.a;
    process.env.NEXT_PUBLIC_OLY_CLIMBING_ROUTE = altEnv.b;
    if (altEnv.a === undefined) delete process.env.OLY_CLIMBING_ROUTE;
    if (altEnv.b === undefined) delete process.env.NEXT_PUBLIC_OLY_CLIMBING_ROUTE;
  });

  it("neues Spiel lang, laufende Saison laeuft die kurze Route zu Ende, naechste Saison lang", () => {
    expect(climbingRouteFuer(battleSave({ seasonId: "season-1", gebucht: [] }))).toBe("lang");
    expect(climbingRouteFuer(battleSave({ seasonId: "season-2", gebucht: ["md-1", "md-2"] }))).toBe("kurz");
    const gestempelt = stempleClimbingRoute(battleSave({ seasonId: "season-2", gebucht: ["md-1"] })) as { seasonState: { climbingRoute: unknown } };
    expect(gestempelt.seasonState.climbingRoute).toEqual({ seasonId: "season-2", regel: "kurz" });
    const save = battleSave({ seasonId: "season-2", gebucht: [], stempel: { seasonId: "season-2", regel: "lang" } });
    expect(climbingRouteFuer(save)).toBe("lang");
    const naechste = battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-2", regel: "kurz" } });
    expect(climbingRouteStempelNachLaden(naechste, "lang")).toEqual({ seasonId: "season-3", regel: "lang" });
  });

  it("gebuchte Spieltage behalten ihre Route: ein gueltiger Stempel aendert sich mitten in der Saison nicht, auch wenn der Schalter wechselt", () => {
    const save = battleSave({ seasonId: "season-4", gebucht: ["md-1"], stempel: { seasonId: "season-4", regel: "lang" } });
    expect(climbingRouteStempelNachLaden(save, "kurz")).toEqual({ seasonId: "season-4", regel: "lang" });
    process.env.OLY_CLIMBING_ROUTE = "kurz";
    expect(climbingRouteFuer(save, "md-1")).toBe("lang");
  });

  it("idempotent und nur fuer Battle-Spielstaende", () => {
    const g = stempleClimbingRoute(battleSave({ seasonId: "season-1", gebucht: [] }));
    expect(stempleClimbingRoute(g)).toBe(g);
    const manager = { scenarioMeta: { gameMode: "manager" }, season: { id: "s1" }, seasonState: { seasonId: "s1", matchdayResults: [] } } as never;
    expect(stempleClimbingRoute(manager)).toBe(manager);
  });

  it("Schalter kurz (neue Saisons) und Notbremse aus-sofort", () => {
    process.env.OLY_CLIMBING_ROUTE = "kurz";
    expect(climbingRouteFuer(battleSave({ seasonId: "season-1", gebucht: [] }))).toBe("kurz");
    const lang = battleSave({ seasonId: "season-5", gebucht: [], stempel: { seasonId: "season-5", regel: "lang" } });
    expect(climbingRouteFuer(lang)).toBe("lang");
    process.env.OLY_CLIMBING_ROUTE = "aus-sofort";
    expect(climbingRouteFuer(lang)).toBe("kurz");
    delete process.env.OLY_CLIMBING_ROUTE;
    process.env.NEXT_PUBLIC_OLY_CLIMBING_ROUTE = "0";
    expect(climbingRouteFuer(battleSave({ seasonId: "season-1", gebucht: [] }))).toBe("kurz");
  });

  it("Umschlag (nur Climbing und Host 'alle') und Anker-Variante", () => {
    const save = battleSave({ seasonId: "season-1", gebucht: [], stempel: { seasonId: "season-1", regel: "kurz" } });
    expect((arenaFormatByDisciplineId(save, "md-1", "climbing") as { climbingRoute?: string }).climbingRoute).toBe("kurz");
    expect((arenaFormatByDisciplineId(save, "md-1", "alle") as { climbingRoute?: string }).climbingRoute).toBe("kurz");
    expect(arenaFormatByDisciplineId(save, "md-1", "football")).toBeUndefined();
    expect(climbingRouteAnkerVariante(save, "climbing")).toBe("routeKurz");
    expect(climbingRouteAnkerVariante(save, "spurt")).toBeUndefined();
    const neu = battleSave({ seasonId: "season-1", gebucht: [], stempel: { seasonId: "season-1", regel: "lang" } });
    expect(climbingRouteAnkerVariante(neu, "climbing")).toBeUndefined();
  });
});

describe("Climbing-Route: Motor", () => {
  it("Rueckweg kurz ist bit-identisch zum Motor vor der Aenderung (Hebel und Umschlag)", async () => {
    const { A } = await oeffne();
    A.climbingRoute("kurz");
    expect(SAATEN.map((s) => h(A.spiele("climbing", s)))).toEqual(KURZ_SPIELE);
    A.climbingRoute(null);
    const { A: B } = await oeffne({ climbing: "canyon", climbingRoute: "kurz" });
    expect(SAATEN.map((s) => h(B.spiele("climbing", s)))).toEqual(KURZ_SPIELE);
  }, 120_000);

  it("die Vorgabe ist die lange Route und rechnet anders", async () => {
    const { A } = await oeffne();
    expect(SAATEN.map((s) => h(A.spiele("climbing", s)))).not.toEqual(KURZ_SPIELE);
  }, 120_000);
});

describe("Climbing-Route: keine Zeitlupe (Chris 30.11.)", () => {
  const engine = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");
  it("ANZEIGE_BREMSE kennt kein Climbing, kein Zeitraffer nach dem ersten Ziel", () => {
    const m = engine.match(/const ANZEIGE_BREMSE=\{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).not.toMatch(/climbing/);
    expect(engine).toMatch(/if\(true\)return 1;\s*\/\/ 30\.11\./);
  });
});

describe("Climbing-Route: Anker und Betrieb", () => {
  it("die kurze Route liest die alten E1-Anker, die lange die neuen", () => {
    const kurz = ergebnisSkalaAnker("climbing", "duell", 6, "routeKurz");
    const lang = ergebnisSkalaAnker("climbing", "duell", 6, "standard");
    expect(kurz).not.toBeNull();
    expect(lang).not.toBeNull();
    expect(kurz!.knoten.length).toBe(lang!.knoten.length);
    expect(kurz!.knoten).not.toEqual(lang!.knoten);
  });
  it("compose, Dockerfile und Workflow kennen den Schalter", () => {
    const lies = (p: string) => readFileSync(path.join(WURZEL, p), "utf8");
    expect(lies("deploy/hetzner/docker-compose.yml")).toContain("OLY_CLIMBING_ROUTE");
    expect(lies("Dockerfile")).toContain("NEXT_PUBLIC_OLY_CLIMBING_ROUTE");
    expect(lies(".github/workflows/oly-image.yml")).toContain("OLY_CLIMBING_ROUTE");
    expect(lies("deploy/hetzner/.env.example")).toContain("OLY_CLIMBING_ROUTE");
  });
});
