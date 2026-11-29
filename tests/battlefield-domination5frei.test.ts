import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { BATTLEFIELD_POD_FORMAT, battlefieldPodFormatOption } from "@/lib/battle/arena-resolved-disciplines";

/**
 * BATTLEFIELD "FUENF PUNKTE FREI" (28.11., docs/design/battlefield-bau-28-11.md, Konzept battlefield-konzept-28-11.md).
 *
 * Node-Motor (derselbe Motor wie Chromium, Fingerabdruck-gleich), drei Dinge:
 *  1. RUECKWEG BIT-IDENTISCH: `format:"domination5"` trifft die Pruefsumme, die `spieleBattlefieldPod` vor dem 28.11. hatte
 *     (2271b1fad9a4, Fingerabdruck-Zeile `spieleBattlefieldPod/domination5 save:s1:md7:bf`); "domination5frei" ist die
 *     Motor-Vorgabe und unterscheidet sich davon.
 *  2. REGELN: Mitte zaehlt doppelt (Punkte je Takt = 2 s x Summe der Ortsfaktoren), Limit 190, Respawn wie bisher.
 *  3. VERHALTEN: niemand bleibt auf einem ruhigen eigenen Ort stehen (B1), die Mitte ist nach der Eroeffnung bis Takt 5
 *     besetzt -- auch bei zwei je Team (B2), Kaempfe mit drei und mehr Teams kommen vor (B4).
 */

type Snap = { k: Array<{ ort: number | null; nach: number | null; raus: boolean; basis: boolean }>; orte: Array<{ besitz: number | null; erobertVon: number | null; fortschritt: number }>; punkte: number[] };
type Takt = Snap & { t: number; ereignisse: Array<{ typ: string; wer?: number; ort?: number }> };
type Gefecht = { start: Snap; takte: Takt[]; kaempfer: Array<{ side: number; slot: string }>; format: string; ende: string; gespielt: number };
type Ergebnis = { podFormat?: string; teams: Array<{ punkte: number }>; ende: string; gefecht?: Gefecht };
type Arena = {
  spieleBattlefieldPod: (t: unknown[], s: number | string, p: null, o: Record<string, unknown>) => Ergebnis;
  battlefieldFormat: (f?: string) => string;
  battlefieldD5frei: (x: unknown) => { punkteZumSieg: number; mitteFaktor: number; mitte: number };
  setDisc: (d: string) => void;
  battlefieldPodAnzeigen: (pod: unknown) => boolean;
  battlefieldPodStand: () => { platz: number[]; punkte: number[]; done: boolean };
  sondenLauf: (ticks: number) => unknown;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const v = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heimName: string; gastName: string; heim: unknown[]; gast: unknown[];
}>;
const vierTeams = [
  { name: v[0]!.heimName, kader: v[0]!.heim }, { name: v[0]!.gastName, kader: v[0]!.gast },
  { name: v[1]!.heimName, kader: v[1]!.heim }, { name: v[1]!.gastName, kader: v[1]!.gast },
];
// Dieselbe Pruefsumme wie scripts/pruefe-wertung-fingerabdruck.mjs (`sicher()` + sha256, 12 Zeichen).
const h = (x: unknown) => {
  const auf = new WeakSet();
  const s = JSON.stringify(x, (_k, w) => { if (w && typeof w === "object") { if (auf.has(w)) return "[verweis]"; auf.add(w); } return w; });
  return createHash("sha256").update(s).digest("hex").slice(0, 12);
};
const kopie = <T>(x: T): T => JSON.parse(JSON.stringify(x));

let A: Arena;
beforeAll(async () => {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 400 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  A = kontext.fenster.__arena as Arena;
}, 120_000);

function pod(saat: number | string, jeSeite?: number): Gefecht {
  const e = A.spieleBattlefieldPod(kopie(vierTeams), saat, null, { format: "domination5frei", protokoll: true, ...(jeSeite ? { jeSeite, formSaat: saat } : {}) });
  expect(e.podFormat).toBe("domination5frei");
  return kopie(e.gefecht!) as Gefecht;
}

describe("Battlefield Fuenf Punkte frei: Vorgabe und Rueckweg", () => {
  it("Lib und Motor stehen auf domination5frei; die Runner-Option nennt das Format ausdruecklich", () => {
    expect(BATTLEFIELD_POD_FORMAT).toBe("domination5frei");
    expect(battlefieldPodFormatOption()).toEqual({ format: "domination5frei" });
    expect(A.battlefieldFormat()).toBe("domination5frei");
  });

  it("domination5 ist bit-identisch zum Stand vom 22.11. (Pruefsumme 2271b1fad9a4), frei rechnet anders", () => {
    const d5 = A.spieleBattlefieldPod(kopie(vierTeams), "save:s1:md7:bf", null, { format: "domination5" });
    expect(h(d5)).toBe("2271b1fad9a4");
    const frei = A.spieleBattlefieldPod(kopie(vierTeams), "save:s1:md7:bf", null, {});
    expect(h(frei)).not.toBe("2271b1fad9a4");
    expect(h(frei)).toBe(h(A.spieleBattlefieldPod(kopie(vierTeams), "save:s1:md7:bf", null, { format: "domination5frei" })));
  });

  it("gezeigt = gebucht: das Replay endet in beiden Fuenf-Punkte-Formaten exakt im gebuchten Endstand", () => {
    for (const format of ["domination5", "domination5frei"]) {
      const teams = kopie(vierTeams);
      const gebucht = kopie(A.spieleBattlefieldPod(teams, "save:s1:md7:bf", null, { formSaat: "save:s1:md7:bf", jeSeite: 4, format })) as unknown as { teams: Array<{ eventPlatz: number; punkte: number }> };
      A.setDisc("battlefield");
      A.battlefieldPodAnzeigen({ teams, k: 4, saat: "save:s1:md7:bf", format });
      for (let i = 0; i < 80 && !A.battlefieldPodStand().done; i += 1) A.sondenLauf(6000);
      const ende = kopie(A.battlefieldPodStand());
      A.battlefieldPodAnzeigen(null);
      expect(ende.done, format).toBe(true);
      expect(ende.platz, format).toEqual(gebucht.teams.map((t) => t.eventPlatz));
      expect(ende.punkte.map((p) => Math.round(p * 10) / 10), format).toEqual(gebucht.teams.map((t) => t.punkte));
    }
  });

  it("Echtzeit gibt es nur im Format orte3", () => {
    expect(() => A.spieleBattlefieldPod(kopie(vierTeams), 1, null, { echtzeit: true, format: "domination5frei" })).toThrow(/orte3/);
  });
});

describe("Battlefield Fuenf Punkte frei: Regeln", () => {
  it("die Mitte zaehlt doppelt: Punkte je Takt = 2 s x (Aussenorte + 2 x Mitte), Limit 190", () => {
    const D = A.battlefieldD5frei({});
    expect(D.mitteFaktor).toBe(2);
    expect(D.punkteZumSieg).toBe(190);
    for (const saat of [11, 12, 13]) {
      const g = pod(saat);
      let vor: Snap = g.start;
      for (const tk of g.takte) {
        for (let s = 0; s < 4; s += 1) {
          const erwartet = tk.orte.reduce((a, o, i) => a + (o.besitz === s ? (i === D.mitte ? 2 : 1) : 0), 0) * 2;
          expect(tk.punkte[s]! - vor.punkte[s]!).toBe(erwartet);
        }
        vor = tk;
      }
      const max = Math.max(...g.takte[g.takte.length - 1]!.punkte);
      if (g.ende === "limit") expect(max).toBeGreaterThanOrEqual(190);
      else expect(max).toBeLessThan(190);
    }
  });
});

describe("Battlefield Fuenf Punkte frei: Verhalten", () => {
  for (const k of [2, 4, 6]) {
    it(`k=${k}: Mitte bis Takt 5 besetzt, kaum Stehen auf ruhigen eigenen Orten, Kaempfe mit drei Teams`, () => {
      let stehen = 0, gesamt = 0, mitteFrueh = 0, dreier = 0;
      const PODS = 8;
      for (let i = 0; i < PODS; i += 1) {
        const g = pod(1000 + i * 7919, k);
        const seite = g.kaempfer.map((x) => x.side);
        let frueh = false;
        for (const tk of g.takte) {
          const am = Array.from({ length: 5 }, () => new Set<number>());
          tk.k.forEach((x, idx) => { if (!x.raus && x.ort != null) am[x.ort]!.add(seite[idx]!); });
          tk.k.forEach((x, idx) => {
            gesamt += 1;
            if (x.raus || x.ort == null) return;
            const o = tk.orte[x.ort]!, s = seite[idx]!;
            const ruhig = o.besitz === s && [...am[x.ort]!].every((y) => y === s) && !(o.erobertVon != null && o.erobertVon !== s && o.fortschritt > 0);
            if (ruhig) stehen += 1;
          });
          if (tk.t <= 5 && (am[2]!.size > 0 || tk.ereignisse.some((e) => e.typ === "ankunft" && e.ort === 2))) frueh = true;
          if (am.some((x) => x.size >= 3)) dreier += 1;
        }
        if (frueh) mitteFrueh += 1;
      }
      expect(mitteFrueh / PODS).toBeGreaterThanOrEqual(0.9);
      expect(stehen / gesamt).toBeLessThanOrEqual(0.05);
      expect(dreier).toBeGreaterThan(0);
    });
  }
});

describe("Battlefield Fuenf Punkte frei: Team-Rangtreue (zweite Runde 28.11.)", () => {
  it("das eignungsstaerkste Team landet bei 4 je Team fast immer unter den ersten zwei", () => {
    const v4 = v.slice(0, 5);
    let oben = 0, n = 0;
    for (let i = 0; i < 16; i += 1) {
      const a = v4[i % v4.length]!, b = v4[(i + 1) % v4.length]!;
      const teams = kopie([{ name: a.heimName, kader: a.heim }, { name: a.gastName, kader: a.gast }, { name: b.heimName, kader: b.heim }, { name: b.gastName, kader: b.gast }]);
      const e = kopie(A.spieleBattlefieldPod(teams, 500 + i * 104729, null, { format: "domination5frei", jeSeite: 4, formSaat: 500 + i })) as unknown as {
        teams: Array<{ eventPlatz: number }>; boxscore: Array<{ side: number; eig: number }>;
      };
      const eig = [0, 1, 2, 3].map((s) => { const l = e.boxscore.filter((x) => x.side === s); return l.reduce((x, y) => x + y.eig, 0) / l.length; });
      const bester = eig.indexOf(Math.max(...eig));
      n += 1;
      if (e.teams[bester]!.eventPlatz <= 2) oben += 1;
    }
    expect(oben / n).toBeGreaterThanOrEqual(0.75);
  });
});
