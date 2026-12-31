import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-Einlauf und Kamera zum Kommentar (31.12., reine Anzeige, 82-13/82-14). Geprueft wird die Entscheidung "welcher Satz haelt die Kamera":
 * Schwenk vor Satzbeginn, Vorrang der entscheidenden Ereignisse, hoechstens ein Schwenk je 6 s, nie auf eine gefallene Figur.
 * Der Einlauf selbst braucht den Browser (gemalte Buehne, Leinwand) und wird mit eigenem Film abgenommen.
 */
type Satz = { id: string; figur: string; t: number; dauer: number };
type Zustand = { aktiv: (Satz & { bis: number }) | null; zuletzt: number; letzteId?: string; uhr: number | null; R: unknown };
type Arena = {
  tdmBlickWahl: (z: Zustand, saetze: Satz[], ereignisse: unknown[], uhr: number, liegt: (n: string) => boolean) => Zustand;
  tdmKommentarBlick: (s: unknown) => number;
  tdmKommentarBlickLeeren: () => void;
};

let arena: Arena;
beforeAll(async () => {
  const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
  const kontext = baueMotorKontext();
  vm.runInContext("window.__olyArenaKader = { heim: [], gast: [], aufstellung: {}, mutatoren: [] };", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  arena = kontext.fenster.__arena as unknown as Arena;
}, 60_000);

const leer = (): Zustand => ({ aktiv: null, zuletzt: -1e9, uhr: null, R: null });
const niemand = () => false;
const satz = (id: string, t: number, figur = "Draco"): Satz => ({ id, figur, t, dauer: 3 });
const ko = (zeit: number) => ({ zeit, meta: { typ: "ko" } });

describe("Kamera folgt dem Kommentar", () => {
  it("schwenkt 1,5 s vor dem Satz und gibt danach wieder ab", () => {
    expect(arena.tdmBlickWahl(leer(), [satz("a", 10)], [], 8.4, niemand).aktiv).toBeNull();
    const z = arena.tdmBlickWahl(leer(), [satz("a", 10)], [], 8.6, niemand);
    expect(z.aktiv?.figur).toBe("Draco");
    expect(arena.tdmBlickWahl(z, [satz("a", 10)], [], 13.1, niemand).aktiv).toBeNull();
  });

  it("laesst Ausschaltungen Vorrang, auch mitten im Schwenk", () => {
    expect(arena.tdmBlickWahl(leer(), [satz("a", 10)], [ko(10)], 8.6, niemand).aktiv).toBeNull();
    const z = arena.tdmBlickWahl(leer(), [satz("a", 10)], [ko(11.5)], 8.6, niemand);
    expect(z.aktiv).not.toBeNull();
    expect(arena.tdmBlickWahl(z, [satz("a", 10)], [ko(11.5)], 10.6, niemand).aktiv).toBeNull();
  });

  it("schwenkt hoechstens alle 6 s", () => {
    const saetze = [satz("a", 10), satz("b", 13, "Seraph-11"), satz("c", 20, "Cassandra")];
    let z = leer();
    const schwenks: string[] = [];
    for (let uhr = 0; uhr < 30; uhr += 0.1) {
      z = arena.tdmBlickWahl(z, saetze, [], uhr, niemand);
      if (z.aktiv && schwenks.at(-1) !== z.aktiv.id) schwenks.push(z.aktiv.id);
    }
    expect(schwenks).toEqual(["a", "c"]);
  });

  it("schaut nie auf eine gefallene Figur", () => {
    expect(arena.tdmBlickWahl(leer(), [satz("a", 10)], [], 9, (n) => n === "Draco").aktiv).toBeNull();
  });

  it("nimmt nur Saetze mit Figur und Zeit an", () => {
    arena.tdmKommentarBlickLeeren();
    expect(arena.tdmKommentarBlick([satz("a", 10), { id: "x", text: "ohne Figur", t: 4 }, null])).toBe(1);
  });
});
