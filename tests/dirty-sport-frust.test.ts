import { describe, expect, it } from "vitest";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore – Werkzeug ohne Typen
import { ladeKern } from "../scripts/dirty-sport-uebung/kern-laden.mjs";
import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheFrustNachSpieltag, FRUST_MORAL, frustMoralPunkte } from "@/lib/morale/frust";

/* eslint-disable @typescript-eslint/no-explicit-any */
const K: any = ladeKern();

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"];
/** Ein Hitzkopf (wird zum "Vulkan") mit einstellbaren Werten. */
const roh = (o: { AGG?: number; NER?: number; mo?: number; kap?: boolean; bz?: Record<string, number>; tp?: string[] } = {}) => ({
  c: "Athlete",
  r: "Human",
  sub: [],
  tp: o.tp ?? ["Fearless"],
  tn: ["Feisty"],
  cw: { AGG: o.AGG ?? 90, TEA: 50, PRO: 30, NER: o.NER ?? 30, FAI: 40, LOY: 50 },
  a: Object.fromEntries(ATTR.map((k) => [k, 50])) as Record<string, number>,
  bz: o.bz ?? {},
  mo: o.mo,
  kap: o.kap,
});

function platz(saat: number, figuren: Array<{ name: string; seite: number; x: number; eig?: number; p?: any }>, extra: any = {}) {
  const liste = figuren.map((f) => ({ y: 0, p: roh(), eig: 50, ...f }));
  const kosten: any[] = [];
  const d = K.dsNeu({
    saat,
    frust: true,
    ort: (u: any) => ({ x: u.x, y: u.y }),
    bild: (u: any) => ({ x: u.x, y: u.y }),
    frei: () => true,
    nutzen: () => 0,
    kosten: (u: any, k: any) => kosten.push({ name: u.name, ...k }),
    erlaubt: () => false,
    ...extra,
  });
  for (const f of liste) K.dsFigur(d, f, { name: f.name, seite: f.seite, p: f.p, eig: f.eig });
  return { d, f: liste, kosten };
}
function laufe(d: any, sekunden: number, jeTakt?: () => void) {
  for (let t = 0; t < sekunden * 10; t++) {
    K.dsTakt(d, 0.1);
    jeTakt?.();
  }
}

describe("Dirty Sport: Frust", () => {
  const TEAM = () => [
    { name: "Star", seite: 0, x: 0, eig: 60 },
    { name: "Schwach", seite: 0, x: 1, eig: 60 },
    { name: "Dritter", seite: 0, x: 3, eig: 60 },
    { name: "Gegner1", seite: 1, x: 8, eig: 60 },
    { name: "Gegner2", seite: 1, x: 9, eig: 60 },
    { name: "Gegner3", seite: 1, x: 10, eig: 60 },
  ];
  const LEISTUNG: Record<string, number> = { Star: 30, Schwach: 1, Dritter: 5, Gegner1: 20, Gegner2: 20, Gegner3: 20 };
  const lage = (d: any, anteil = 0.5) => K.dsLage(d, 1, { anteil, leistung: (u: any) => LEISTUNG[u.name], stand: [36, 60] });
  const frustVon = (d: any, u: any) => d.figuren.get(u).frust;

  it("wer stark spielt, während die eigenen Leute nicht liefern, baut Frust auf und der Streit trifft den Schwächsten", () => {
    let gekracht = 0;
    for (let saat = 1; saat <= 30; saat++) {
      const { d, f } = platz(saat, TEAM());
      laufe(d, 90, () => lage(d));
      const zoff = d.begegnungen.filter((e: any) => e.art === "angebruellt" || e.art === "eigenrempler");
      for (const e of zoff) {
        expect(e.a).toBe("Star");
        expect(e.b).toBe("Schwach");
        expect(e.abstandM).toBeLessThanOrEqual(2);
      }
      if (zoff.length) gekracht++;
      expect(f[0].x).toBe(0); // der Kern bewegt nie selbst eine Figur
    }
    expect(gekracht).toBeGreaterThan(10);
  });

  it("ein schwaches Team, das nur seiner Eignung nach verliert, rastet nicht aus", () => {
    const { d, f } = platz(5, TEAM().map((x) => (x.seite === 0 ? { ...x, eig: 20 } : x)));
    const l: Record<string, number> = { Star: 10, Schwach: 10, Dritter: 10, Gegner1: 30, Gegner2: 30, Gegner3: 30 };
    for (let i = 0; i < 200; i++) K.dsLage(d, 1, { anteil: 0.8, leistung: (u: any) => l[u.name], stand: [30, 90] });
    expect(frustVon(d, f[0])).toBe(0);
    expect(frustVon(d, f[1])).toBe(0);
  });

  it("früh im Spiel und bei Führung zählt nichts", () => {
    const { d, f } = platz(5, TEAM());
    lage(d, 0.1);
    K.dsLage(d, 1, { anteil: 0.5, leistung: (u: any) => LEISTUNG[u.name], stand: [60, 20] });
    expect(frustVon(d, f[0])).toBe(0);
  });

  it("schlechte Moral und ein Rivale als Auslöser machen es schlimmer, ein Freund darf mehr", () => {
    const faktor = (mo?: number, bz: Record<string, number> = {}) => {
      const { d, f } = platz(1, [
        { name: "A", seite: 0, x: 0, p: roh({ mo, bz }) },
        { name: "B", seite: 0, x: 1 },
      ]);
      return K.dsFrustFaktor(d, d.figuren.get(f[0]), f[1]);
    };
    expect(faktor(20)).toBeGreaterThan(faktor(60));
    expect(faktor(90)).toBeLessThan(faktor(60));
    expect(faktor(60, { B: -100 })).toBeGreaterThan(faktor(60));
    expect(faktor(60, { B: 100 })).toBeLessThan(faktor(60));
  });

  it("ein Patzer zählt je Team nur die ersten beiden Male", () => {
    const { d, f } = platz(2, TEAM());
    K.dsPatzer(d, f[1], { eng: true, spaet: true });
    K.dsPatzer(d, f[1], { eng: true, spaet: true });
    const vorher = [...d.figuren.values()].map((x: any) => x.frust);
    K.dsPatzer(d, f[1], { eng: true, spaet: true });
    expect([...d.figuren.values()].map((x: any) => x.frust)).toEqual(vorher);
    expect(Math.max(...vorher)).toBeGreaterThan(0);
  });

  it("ohne den Stempel passiert nichts: kein Frust aus Lage oder Patzer, keine Begegnung, keine Frust-Szene", () => {
    const { d, f } = platz(7, TEAM(), { frust: false });
    laufe(d, 60, () => {
      lage(d);
      K.dsPatzer(d, f[1], { eng: true, spaet: true });
      expect(K.dsZoff(d)).toBeNull();
      expect(K.dsErwartet(d, f[1])).toBe(false);
    });
    expect(d.begegnungen).toEqual([]);
    expect([...d.figuren.values()].every((x: any) => x.frust === 0)).toBe(true);
  });

  it("auch wenn beide Teams platzen, läuft immer nur eine große Szene", () => {
    const beide = [
      { name: "Star", seite: 0, x: 0, eig: 60 },
      { name: "Schwach", seite: 0, x: 1, eig: 60 },
      { name: "Star2", seite: 1, x: 8, eig: 60 },
      { name: "Schwach2", seite: 1, x: 9, eig: 60 },
    ];
    for (let saat = 1; saat <= 30; saat++) {
      const { d, f } = platz(saat, beide);
      laufe(d, 60, () => {
        K.dsPatzer(d, f[1], { eng: true, spaet: true });
        K.dsPatzer(d, f[3], { eng: true, spaet: true });
        expect(d.szenen.filter((s: any) => ["duell", "zoff", "eigenrempler"].includes(s.art)).length).toBeLessThanOrEqual(1);
      });
    }
  });

  it("wer nicht kann, hält seinen Mitspieler nicht fest, und vom Platz wird nichts gebucht", () => {
    let angefahren = 0;
    for (let saat = 1; saat <= 30; saat++) {
      // Sobald er losfaehrt, kann er nicht mehr (Puck, Strafe): nach Ablauf wartet niemand mehr auf ihn.
      let gesperrt = false;
      const { d, f } = platz(saat, TEAM().map((x) => (x.name === "Schwach" ? { ...x, x: 12 } : x)), { frei: (u: any) => !(gesperrt && u.name === "Star") });
      laufe(d, 90, () => {
        lage(d);
        if (K.dsErwartet(d, f[1])) gesperrt = true;
      });
      if (gesperrt) {
        angefahren++;
        expect([...d.wuensche.values()].filter((w: any) => w.frust && w.gegner === f[1])).toEqual([]);
      }
      // Der Angeschriene sitzt auf der Bank: keine Begegnung mit ihm.
      const bank = platz(saat, TEAM(), { vomPlatz: (u: any) => u.name === "Schwach" });
      laufe(bank.d, 60, () => lage(bank.d));
      expect(bank.d.begegnungen.filter((e: any) => e.b === "Schwach")).toEqual([]);
    }
    expect(angefahren).toBeGreaterThan(0);
  });

  it("die große Frust-Szene ist allein: währenddessen beginnt weder ein Duell noch ein zweiter Ausbruch", () => {
    for (let saat = 1; saat <= 20; saat++) {
      const { d } = platz(saat, TEAM(), { erlaubt: () => true });
      laufe(d, 90, () => {
        lage(d);
        const gross = d.szenen.filter((s: any) => ["duell", "zoff", "eigenrempler"].includes(s.art));
        expect(gross.length).toBeLessThanOrEqual(1);
      });
    }
  });
});

describe("Dirty Sport: Frust nach dem Spiel", () => {
  const MD = Array.from({ length: 12 }, (_, i) => `md-${i + 1}`);
  const stempel = { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  const stand = (teile: string[] = ["frust"]) =>
    ({
      season: { id: "s1", matchdayIds: MD, currentMatchday: 3 },
      matchdayState: { matchdayId: "md-3", status: "open" },
      rosters: ["a", "b", "c"].map((playerId) => ({ playerId, teamId: "M" })),
      seasonState: { seasonId: "s1", menschenRegel: { ...stempel, teile } },
    }) as unknown as GameState;
  const quelle = (art: string, grund?: string, abstandM = 1) => ({
    disciplinePreviews: [
      {
        disciplineSide: "d1" as const,
        disciplineId: "hockey",
        begegnungen: [{ art, akteurId: "a", zielId: "b", akteurTeamId: "M", zielTeamId: "M", abstandM, ...(grund ? { grund } : {}) }],
      },
    ],
  });

  it("ohne den Teil „frust“ bleibt der Spielstand dieselbe Referenz", () => {
    const gs = stand([]);
    expect(bucheFrustNachSpieltag(gs, quelle("angebruellt", "allein"), "md-2", ["d1"])).toBe(gs);
  });

  it("Angeschriener und Schreier verlieren Moral, es klingt in vier Spieltagen ab, jeder Spieltag nur einmal", () => {
    const einmal = bucheFrustNachSpieltag(stand(), quelle("angebruellt", "allein"), "md-2", ["d1"]);
    expect(einmal.seasonState.frustBuch).toHaveLength(1);
    expect(bucheFrustNachSpieltag(einmal, quelle("angebruellt", "allein"), "md-2", ["d1"]).seasonState.frustBuch).toHaveLength(1);
    expect(frustMoralPunkte(einmal, "b").punkte).toBe(FRUST_MORAL.angeschrien);
    expect(frustMoralPunkte(einmal, "a").allein).toBe(FRUST_MORAL.alleinMachen);
    expect(frustMoralPunkte(einmal, "c")).toEqual({ punkte: 0, allein: 0 });
    const spaeter = { ...einmal, season: { ...einmal.season, currentMatchday: 9 }, matchdayState: { matchdayId: "md-9", status: "open" } } as GameState;
    expect(frustMoralPunkte(spaeter, "b").punkte).toBe(0);
  });

  it("ohne Nähe wird nichts gebucht", () => {
    const gs = bucheFrustNachSpieltag(stand(), quelle("angebruellt", undefined, 9), "md-2", ["d1"]);
    expect(gs.seasonState.frustBuch ?? []).toEqual([]);
  });
});
