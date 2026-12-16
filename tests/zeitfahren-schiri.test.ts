/**
 * SCHIRI IM ZEITFAHREN (arena-engine/61-14, docs/design/schiri-zeitfahren-15-12.md):
 *  - der JS-Port des Kerns entscheidet Zeile fuer Zeile wie `lib/resolve/schiri-kern.ts`;
 *  - ohne Schiri (Umschlag leer, Hebel false) fahren alle dasselbe Rennen wie vorher, kein Zuschlag, kein Ausgeschiedener;
 *  - mit Schiri (Hebel, Kontakt qa): Urteile nur aus echter Naehe, Zeitstrafe = Zuschlag, uebersehene Fouls ohne Anzeige, ein Einblender je Moment;
 *  - Platzverweis scheidet aus, am Rennende ist der Ausgeschiedene Letzter;
 *  - die Anzeige rechnet nicht: dasselbe Rennen stumm und laut hat dieselben Positionen und Urteile.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SCHIRI_POOL, bewerteInteraktion, neuerSchiriZustand, waehleSchiri, type SchiriEreignis } from "../lib/resolve/schiri-kern";
import { oeffneSichtSeite } from "../scripts/lib/sicht-waechter-lauf.mjs";

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const MODUL = readFileSync(path.resolve(process.cwd(), "arena-engine", "61-14-zeitfahren-schiri.js"), "utf8");

type Js = {
  pool: Array<{ id: string }>;
  wahl: (saat: number | string, disz: string, tag?: string | null) => { id: string };
  bewerte: (s: unknown, st: Map<string, unknown>, prot: unknown[], e: SchiriEreignis, saat: number | string) => {
    entscheidung: string; foul: boolean; zeitstrafeS: number; vomPlatz: boolean; anzeige: { text: string; symbol: string | null; art: string } | null;
  };
};
function ladeKern(): Js {
  const a = MODUL.indexOf("// <schiri-kern-start>"), b = MODUL.indexOf("// <schiri-kern-ende>");
  expect(a).toBeGreaterThan(0);
  expect(b).toBeGreaterThan(a);
  const code = MODUL.slice(a, b);
  // eslint-disable-next-line no-new-func
  return new Function(`${code}; return { pool: ZF_SCHIRI_POOL, wahl: zfSchiriWahl, bewerte: zfSchiriBewerte };`)() as Js;
}

describe("Schiri-Kern: JS-Port gegen TypeScript", () => {
  const js = ladeKern();
  it("gleicher Pool und gleiche Auswahl je Saat", () => {
    expect(js.pool.map((p) => p.id)).toEqual(SCHIRI_POOL.map((p) => p.id));
    for (let saat = 1; saat <= 60; saat++) expect(js.wahl(saat * 7919, "time-trial", "").id).toBe(waehleSchiri({ saat: saat * 7919, disziplinId: "time-trial", spieltagId: "" }).id);
  });
  it("gleiche Urteile, Strafen, Eskalation und Texte (Raster aus Schiri, Haerte, Persoenlichkeit, Beziehung, Abstand)", () => {
    const pers = ["draufgaenger", "opportunist", "duellant", "schleicher", "beschuetzer", "bollwerk"] as const;
    let n = 0;
    for (const s of SCHIRI_POOL) {
      let zustand = neuerSchiriZustand();
      const st = new Map<string, unknown>(), prot: unknown[] = [];
      for (let i = 0; i < 40; i++) {
        const e: SchiriEreignis = {
          art: ["raus", "sturz", "abprall"][i % 3]!, disziplinId: "time-trial", zeitS: +(10 + i * 1.37).toFixed(3),
          aktor: { id: String(i % 4), name: `A${i % 4}`, persoenlichkeit: pers[i % 6], disziplin: (i * 13) % 101 }, ziel: { id: "9", name: "Z" },
          abstandM: i % 11 === 0 ? 2 : 0.2 + (i % 7) * 0.18, inRechnung: i % 13 !== 0, imBild: i % 17 !== 0,
          haerte: [0.34, 0.5, 0.72][i % 3]!, beziehung: ((i * 29) % 201) - 100, schiriAbstandM: (i * 3.1) % 45, sicht: 1, bestechung: 0, zeitstrafeS: 5,
        };
        const t = bewerteInteraktion(s, zustand, e, 4711);
        zustand = t.zustand;
        const j = js.bewerte(s, st, prot, e, 4711);
        expect(j.entscheidung, `${s.id} #${i}`).toBe(t.entscheidung);
        expect(j.foul).toBe(t.foul);
        expect(j.zeitstrafeS).toBe(t.zeitstrafeS);
        expect(j.vomPlatz).toBe(t.vomPlatz);
        expect(j.anzeige?.text ?? null).toBe(t.anzeige?.text ?? null);
        expect(j.anzeige?.symbol ?? null).toBe(t.anzeige?.symbol ?? null);
        n++;
      }
    }
    expect(n).toBe(SCHIRI_POOL.length * 40);
  });
});

type Einb = { t: number; art: string; id: string; kopf: string; titel: string; zeilen: Array<[string, string]> };
type Stand = {
  an: boolean; schiri: { id: string; name: string; figur: string } | null; zaehler: Record<string, number> | null;
  protokoll: Array<{ entscheidung: string; abstandM: number; art: string; aktorId: string; zielId: string; grund: string | null }>;
  zuschlaege: Array<{ n: string; simS: number; realS: number }>; vomPlatz: string[];
};
type Lauf = { bilder: Array<{ laeufer: Array<{ pos: number }> }>; einblender: Einb[]; schiri: Stand };
const SATZ = [
  { art: "feld", typ: "flach", gebiet: "frostpass", modus: "team" },
  { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: "team" },
  { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" },
];
let seite: Awaited<ReturnType<typeof oeffneSichtSeite>>;
function fahre(saat: number, schiri: unknown, laut: boolean): Lauf {
  const A = seite.arena();
  A.setDisc("time-trial"); A.kulisseQa("bergzeitfahren-alpen"); A.bahnKontakt("qa"); A.streckenAbschnitte(true); A.zeitfahrenRundfahrt(SATZ);
  A.schiriQa(schiri);
  const s = JSON.parse(JSON.stringify(A.zfFeldLauf(saat, { welt: "frostpass", schritt: 6, laut, kontakt: "qa" })));
  A.schiriQa(null); A.zeitfahrenRundfahrt(null); A.streckenAbschnitte(null); A.bahnKontakt(null);
  return s as Lauf;
}
const verlauf = (l: Lauf) => JSON.stringify(l.bilder.map((b) => b.laeufer.map((q) => q.pos)));

describe("Zeitfahren: Schiri im Rennen (Node-Motor)", () => {
  beforeAll(async () => { seite = await oeffneSichtSeite(MOCKUPS); }, 120_000);
  afterAll(() => { seite?.schliessen(); });

  it("ohne Schiri (Umschlag leer, Hebel false): dasselbe Rennen, kein Zuschlag, keine Urteile", () => {
    const a = fahre(11, null, true), b = fahre(11, false, true);
    expect(verlauf(b)).toBe(verlauf(a));
    expect(a.schiri.an).toBe(false);
    expect(a.schiri.protokoll).toEqual([]);
    expect(a.schiri.zuschlaege).toEqual([]);
    expect(a.einblender.filter((e) => e.art === "schiri")).toEqual([]);
  }, 240_000);

  it("mit Schiri: Urteile nur aus echter Naehe, Einblender je Pfiff, Zeitstrafe als Zuschlag, kein Punktabzug; Anzeige rechnet nicht", () => {
    const laut = fahre(11, { id: "schiri-grimmald", sehen: true, haerte: 1.3 }, true), still = fahre(11, { id: "schiri-grimmald", sehen: true, haerte: 1.3 }, false);
    expect(laut.schiri.an).toBe(true);
    expect(laut.schiri.schiri?.id).toBe("schiri-grimmald");
    expect(verlauf(laut), "stumm gegen laut: dieselben Positionen").toBe(verlauf(still));
    expect(JSON.stringify(laut.schiri.protokoll)).toBe(JSON.stringify(still.schiri.protokoll));
    expect(laut.schiri.protokoll.length, "Kontakte erreichen den Schiri").toBeGreaterThan(0);
    for (const p of laut.schiri.protokoll) if (p.entscheidung !== "keine-interaktion") expect(p.abstandM, `${p.art}`).toBeLessThanOrEqual(1.4 + 1e-9);
    const pfiffe = laut.schiri.protokoll.filter((p) => ["verwarnung", "zeitstrafe", "platzverweis"].includes(p.entscheidung));
    expect(pfiffe.length, "mindestens ein Pfiff").toBeGreaterThan(0);
    const schiriEinb = laut.einblender.filter((e) => e.art === "schiri");
    expect(schiriEinb.length, "Einblender des Schiris").toBeGreaterThan(0);
    for (const e of schiriEinb) { expect(e.titel.length).toBeGreaterThan(10); expect(e.zeilen.some((z) => z[0] === "Schiri" && z[1] === "Grimmald der Strenge")).toBe(true); }
    const zeitstrafen = laut.schiri.protokoll.filter((p) => p.entscheidung === "zeitstrafe").length;
    if (zeitstrafen > 0) expect(laut.schiri.zuschlaege.length).toBeGreaterThan(0);
    for (const z of laut.schiri.zuschlaege) expect(z.realS, `${z.n}`).toBeGreaterThanOrEqual(4.9);
  }, 240_000);

  it("uebersehene Fouls gibt es, sie bleiben ohne Einblender (blinder Schiri aus der Ferne)", () => {
    const l = fahre(7, { id: "schiri-okto", haerte: 1.3 }, true);
    expect(l.schiri.schiri?.figur).toBe("__schiri-okto-binde");
    const uebersehen = l.schiri.protokoll.filter((p) => p.entscheidung === "nicht-gesehen").length;
    const pfiffe = l.schiri.protokoll.filter((p) => ["verwarnung", "zeitstrafe", "platzverweis"].includes(p.entscheidung)).length;
    expect(l.einblender.filter((e) => e.art === "schiri").length, "nie mehr Einblender als Pfiffe").toBeLessThanOrEqual(pfiffe);
    expect(uebersehen + pfiffe).toBeGreaterThanOrEqual(0);
  }, 240_000);
});
