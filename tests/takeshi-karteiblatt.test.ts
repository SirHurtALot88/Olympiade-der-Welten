/**
 * Wächter für das Takeshi-Karteiblatt (Iso-Bau Scheibe 1, 18.12.): `arena-engine/63-10-takeshi-karteiblatt.js`
 * hält die zwölf Hindernisse O01 bis O12 des Pools als reine Daten. Geprüft wird
 *  - es sind genau zwölf, Ids O01 bis O12, Familie aus {takt, kopf, wille, leute};
 *  - die Werte je Hindernis summieren sich auf 100 Prozent;
 *  - es kommen nur Attribute vor, die Takeshi in der gesperrten Matrix zählt (Power und Spirit nie);
 *  - Namen, Werte und Zeitspannen stimmen mit `docs/design/takeshi-hindernis-pool-15-12.md` (Abschnitt 4) überein;
 *  - das Modul ist eingeklammert (`hash-aus`) und fasst weder `rr()` noch `Math.random` an.
 * Das Modul wird als Text gelesen und in einer leeren Funktion ausgewertet, ohne Motor und Browser.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { officialDisciplineWeightMatrix } from "@/lib/player-generator/official-discipline-weights";

const WURZEL = path.resolve(__dirname, "..");
const MODUL = readFileSync(path.join(WURZEL, "arena-engine", "63-10-takeshi-karteiblatt.js"), "utf8");
const POOL_DOC = readFileSync(path.join(WURZEL, "docs", "design", "takeshi-hindernis-pool-15-12.md"), "utf8");

type Hindernis = {
  id: string;
  name: string;
  familie: string;
  werte: Record<string, number>;
  spanneMin: number;
  spanneMax: number;
  rueckfallAllein: string;
  text: string;
};
type Familie = { id: string; name: string; frage: string; farbe: string };

const { TK_HINDERNISSE, TK_FAMILIEN } = new Function(`${MODUL}\nreturn { TK_HINDERNISSE, TK_FAMILIEN };`)() as {
  TK_HINDERNISSE: Hindernis[];
  TK_FAMILIEN: Record<string, Familie>;
};

const MATRIX = officialDisciplineWeightMatrix["takeshis-castle"] as Record<string, number>;

/** Pool-Doc Abschnitt 4: je `### Onn Name (...)` die Werte-Zeile und die Zeitspanne. */
function poolDocEintraege() {
  const aus: Record<string, { name: string; werte: Record<string, number>; min: number; max: number }> = {};
  const bloecke = POOL_DOC.split(/^### (?=O\d\d )/m).slice(1);
  for (const block of bloecke) {
    const kopf = /^(O\d\d) ([^(\n]+?)\s*(?:\(|$)/m.exec(block);
    const werteZeile = /^- \*\*Werte[^\n]*$/m.exec(block)?.[0] ?? "";
    const spanne = /\*\*Zeitspanne:\*\* (\d+) bis (\d+) s/.exec(block);
    if (!kopf || !spanne) continue;
    const werte: Record<string, number> = {};
    // nur "Attributname Zahl" zählt (Klammertexte wie "(Nerven)" und "Je Weg verschieden: ..." fallen heraus)
    const nachDoppelpunkt = werteZeile.replace(/^- \*\*Werte[^:]*:\*\*/, "").split(/\bJe Weg\b/)[0];
    for (const m of nachDoppelpunkt.matchAll(/\b([A-Z][a-z]+) (\d+)\b/g)) werte[m[1].toLowerCase()] = Number(m[2]);
    aus[kopf[1]] = { name: kopf[2].trim(), werte, min: Number(spanne[1]), max: Number(spanne[2]) };
  }
  return aus;
}

describe("Takeshi-Karteiblatt O01 bis O12", () => {
  it("hat genau zwölf Hindernisse mit Ids O01 bis O12", () => {
    expect(TK_HINDERNISSE).toHaveLength(12);
    expect(TK_HINDERNISSE.map((h) => h.id)).toEqual(Array.from({ length: 12 }, (_, i) => `O${String(i + 1).padStart(2, "0")}`));
  });

  it("jede Familie ist eine der vier und hat Name, Frage und Farbe", () => {
    expect(Object.keys(TK_FAMILIEN).sort()).toEqual(["kopf", "leute", "takt", "wille"]);
    for (const f of Object.values(TK_FAMILIEN)) {
      expect(f.name.length).toBeGreaterThan(0);
      expect(f.frage.length).toBeGreaterThan(0);
      expect(f.farbe).toMatch(/^#[0-9a-f]{6}$/i);
    }
    for (const h of TK_HINDERNISSE) expect(TK_FAMILIEN[h.familie], `${h.id} Familie`).toBeTruthy();
  });

  it("die Werte jedes Hindernisses summieren sich auf 100", () => {
    for (const h of TK_HINDERNISSE) {
      const summe = Object.values(h.werte).reduce((a, b) => a + b, 0);
      expect(summe, `${h.id} ${h.name}`).toBe(100);
    }
  });

  it("nur Attribute der Takeshi-Matrix, nie Power oder Spirit", () => {
    for (const h of TK_HINDERNISSE) {
      for (const [attribut, wert] of Object.entries(h.werte)) {
        expect(wert, `${h.id} ${attribut}`).toBeGreaterThan(0);
        expect(MATRIX[attribut], `${h.id}: ${attribut} steht nicht in der Takeshi-Matrix`).toBeGreaterThan(0);
        expect(["power", "spirit"]).not.toContain(attribut);
      }
    }
  });

  it("Spannen: ganze Sekunden, Min kleiner als Max", () => {
    for (const h of TK_HINDERNISSE) {
      expect(Number.isInteger(h.spanneMin) && Number.isInteger(h.spanneMax), h.id).toBe(true);
      expect(h.spanneMin, h.id).toBeGreaterThan(0);
      expect(h.spanneMax, h.id).toBeGreaterThan(h.spanneMin);
    }
  });

  it("Namen, Werte und Spannen stimmen mit dem Pool-Dokument (Abschnitt 4) überein", () => {
    const doc = poolDocEintraege();
    expect(Object.keys(doc)).toHaveLength(12);
    for (const h of TK_HINDERNISSE) {
      const d = doc[h.id];
      expect(d, `${h.id} im Pool-Dokument`).toBeTruthy();
      expect(h.name, h.id).toBe(d.name);
      expect(h.werte, `${h.id} Werte`).toEqual(d.werte);
      expect([h.spanneMin, h.spanneMax], `${h.id} Spanne`).toEqual([d.min, d.max]);
    }
  });

  it("Texte sind gesetzt und das Modul bleibt reine Anzeigedaten (hash-aus, kein Zufall)", () => {
    for (const h of TK_HINDERNISSE) {
      expect(h.text.length, `${h.id} text`).toBeGreaterThan(20);
      expect(h.rueckfallAllein.length, `${h.id} rueckfallAllein`).toBeGreaterThan(20);
    }
    const zeilen = MODUL.split("\n");
    expect(zeilen[0]).toMatch(/^ {2}\/\/ <hash-aus> /);
    expect(zeilen[zeilen.length - 1] === "" ? zeilen[zeilen.length - 2] : zeilen[zeilen.length - 1]).toMatch(/^ {2}\/\/ <\/hash-aus>/);
    const code = zeilen.filter((z) => !z.trim().startsWith("//")).join("\n");
    expect(code).not.toMatch(/\brr\s*\(|Math\.random/);
  });
});
