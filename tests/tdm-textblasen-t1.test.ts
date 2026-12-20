import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM TEXTBLASEN T1 (18.12., Sichtung M3/M14): im Gefecht stehen hoechstens drei Aktionswoerter, zwei Statustexte und acht Zahlen gleichzeitig im Bild, keine Box liegt auf einer anderen,
 * wertungsrelevante Aktionen gehen den Statustexten vor, Zahlen derselben Figur werden zu einer Summe. Reine Anzeige (hash-aus in 82-05); Lesesonde `tdmTextblasenProbe`.
 */
type Antwort = { txt: string; k: "aktion" | "status" | "zahl"; p: number; weg: boolean; anzeige: string; x: number; fy: number | null; hb: number; h: number };
type Eintrag = { x: number; fy: number; txt: string; crit?: boolean; status?: boolean; heil?: boolean };
type Arena = { tdmTextblasenProbe: (l: Eintrag[], h?: Array<{ x0: number; x1: number; y0: number; y1: number }>) => Antwort[]; tdmTextblasen: (v: unknown) => unknown };

let A: Arena;
beforeAll(async () => {
  const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  A = kontext.fenster.__arena as Arena;
});

const sichtbar = (r: Antwort[]) => r.filter((x) => !x.weg);
const kasten = (x: Antwort) => ({ x0: x.x - x.hb, x1: x.x + x.hb, y0: x.fy! - x.h * 0.85, y1: x.fy! + x.h * 0.25 });
const ueberlappt = (a: ReturnType<typeof kasten>, b: ReturnType<typeof kasten>) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
function keinOverlap(r: Antwort[]) {
  const s = sichtbar(r);
  for (let i = 0; i < s.length; i += 1) for (let j = i + 1; j < s.length; j += 1) expect(ueberlappt(kasten(s[i]!), kasten(s[j]!)), `${s[i]!.txt} / ${s[j]!.txt}`).toBe(false);
}
/** Ein dichtes Gedraenge: Texte an wenigen, nahen Stellen. */
function gedraenge(): Eintrag[] {
  const l: Eintrag[] = [];
  const stelle = (i: number) => ({ x: 600 + (i % 4) * 22, fy: 420 + (i % 3) * 6 });
  const aktion = ["Abgefangen!", "Schubser!", "Pappwand bricht!", "taumelt", "Falle gleich!", "letzter Atem"];
  aktion.forEach((t, i) => l.push({ ...stelle(i), txt: t, crit: true, status: t === "Falle gleich!" }));
  ["Neues Ziel: Runo", "Weicht aus", "schleicht heran", "hält Abstand", "bleibt außer Reichweite", "Rückzug"].forEach((t, i) => l.push({ ...stelle(i + 2), txt: t, status: true }));
  for (let i = 0; i < 16; i += 1) l.push({ x: 560 + i * 17, fy: 430 + (i % 5) * 3, txt: "−" + (i + 1) });
  l.push({ x: 620, fy: 430, txt: "+12", heil: true });
  return l;
}

describe("TDM Textblasen T1", () => {
  it("Obergrenzen: hoechstens 3 Aktionswoerter, 2 Statustexte, 8 Zahlen", () => {
    const s = sichtbar(A.tdmTextblasenProbe(gedraenge()));
    expect(s.filter((x) => x.k === "aktion").length).toBeLessThanOrEqual(3);
    expect(s.filter((x) => x.k === "status").length).toBeLessThanOrEqual(2);
    expect(s.filter((x) => x.k === "zahl").length).toBeLessThanOrEqual(8);
    expect(s.filter((x) => x.k !== "zahl").length).toBeLessThanOrEqual(5);
  });

  it("Mindestabstand: keine zwei gezeigten Texte liegen uebereinander", () => {
    keinOverlap(A.tdmTextblasenProbe(gedraenge()));
    // auch mit Namen als Hindernis: kein gezeigter Text auf dem Rechteck
    const hind = [{ x0: 560, x1: 700, y0: 405, y1: 425 }];
    const r = A.tdmTextblasenProbe(gedraenge(), hind);
    keinOverlap(r);
    for (const x of sichtbar(r)) expect(ueberlappt(kasten(x), hind[0]!), x.txt).toBe(false);
  });

  it("Vorrang: Abgefangen und Schiri-Meldung bleiben, Statustexte weichen", () => {
    const l: Eintrag[] = [
      { x: 600, fy: 420, txt: "Neues Ziel: Runo", status: true }, { x: 610, fy: 420, txt: "Weicht aus", status: true },
      { x: 600, fy: 420, txt: "Falle gleich!", crit: true, status: true }, { x: 605, fy: 420, txt: "taumelt", crit: true },
      { x: 600, fy: 420, txt: "Abgefangen!", crit: true }, { x: 600, fy: 420, txt: "Schubser!", crit: true },
    ];
    const s = sichtbar(A.tdmTextblasenProbe(l)).map((x) => x.txt);
    expect(s).toContain("Abgefangen!");
    expect(s).toContain("Schubser!");
    expect(s).not.toContain("Falle gleich!");   // die dritte Stelle gehoert Vorrang 2 (taumelt), Vorrang 3 bleibt weg
    expect(s).toContain("taumelt");
    expect(s).not.toContain("Neues Ziel: Runo");   // Status weicht der Aktion an seiner Stelle
    expect(s).not.toContain("Weicht aus");
  });

  it("Statustext steht, wenn Platz ist; Persoenlichkeitssatz weicht dem Neuen Ziel", () => {
    const l: Eintrag[] = [
      { x: 200, fy: 300, txt: "stürzt sich rein", status: true }, { x: 500, fy: 300, txt: "Neues Ziel: Lys", status: true }, { x: 800, fy: 300, txt: "Weicht aus", status: true },
    ];
    const s = sichtbar(A.tdmTextblasenProbe(l)).map((x) => x.txt);
    expect(s).toHaveLength(2);
    expect(s).toContain("Neues Ziel: Lys");
    expect(s).toContain("Weicht aus");
  });

  it("gleiche Figur: Zahlen an einer Stelle werden zu einer Summe", () => {
    const r = A.tdmTextblasenProbe([{ x: 400, fy: 300, txt: "−3" }, { x: 404, fy: 296, txt: "−4" }, { x: 402, fy: 300, txt: "+5", heil: true }, { x: 900, fy: 300, txt: "−2" }]);
    const s = sichtbar(r).map((x) => x.anzeige).sort();
    expect(s).toEqual(["+5", "−2", "−7"]);
  });

  it("ab fuenf Zahlen werden sie klein, ein Einzeltreffer bleibt gross", () => {
    const wenig = sichtbar(A.tdmTextblasenProbe([{ x: 100, fy: 300, txt: "−3" }, { x: 400, fy: 300, txt: "−4" }]));
    expect(wenig.every((x) => x.h === 14)).toBe(true);
    const viel = sichtbar(A.tdmTextblasenProbe(Array.from({ length: 6 }, (_, i) => ({ x: 100 + i * 150, fy: 300, txt: "−" + (i + 1) }))));
    expect(viel.every((x) => x.h === 12)).toBe(true);
  });

  it("Hebel tdmTextblasen gibt den Stand davor zurueck", () => {
    expect(A.tdmTextblasen("alt")).toBeNull();
    expect(A.tdmTextblasen(null)).toBe("alt");
  });
});

describe("TDM Textblasen: Stiel kreuzt keine andere Plakette (20.12.)", () => {
  type Stiel = Antwort & { plakette: number[] | null; stiel: number[][] | null };
  /** Strecke gegen Rechteck (Liang-Barsky, mit 1 px Rand). */
  const streckeInRechteck = (a: number[], b: number[], r: number[]) => {
    const [x0, x1, y0, y1] = [r[0]! - 1, r[1]! + 1, r[2]! - 1, r[3]! + 1];
    let t0 = 0;
    let t1 = 1;
    const dx = b[0]! - a[0]!;
    const dy = b[1]! - a[1]!;
    for (const [p, q] of [[-dx, a[0]! - x0], [dx, x1 - a[0]!], [-dy, a[1]! - y0], [dy, y1 - a[1]!]] as const) {
      if (p === 0) {
        if (q < 0) return false;
      } else {
        const t = q / p;
        if (p < 0) t0 = Math.max(t0, t);
        else t1 = Math.min(t1, t);
      }
    }
    return t0 <= t1;
  };
  it("jeder Stiel laeuft an allen anderen Plaketten vorbei, auch im Gedraenge an einer Stelle", () => {
    const l: Eintrag[] = [
      { x: 700, fy: 420, txt: "Abgefangen!", crit: true },
      { x: 702, fy: 420, txt: "Pappwand bricht!", crit: true },
      { x: 704, fy: 421, txt: "Schubser!", crit: true },
    ];
    const r = A.tdmTextblasenProbe(l) as Stiel[];
    const mitStiel = r.filter((x) => !x.weg && x.stiel);
    expect(mitStiel.length).toBeGreaterThan(0);
    for (const s of mitStiel) {
      for (const o of r) {
        if (o === s || o.weg || !o.plakette) continue;
        for (let i = 1; i < s.stiel!.length; i += 1) expect(streckeInRechteck(s.stiel![i - 1]!, s.stiel![i]!, o.plakette), `${s.txt} durch ${o.txt}`).toBe(false);
      }
    }
  });
  it("keine Plakette ragt ueber den oberen Bildrand, auch bei vielen Aktionen nahe am Rand", () => {
    const l: Eintrag[] = ["Abgefangen!", "Pappwand bricht!", "Schubser!", "taumelt"].map((t, i) => ({ x: 600 + i * 3, fy: 70 + i, txt: t, crit: true }));
    const r = A.tdmTextblasenProbe(l) as Stiel[];
    for (const x of r.filter((q) => !q.weg && q.plakette)) expect(x.plakette![2]!, x.txt).toBeGreaterThanOrEqual(0);
    expect(r.filter((q) => !q.weg).length).toBeGreaterThan(0);
  });
});

describe("Taumel-Schild und Sterne verdecken keine Plakette (20.12.)", () => {
  type Pl = { txt: string; weg: boolean; ueberFx?: boolean; plakette: number[] | null };
  const schneidet = (a: number[], b: { x0: number; x1: number; y0: number; y1: number }) => a[0]! < b.x1 && b.x0 < a[1]! && a[2]! < b.y1 && b.y0 < a[3]!;
  it("die Plakette steht ueber dem Effekt, wenn dort Platz ist", () => {
    const fx = { x0: 560, x1: 720, y0: 340, y1: 440 };   // Kasten um Sterne und Schild der Figur
    const r = (A as unknown as { tdmTextblasenProbe: (l: Eintrag[], h: unknown[], w: unknown[]) => Pl[] }).tdmTextblasenProbe([{ x: 640, fy: 400, txt: "Abgefangen!", crit: true }], [], [fx]);
    const p = r.find((x) => !x.weg && x.plakette)!;
    expect(p).toBeTruthy();
    expect(schneidet(p.plakette!, fx)).toBe(false);
    expect(p.ueberFx).toBe(false);
  });
  it("ohne Platz verschwindet die Plakette nicht, sondern wird obenauf gezeichnet", () => {
    const fx = { x0: 0, x1: 1240, y0: 0, y1: 470 };   // der ganze Bildschirm ist Effekt
    const r = (A as unknown as { tdmTextblasenProbe: (l: Eintrag[], h: unknown[], w: unknown[]) => Pl[] }).tdmTextblasenProbe([{ x: 640, fy: 300, txt: "Schubser!", crit: true }], [], [fx]);
    const p = r.find((x) => !x.weg && x.plakette);
    expect(p).toBeTruthy();
    expect(p!.ueberFx).toBe(true);
  });
});
