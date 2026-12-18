import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P8d (15.12., docs/design/tdm-benchmark-bau-13-12.md, Abschnitt P8d): Zweikaempfe statt Knaeuel im Format "Respawn".
 * Nahkaempfer nehmen lieber den Gegner ihrer Bahn und ungern einen, den schon zwei Mitspieler angehen; Hebel `tdmPaare("alt")` rechnet den Stand von P8c.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number };
type Takt = { t: number; ereignisse: Ereignis[] };
type Kaempfer = { idx: number; side: number; rolle?: string };
type Ergebnis = { gefecht: { takte: Takt[]; kaempfer: Kaempfer[] } };
type Arena = {
  tdmKnaeuel: (v: unknown) => unknown;
  tdmPaare: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heim: unknown[];
  gast: unknown[];
}>;

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const SAATEN = [1, 7, 22, 42];
const nah = (r?: string) => r == null || r === "nahkampf" || r === "assassine";

/** Anteil der (Takt, Ziel)-Paare, in denen drei oder mehr Nahkaempfer dasselbe Ziel treffen, und alle Zahlen der Treffer. */
function knaeuelAnteil(A: Arena): { anteil: number; ziele: number } {
  let ziele = 0, drei = 0;
  for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
    const g = A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht;
    for (const tk of g.takte) {
      const jeZiel = new Map<number, Set<number>>();
      for (const e of tk.ereignisse) {
        if ((e.typ !== "treffer" && e.typ !== "schwachstelle") || e.wer == null || e.ziel == null) continue;
        if (!nah(g.kaempfer[e.wer]!.rolle)) continue;
        if (!jeZiel.has(e.ziel)) jeZiel.set(e.ziel, new Set());
        jeZiel.get(e.ziel)!.add(e.wer);
      }
      for (const l of jeZiel.values()) { ziele += 1; if (l.size >= 3) drei += 1; }
    }
  }
  return { anteil: drei / Math.max(1, ziele), ziele };
}

describe("TDM Zweikaempfe (P8d): weniger Knaeuel durch verteilte Zielwahl", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Mit Paarungen treffen seltener drei oder mehr Nahkaempfer dasselbe Ziel als im Stand von P8c", () => {
    // P8f: der Gedraenge-Abzug (tdmKnaeuel) wuerde beide Arme gleichermassen entzerren; dieser Test misst nur die Paarung von P8d
    const knVorher = A.tdmKnaeuel("alt");
    let neu, alt;
    try {
      neu = knaeuelAnteil(A);
      const vorher = A.tdmPaare("alt");
      try { alt = knaeuelAnteil(A); } finally { A.tdmPaare(vorher ?? null); }
    } finally { A.tdmKnaeuel(knVorher ?? null); }
    expect(neu.ziele).toBeGreaterThan(200);
    expect(alt.ziele).toBeGreaterThan(200);
    expect(neu.anteil).toBeLessThan(alt.anteil * 0.8);
  }, 240_000);

  it("Rueckweg: tdmPaare(\"alt\") und tdmPaare(null) lassen sich umschalten und geben den vorherigen Stand zurueck", () => {
    expect(A.tdmPaare("alt")).toBeNull();
    expect(A.tdmPaare(null)).toBe("alt");
    expect(A.tdmPaare(null)).toBeNull();
  });
});
